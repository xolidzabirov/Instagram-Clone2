import { HttpStatus, Injectable } from "@nestjs/common";
import type { CreateHighlightInput, Highlight, HighlightDetail, UpdateHighlightInput } from "@ig/shared";
import { AppError } from "../../common/errors/app-error";
import { PrismaService } from "../../infra/prisma/prisma.service";
import { PolicyService } from "../users/policy.service";
import {
  HighlightPresenter,
  highlightDetailInclude,
  highlightInclude,
} from "./highlight.presenter";

const notFound = () => new AppError("HIGHLIGHT_NOT_FOUND", "Highlight not found", HttpStatus.NOT_FOUND);
const forbidden = () => new AppError("FORBIDDEN", "You cannot access this highlight", HttpStatus.FORBIDDEN);

@Injectable()
export class HighlightsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly presenter: HighlightPresenter,
    private readonly policy: PolicyService
  ) {}

  /** Checks if the viewer may view content by ownerId */
  private async assertCanViewUser(ownerId: string, viewerId: string | null) {
    if (viewerId === ownerId) return;

    if (await this.policy.isHiddenFrom(viewerId, ownerId)) throw notFound();

    const owner = await this.prisma.user.findUnique({
      where: { id: ownerId },
      select: { isPrivate: true, status: true, deletedAt: true },
    });
    if (!owner || owner.status !== "ACTIVE" || owner.deletedAt) throw notFound();

    if (owner.isPrivate) {
      if (!viewerId) throw new AppError("PRIVATE_ACCOUNT", "This account is private", HttpStatus.FORBIDDEN);
      const follow = await this.prisma.follow.findUnique({
        where: { followerId_followingId: { followerId: viewerId, followingId: ownerId } },
        select: { status: true },
      });
      if (follow?.status !== "ACCEPTED") {
        throw new AppError("PRIVATE_ACCOUNT", "This account is private", HttpStatus.FORBIDDEN);
      }
    }
  }

  /** Lists highlights of a user */
  async list(userId: string, viewerId: string | null): Promise<Highlight[]> {
    await this.assertCanViewUser(userId, viewerId);

    const rows = await this.prisma.highlight.findMany({
      where: { ownerId: userId },
      include: highlightInclude,
      orderBy: { position: "asc" },
    });

    return rows.map((row) => this.presenter.toHighlight(row));
  }

  /** Gets full detail of a highlight including its stories */
  async detail(id: string, viewerId: string | null): Promise<HighlightDetail> {
    const row = await this.prisma.highlight.findUnique({
      where: { id },
      include: highlightDetailInclude,
    });
    if (!row) throw notFound();

    await this.assertCanViewUser(row.ownerId, viewerId);

    // Filter out close friends stories if viewer is not allowed
    const isOwner = viewerId === row.ownerId;
    const isCloseFriend = isOwner
      ? true
      : viewerId
        ? (await this.prisma.closeFriend.findUnique({
            where: { ownerId_friendId: { ownerId: row.ownerId, friendId: viewerId } },
            select: { ownerId: true },
          })) !== null
        : false;

    if (!isCloseFriend) {
      row.items = row.items.filter((item) => item.story.audience === "ALL");
    }

    return this.presenter.toDetail(row, viewerId);
  }

  /** Creates a new highlight */
  async create(ownerId: string, input: CreateHighlightInput): Promise<Highlight> {
    // Verify stories belong to the owner
    const stories = await this.prisma.story.findMany({
      where: { id: { in: input.storyIds }, authorId: ownerId },
      select: { id: true },
    });
    if (stories.length !== input.storyIds.length) {
      throw new AppError("INVALID_STORY", "One or more stories are invalid", HttpStatus.BAD_REQUEST);
    }

    // Next position
    const last = await this.prisma.highlight.findFirst({
      where: { ownerId },
      orderBy: { position: "desc" },
      select: { position: true },
    });
    const position = (last?.position ?? -1) + 1;

    const highlight = await this.prisma.highlight.create({
      data: {
        ownerId,
        title: input.title,
        coverMediaId: input.coverMediaId ?? null,
        position,
        items: {
          create: input.storyIds.map((storyId, idx) => ({
            storyId,
            position: idx,
          })),
        },
      },
      include: highlightInclude,
    });

    return this.presenter.toHighlight(highlight);
  }

  /** Updates an existing highlight */
  async update(ownerId: string, id: string, input: UpdateHighlightInput): Promise<Highlight> {
    const existing = await this.prisma.highlight.findUnique({
      where: { id },
      select: { id: true, ownerId: true },
    });
    if (!existing) throw notFound();
    if (existing.ownerId !== ownerId) throw forbidden();

    if (input.storyIds) {
      const stories = await this.prisma.story.findMany({
        where: { id: { in: input.storyIds }, authorId: ownerId },
        select: { id: true },
      });
      if (stories.length !== input.storyIds.length) {
        throw new AppError("INVALID_STORY", "One or more stories are invalid", HttpStatus.BAD_REQUEST);
      }
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      if (input.storyIds) {
        await tx.highlightItem.deleteMany({ where: { highlightId: id } });
        await tx.highlightItem.createMany({
          data: input.storyIds.map((storyId, idx) => ({
            highlightId: id,
            storyId,
            position: idx,
          })),
        });
      }

      return tx.highlight.update({
        where: { id },
        data: {
          title: input.title,
          coverMediaId: input.coverMediaId,
        },
        include: highlightInclude,
      });
    });

    return this.presenter.toHighlight(updated);
  }

  /** Deletes a highlight */
  async remove(ownerId: string, id: string): Promise<void> {
    const existing = await this.prisma.highlight.findUnique({
      where: { id },
      select: { id: true, ownerId: true },
    });
    if (!existing) throw notFound();
    if (existing.ownerId !== ownerId) throw forbidden();

    await this.prisma.highlight.delete({ where: { id } });
  }
}
