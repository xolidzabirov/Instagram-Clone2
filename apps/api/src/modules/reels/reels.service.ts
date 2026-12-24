import { Injectable, NotFoundException } from "@nestjs/common";
import type { Paginated, Post, ReelsFeedQuery } from "@ig/shared";
import type { Prisma } from "../../generated/prisma/client";
import { PrismaService } from "../../infra/prisma/prisma.service";
import { PostPresenter, postInclude } from "../posts/post.presenter";

@Injectable()
export class ReelsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly posts: PostPresenter
  ) {}

  async getFeed(viewerId: string | null, query: ReelsFeedQuery): Promise<Paginated<Post>> {
    const limit = query.limit ?? 10;
    const feedType = query.type ?? "for_you";

    if (feedType === "friends") {
      return this.getFriendsFeed(viewerId, limit, query.cursor);
    }

    return this.getForYouFeed(viewerId, limit, query.cursor);
  }

  private async getForYouFeed(
    viewerId: string | null,
    limit: number,
    cursor?: string
  ): Promise<Paginated<Post>> {
    const where: Prisma.PostWhereInput = {
      type: "REEL",
      isArchived: false,
      deletedAt: null,
      author: {
        status: "ACTIVE",
        deletedAt: null,
      },
    };

    if (viewerId) {
      where.author!.blocking = { none: { blockedId: viewerId } };
      where.author!.blockedBy = { none: { blockerId: viewerId } };
      where.notInterested = { none: { userId: viewerId } };

      // Privacy: public or followed by viewer or viewer's own
      where.OR = [
        { authorId: viewerId },
        { author: { isPrivate: false } },
        { author: { followers: { some: { followerId: viewerId, status: "ACCEPTED" } } } },
      ];
    } else {
      where.author!.isPrivate = false;
    }

    if (cursor) {
      const cursorPost = await this.prisma.post.findUnique({
        where: { id: cursor },
        select: { score: true, createdAt: true },
      });
      if (cursorPost) {
        where.score = { lte: cursorPost.score };
        where.createdAt = { lt: cursorPost.createdAt };
      }
    }

    const rows = await this.prisma.post.findMany({
      where,
      orderBy: [{ score: "desc" }, { createdAt: "desc" }],
      take: limit + 1,
      include: postInclude,
    });

    const hasNext = rows.length > limit;
    const items = hasNext ? rows.slice(0, limit) : rows;
    const nextCursor = hasNext ? items[items.length - 1].id : null;

    const presented = await this.posts.present(items, viewerId);

    return {
      items: presented,
      nextCursor,
    };
  }

  private async getFriendsFeed(
    viewerId: string | null,
    limit: number,
    cursor?: string
  ): Promise<Paginated<Post>> {
    if (!viewerId) {
      return { items: [], nextCursor: null };
    }

    const following = await this.prisma.follow.findMany({
      where: { followerId: viewerId, status: "ACCEPTED" },
      select: { followingId: true },
    });

    const followingIds = following.map((f) => f.followingId);
    if (followingIds.length === 0) {
      return { items: [], nextCursor: null };
    }

    const where: Prisma.PostWhereInput = {
      type: "REEL",
      isArchived: false,
      deletedAt: null,
      authorId: { not: viewerId },
      author: {
        status: "ACTIVE",
        deletedAt: null,
        blocking: { none: { blockedId: viewerId } },
        blockedBy: { none: { blockerId: viewerId } },
      },
      OR: [
        { authorId: { in: followingIds } },
        { likes: { some: { userId: { in: followingIds } } } },
        { reposts: { some: { userId: { in: followingIds } } } },
      ],
    };

    if (cursor) {
      const cursorPost = await this.prisma.post.findUnique({
        where: { id: cursor },
        select: { createdAt: true },
      });
      if (cursorPost) {
        where.createdAt = { lt: cursorPost.createdAt };
      }
    }

    const rows = await this.prisma.post.findMany({
      where,
      orderBy: { createdAt: "desc" },
      take: limit + 1,
      include: postInclude,
    });

    const hasNext = rows.length > limit;
    const items = hasNext ? rows.slice(0, limit) : rows;
    const nextCursor = hasNext ? items[items.length - 1].id : null;

    const presented = await this.posts.present(items, viewerId);

    return {
      items: presented,
      nextCursor,
    };
  }

  async recordView(postId: string, viewerId: string | null): Promise<void> {
    const post = await this.prisma.post.findUnique({
      where: { id: postId, type: "REEL", deletedAt: null },
      select: { id: true },
    });

    if (!post) {
      throw new NotFoundException("Reel not found");
    }

    await this.prisma.post.update({
      where: { id: postId },
      data: { viewsCount: { increment: 1 } },
    });

    if (viewerId) {
      await this.prisma.postView.upsert({
        where: { userId_postId: { userId: viewerId, postId } },
        create: { userId: viewerId, postId },
        update: { viewedAt: new Date() },
      });
    }
  }
}
