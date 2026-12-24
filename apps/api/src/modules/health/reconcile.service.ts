import { Injectable, Logger, type OnModuleDestroy, type OnModuleInit } from "@nestjs/common";
import { PrismaService } from "../../infra/prisma/prisma.service";

const SIX_HOURS_MS = 6 * 60 * 60 * 1000;

/**
 * Periodically reconciles denormalized counters from source tables so drifted counts heal.
 */
@Injectable()
export class ReconcileService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(ReconcileService.name);
  private timer: NodeJS.Timeout | null = null;

  constructor(private readonly prisma: PrismaService) {}

  onModuleInit() {
    this.timer = setInterval(() => {
      void this.reconcileCounters().catch((err: unknown) => {
        this.logger.warn(`Counter reconciliation failed: ${String(err)}`);
      });
    }, SIX_HOURS_MS);
    this.timer.unref();
  }

  onModuleDestroy() {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }

  async reconcileCounters(): Promise<void> {
    await this.prisma.$executeRaw`
      UPDATE users u SET
        "postsCount"     = (SELECT count(*)::int FROM posts p WHERE p."authorId" = u.id AND p."deletedAt" IS NULL AND NOT p."isArchived"),
        "followersCount" = (SELECT count(*)::int FROM follows f WHERE f."followingId" = u.id AND f.status = 'ACCEPTED'),
        "followingCount" = (SELECT count(*)::int FROM follows f WHERE f."followerId" = u.id AND f.status = 'ACCEPTED')`;

    await this.prisma.$executeRaw`
      UPDATE posts p SET
        "likesCount"    = (SELECT count(*)::int FROM post_likes l WHERE l."postId" = p.id),
        "commentsCount" = (SELECT count(*)::int FROM comments c WHERE c."postId" = p.id AND c."deletedAt" IS NULL),
        "savesCount"    = (SELECT count(*)::int FROM saved_posts s WHERE s."postId" = p.id),
        "repostsCount"  = (SELECT count(*)::int FROM reposts r WHERE r."postId" = p.id)`;

    await this.prisma.$executeRaw`
      UPDATE comments c SET
        "likesCount"   = (SELECT count(*)::int FROM comment_likes l WHERE l."commentId" = c.id),
        "repliesCount" = (SELECT count(*)::int FROM comments r WHERE r."parentId" = c.id AND r."deletedAt" IS NULL)`;
  }
}
