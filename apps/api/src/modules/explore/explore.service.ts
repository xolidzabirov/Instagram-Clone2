import { Injectable } from "@nestjs/common";
import type { ExploreItem, ExploreLayout, ExploreQuery } from "@ig/shared";
import type { Prisma } from "../../generated/prisma/client";
import { PrismaService } from "../../infra/prisma/prisma.service";
import { PostPresenter, postInclude } from "../posts/post.presenter";

interface ExploreCursor {
  score: number;
  createdAt: string;
  id: string;
}

function encodeCursor(c: ExploreCursor): string {
  return Buffer.from(JSON.stringify([c.score, c.createdAt, c.id])).toString("base64url");
}

function decodeCursor(raw: string | undefined): ExploreCursor | null {
  if (!raw) return null;
  try {
    const [score, createdAt, id] = JSON.parse(Buffer.from(raw, "base64url").toString("utf8"));
    if (typeof score !== "number" || typeof createdAt !== "string" || typeof id !== "string") {
      return null;
    }
    return { score, createdAt, id };
  } catch {
    return null;
  }
}

@Injectable()
export class ExploreService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly presenter: PostPresenter
  ) {}

  async getExplore(
    viewerId: string | null,
    query: ExploreQuery
  ): Promise<{ items: ExploreItem[]; nextCursor: string | null }> {
    const limit = query.limit ?? 18;
    const cursor = decodeCursor(query.cursor);

    // Filter out private accounts, blocked users, own posts, not-interested
    const authorWhere: Prisma.UserWhereInput = {
      isPrivate: false,
      status: "ACTIVE",
      deletedAt: null,
      ...(viewerId && {
        blocking: { none: { blockedId: viewerId } },
        blockedBy: { none: { blockerId: viewerId } },
      }),
    };
    const where: Prisma.PostWhereInput = {
      deletedAt: null,
      isArchived: false,
      author: authorWhere,
      ...(viewerId && {
        authorId: { not: viewerId },
        notInterested: { none: { userId: viewerId } },
      }),
    };

    if (cursor) {
      where.OR = [
        { score: { lt: cursor.score } },
        { score: cursor.score, createdAt: { lt: new Date(cursor.createdAt) } },
        { score: cursor.score, createdAt: new Date(cursor.createdAt), id: { lt: cursor.id } },
      ];
    }

    const rows = await this.prisma.post.findMany({
      where,
      include: postInclude,
      orderBy: [{ score: "desc" }, { createdAt: "desc" }, { id: "desc" }],
      take: limit + 1,
    });

    const hasNext = rows.length > limit;
    const slice = hasNext ? rows.slice(0, limit) : rows;
    const posts = await this.presenter.present(slice, viewerId);

    const items: ExploreItem[] = posts.map((post, index) => {
      // Instagram mosaic pattern: in every 10-item block, index 2 and index 8 are large
      const blockIndex = index % 10;
      const isLarge = blockIndex === 2 || blockIndex === 8 || (post.type === "REEL" && index % 5 === 2);
      const layout: ExploreLayout = isLarge ? "LARGE" : "SMALL";
      return { post, layout };
    });

    let nextCursor: string | null = null;
    if (hasNext && slice.length > 0) {
      const last = slice[slice.length - 1];
      nextCursor = encodeCursor({
        score: last.score,
        createdAt: last.createdAt.toISOString(),
        id: last.id,
      });
    }

    return { items, nextCursor };
  }
}
