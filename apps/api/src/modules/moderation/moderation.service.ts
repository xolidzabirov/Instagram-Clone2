import { HttpStatus, Injectable } from "@nestjs/common";
import type {
  AdminReportsQuery,
  CreateReportInput,
  Paginated,
  ReportItem,
  ReportTarget,
  ResolveReportInput,
} from "@ig/shared";
import type { Prisma } from "../../generated/prisma/client";
import { AppError } from "../../common/errors/app-error";
import { decodeCursor, toPage, type Cursor } from "../../common/pagination/cursor";
import { PrismaService } from "../../infra/prisma/prisma.service";
import { UserPresenter, userPreviewSelect } from "../users/user.presenter";

const reportInclude = {
  reporter: { select: userPreviewSelect },
  resolvedBy: { select: userPreviewSelect },
} satisfies Prisma.ReportInclude;

type ReportRow = Prisma.ReportGetPayload<{ include: typeof reportInclude }>;

@Injectable()
export class ModerationService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly users: UserPresenter
  ) {}

  async createReport(reporterId: string, input: CreateReportInput): Promise<ReportItem> {
    await this.assertTargetExists(input.targetType, input.targetId);

    const existing = await this.prisma.report.findFirst({
      where: {
        reporterId,
        targetType: input.targetType,
        targetId: input.targetId,
        status: "OPEN",
      },
      include: reportInclude,
    });
    if (existing) return this.present(existing);

    const created = await this.prisma.report.create({
      data: {
        reporterId,
        targetType: input.targetType,
        targetId: input.targetId,
        reason: input.reason,
        details: input.details ?? null,
      },
      include: reportInclude,
    });
    return this.present(created);
  }

  async listReports(adminId: string, query: AdminReportsQuery): Promise<Paginated<ReportItem>> {
    await this.assertAdmin(adminId);
    const cursor = decodeCursor(query.cursor);

    const rows = await this.prisma.report.findMany({
      where: {
        status: query.status,
        ...(cursor && {
          OR: [
            { createdAt: { lt: cursor.createdAt } },
            { createdAt: cursor.createdAt, id: { lt: cursor.id } },
          ],
        }),
      },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: query.limit + 1,
      include: reportInclude,
    });

    return toPage(
      rows,
      query.limit,
      (r): Cursor => ({ createdAt: r.createdAt, id: r.id }),
      (page) => page.map((r) => this.present(r))
    );
  }

  async resolveReport(
    adminId: string,
    reportId: string,
    input: ResolveReportInput
  ): Promise<ReportItem> {
    await this.assertAdmin(adminId);

    const report = await this.prisma.report.findUnique({
      where: { id: reportId },
      include: reportInclude,
    });
    if (!report) {
      throw new AppError("REPORT_NOT_FOUND", "Report not found", HttpStatus.NOT_FOUND);
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      const now = new Date();
      const nextStatus = input.action === "REJECT" ? "REJECTED" : "RESOLVED";

      if (input.action === "HIDE") {
        await this.hideTarget(tx, report.targetType, report.targetId);
      } else if (input.action === "BAN_USER") {
        const targetUserId = await this.findTargetOwnerId(tx, report.targetType, report.targetId);
        if (targetUserId) {
          await tx.user.update({
            where: { id: targetUserId },
            data: { status: "BANNED" },
          });
          await tx.session.updateMany({
            where: { userId: targetUserId, revokedAt: null },
            data: { revokedAt: now },
          });
        }
      }

      return tx.report.update({
        where: { id: reportId },
        data: { status: nextStatus, resolvedById: adminId, resolvedAt: now },
        include: reportInclude,
      });
    });

    return this.present(updated);
  }

  private async assertAdmin(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { role: true, status: true },
    });
    if (!user || user.status !== "ACTIVE" || user.role !== "ADMIN") {
      throw new AppError("FORBIDDEN", "Admin access required", HttpStatus.FORBIDDEN);
    }
  }

  private async assertTargetExists(targetType: ReportTarget, targetId: string) {
    let exists = false;
    switch (targetType) {
      case "POST":
        exists = Boolean(
          await this.prisma.post.findFirst({ where: { id: targetId, deletedAt: null }, select: { id: true } })
        );
        break;
      case "COMMENT":
        exists = Boolean(
          await this.prisma.comment.findFirst({ where: { id: targetId, deletedAt: null }, select: { id: true } })
        );
        break;
      case "USER":
        exists = Boolean(
          await this.prisma.user.findFirst({ where: { id: targetId, deletedAt: null }, select: { id: true } })
        );
        break;
      case "MESSAGE":
        exists = Boolean(
          await this.prisma.message.findFirst({ where: { id: targetId, deletedAt: null }, select: { id: true } })
        );
        break;
      case "STORY":
        exists = Boolean(
          await this.prisma.story.findUnique({ where: { id: targetId }, select: { id: true } })
        );
        break;
    }
    if (!exists) {
      throw new AppError("TARGET_NOT_FOUND", "Reported content not found", HttpStatus.NOT_FOUND);
    }
  }

  private async hideTarget(tx: Prisma.TransactionClient, targetType: ReportTarget, targetId: string) {
    const now = new Date();
    switch (targetType) {
      case "POST":
        await tx.post.updateMany({ where: { id: targetId }, data: { isArchived: true } });
        break;
      case "COMMENT":
        await tx.comment.updateMany({ where: { id: targetId }, data: { isHidden: true } });
        break;
      case "MESSAGE":
        await tx.message.updateMany({ where: { id: targetId }, data: { deletedAt: now } });
        break;
      case "STORY":
        await tx.story.updateMany({ where: { id: targetId }, data: { expiresAt: now } });
        break;
      case "USER":
        await tx.user.updateMany({ where: { id: targetId }, data: { status: "BANNED" } });
        await tx.session.updateMany({ where: { userId: targetId, revokedAt: null }, data: { revokedAt: now } });
        break;
    }
  }

  private async findTargetOwnerId(
    tx: Prisma.TransactionClient,
    targetType: ReportTarget,
    targetId: string
  ): Promise<string | null> {
    switch (targetType) {
      case "USER":
        return targetId;
      case "POST":
        return (await tx.post.findUnique({ where: { id: targetId }, select: { authorId: true } }))?.authorId ?? null;
      case "COMMENT":
        return (await tx.comment.findUnique({ where: { id: targetId }, select: { authorId: true } }))?.authorId ?? null;
      case "STORY":
        return (await tx.story.findUnique({ where: { id: targetId }, select: { authorId: true } }))?.authorId ?? null;
      case "MESSAGE":
        return (await tx.message.findUnique({ where: { id: targetId }, select: { senderId: true } }))?.senderId ?? null;
    }
  }

  private present(row: ReportRow): ReportItem {
    return {
      id: row.id,
      targetType: row.targetType,
      targetId: row.targetId,
      reason: row.reason,
      details: row.details,
      status: row.status,
      reporter: this.users.toPreview(row.reporter),
      resolvedBy: row.resolvedBy ? this.users.toPreview(row.resolvedBy) : null,
      resolvedAt: row.resolvedAt ? row.resolvedAt.toISOString() : null,
      createdAt: row.createdAt.toISOString(),
    };
  }
}
