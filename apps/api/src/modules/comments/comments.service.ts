import { HttpStatus, Injectable } from "@nestjs/common";
import { EventEmitter2 } from "@nestjs/event-emitter";
import {
  extractMentions,
  MAX_PINNED_COMMENTS,
  type Comment,
  type CommentLikeState,
  type CreateCommentInput,
  type Paginated,
  type PaginationInput,
} from "@ig/shared";
import type { Prisma } from "../../generated/prisma/client";
import { DomainEvents, type CommentEvent, type UserMentionedEvent } from "../../common/events/events";
import { AppError } from "../../common/errors/app-error";
import { decodeCursor, toPage, type Cursor } from "../../common/pagination/cursor";
import { PrismaService } from "../../infra/prisma/prisma.service";
import { PostsService } from "../posts/posts.service";
import { UserPresenter, userPreviewSelect } from "../users/user.presenter";

const commentSelect = {
  id: true,
  postId: true,
  parentId: true,
  authorId: true,
  text: true,
  likesCount: true,
  repliesCount: true,
  isPinned: true,
  isHidden: true,
  createdAt: true,
  author: { select: userPreviewSelect },
  post: { select: { authorId: true } },
} satisfies Prisma.CommentSelect;

type CommentRow = Prisma.CommentGetPayload<{ select: typeof commentSelect }>;

const notFound = () => new AppError("COMMENT_NOT_FOUND", "Comment not found", HttpStatus.NOT_FOUND);

@Injectable()
export class CommentsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly posts: PostsService,
    private readonly users: UserPresenter,
    private readonly events: EventEmitter2
  ) {}

  // ─── Reading ─────────────────────────────────────────────────────────────────

  /**
   * What a viewer may see: live comments by active authors with no block either way.
   * Hidden comments (hidden words, Restrict) are shown only to their own author.
   */
  private visibleWhere(viewerId: string | null): Prisma.CommentWhereInput {
    const author: Prisma.UserWhereInput = viewerId
      ? {
          status: "ACTIVE",
          deletedAt: null,
          blocking: { none: { blockedId: viewerId } },
          blockedBy: { none: { blockerId: viewerId } },
        }
      : { status: "ACTIVE", deletedAt: null };
    return {
      deletedAt: null,
      author,
      OR: viewerId ? [{ isHidden: false }, { authorId: viewerId }] : [{ isHidden: false }],
    };
  }

  private async present(rows: CommentRow[], viewerId: string | null): Promise<Comment[]> {
    const liked = viewerId
      ? new Set(
          (
            await this.prisma.commentLike.findMany({
              where: { userId: viewerId, commentId: { in: rows.map((row) => row.id) } },
              select: { commentId: true },
            })
          ).map((like) => like.commentId)
        )
      : new Set<string>();

    return rows.map((row) => {
      const isPostAuthor = viewerId === row.post.authorId;
      return {
        id: row.id,
        postId: row.postId,
        parentId: row.parentId,
        author: this.users.toPreview(row.author),
        text: row.text,
        likesCount: row.likesCount,
        repliesCount: row.repliesCount,
        isLiked: liked.has(row.id),
        isPinned: row.isPinned,
        isHidden: row.isHidden,
        canDelete: viewerId !== null && (viewerId === row.authorId || isPostAuthor),
        canPin: isPostAuthor && row.parentId === null,
        createdAt: row.createdAt.toISOString(),
      };
    });
  }

  /** Root comments: pinned ones first (first page only), then the newest first */
  async list(postId: string, viewerId: string | null, page: PaginationInput): Promise<Paginated<Comment>> {
    await this.posts.accessible(postId, viewerId);
    const cursor = decodeCursor(page.cursor);
    const base = { ...this.visibleWhere(viewerId), postId, parentId: null };

    const pinned = cursor
      ? []
      : await this.prisma.comment.findMany({
          where: { ...base, isPinned: true },
          select: commentSelect,
          orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        });
    const rows = await this.prisma.comment.findMany({
      where: {
        ...base,
        isPinned: false,
        ...(cursor && { AND: [{ OR: [{ createdAt: { lt: cursor.createdAt } }, { createdAt: cursor.createdAt, id: { lt: cursor.id } }] }] }),
      },
      select: commentSelect,
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: page.limit + 1,
    });

    const result = toPage(rows, page.limit, (row): Cursor => ({ createdAt: row.createdAt, id: row.id }), (pageRows) => pageRows);
    return { items: await this.present([...pinned, ...result.items], viewerId), nextCursor: result.nextCursor };
  }

  /** Replies of a root comment, oldest first (they read as a conversation) */
  async replies(commentId: string, viewerId: string | null, page: PaginationInput): Promise<Paginated<Comment>> {
    const root = await this.prisma.comment.findUnique({ where: { id: commentId }, select: { postId: true, deletedAt: true } });
    if (!root || root.deletedAt) throw notFound();
    await this.posts.accessible(root.postId, viewerId);
    const cursor = decodeCursor(page.cursor);

    const rows = await this.prisma.comment.findMany({
      where: {
        ...this.visibleWhere(viewerId),
        parentId: commentId,
        ...(cursor && { AND: [{ OR: [{ createdAt: { gt: cursor.createdAt } }, { createdAt: cursor.createdAt, id: { gt: cursor.id } }] }] }),
      },
      select: commentSelect,
      orderBy: [{ createdAt: "asc" }, { id: "asc" }],
      take: page.limit + 1,
    });
    const result = toPage(rows, page.limit, (row): Cursor => ({ createdAt: row.createdAt, id: row.id }), (pageRows) => pageRows);
    return { items: await this.present(result.items, viewerId), nextCursor: result.nextCursor };
  }

  // ─── Writing ─────────────────────────────────────────────────────────────────

  /** The post author's "who can comment" setting (privacy settings, docs/01-tz.md) */
  private async assertMayComment(userId: string, postAuthorId: string) {
    if (userId === postAuthorId) return;
    const settings = await this.prisma.privacySettings.findUnique({
      where: { userId: postAuthorId },
      select: { allowComments: true },
    });
    const audience = settings?.allowComments ?? "EVERYONE";
    if (audience === "EVERYONE") return;
    if (audience !== "OFF") {
      const follow = await this.prisma.follow.findUnique({
        where:
          audience === "FOLLOWERS"
            ? { followerId_followingId: { followerId: userId, followingId: postAuthorId } }
            : { followerId_followingId: { followerId: postAuthorId, followingId: userId } },
        select: { status: true },
      });
      if (follow?.status === "ACCEPTED") return;
    }
    throw new AppError("COMMENTS_RESTRICTED", "The author limited who can comment", HttpStatus.FORBIDDEN);
  }

  /** Hidden words of the post author, or the author restricted the commenter */
  private async shouldHide(userId: string, postAuthorId: string, text: string) {
    if (userId === postAuthorId) return false;
    const [settings, restricted] = await Promise.all([
      this.prisma.privacySettings.findUnique({ where: { userId: postAuthorId }, select: { hiddenWords: true } }),
      this.prisma.restrict.findUnique({
        where: { ownerId_restrictedId: { ownerId: postAuthorId, restrictedId: userId } },
        select: { ownerId: true },
      }),
    ]);
    if (restricted) return true;
    const lower = text.toLowerCase();
    return (settings?.hiddenWords ?? []).some((word) => word.trim() && lower.includes(word.trim().toLowerCase()));
  }

  async create(userId: string, postId: string, input: CreateCommentInput): Promise<Comment> {
    const post = await this.posts.accessible(postId, userId);
    if (post.commentsDisabled && post.authorId !== userId) {
      throw new AppError("COMMENTS_DISABLED", "Comments are turned off for this post", HttpStatus.FORBIDDEN);
    }
    await this.assertMayComment(userId, post.authorId);

    // A reply to a reply attaches to the root: threads are one level deep
    let parent: { id: string; authorId: string } | null = null;
    if (input.parentId) {
      const target = await this.prisma.comment.findUnique({
        where: { id: input.parentId },
        select: { id: true, postId: true, authorId: true, parentId: true, deletedAt: true, parent: { select: { id: true, authorId: true } } },
      });
      if (!target || target.deletedAt || target.postId !== postId) throw notFound();
      parent = target.parent ?? { id: target.id, authorId: target.authorId };
    }

    const isHidden = await this.shouldHide(userId, post.authorId, input.text);
    const created = await this.prisma.$transaction(async (tx) => {
      const comment = await tx.comment.create({
        data: { postId, authorId: userId, parentId: parent?.id ?? null, text: input.text, isHidden },
        select: commentSelect,
      });
      // Hidden comments are not counted: nobody else can see them
      if (!isHidden) {
        await tx.post.update({ where: { id: postId }, data: { commentsCount: { increment: 1 } } });
        if (parent) await tx.comment.update({ where: { id: parent.id }, data: { repliesCount: { increment: 1 } } });
      }
      return comment;
    });

    if (!isHidden) await this.notify(created, post.authorId, parent, userId);
    return (await this.present([created], userId))[0]!;
  }

  private async notify(comment: CommentRow, postAuthorId: string, parent: { id: string; authorId: string } | null, actorId: string) {
    const event = (recipientId: string): CommentEvent => ({ commentId: comment.id, postId: comment.postId, actorId, recipientId });
    if (postAuthorId !== actorId) this.events.emit(DomainEvents.CommentCreated, event(postAuthorId));
    if (parent && parent.authorId !== actorId && parent.authorId !== postAuthorId) {
      this.events.emit(DomainEvents.CommentReplied, event(parent.authorId));
    }

    const names = extractMentions(comment.text);
    if (names.length === 0) return;
    const mentioned = await this.prisma.user.findMany({
      where: { username: { in: names, mode: "insensitive" }, status: "ACTIVE", deletedAt: null, id: { not: actorId } },
      select: { id: true },
    });
    for (const user of mentioned) {
      const mention: UserMentionedEvent = {
        actorId,
        mentionedUserId: user.id,
        sourceType: "COMMENT",
        sourceId: comment.id,
        postId: comment.postId,
      };
      this.events.emit(DomainEvents.UserMentioned, mention);
    }
  }

  /** The commenter or the post author may delete; a root comment takes its replies with it */
  async remove(userId: string, commentId: string): Promise<void> {
    const comment = await this.prisma.comment.findUnique({
      where: { id: commentId },
      select: { id: true, postId: true, parentId: true, authorId: true, isHidden: true, deletedAt: true, post: { select: { authorId: true } } },
    });
    if (!comment || comment.deletedAt) throw notFound();
    if (comment.authorId !== userId && comment.post.authorId !== userId) {
      throw new AppError("FORBIDDEN", "You can't delete this comment", HttpStatus.FORBIDDEN);
    }

    await this.prisma.$transaction(async (tx) => {
      const now = new Date();
      await tx.comment.update({ where: { id: commentId }, data: { deletedAt: now } });
      let removed = comment.isHidden ? 0 : 1;
      if (comment.parentId === null) {
        const { count } = await tx.comment.updateMany({
          where: { parentId: commentId, deletedAt: null, isHidden: false },
          data: { deletedAt: now },
        });
        await tx.comment.updateMany({ where: { parentId: commentId, deletedAt: null }, data: { deletedAt: now } });
        removed += count;
      } else if (!comment.isHidden) {
        await tx.comment.update({ where: { id: comment.parentId }, data: { repliesCount: { decrement: 1 } } });
      }
      if (removed > 0) await tx.post.update({ where: { id: comment.postId }, data: { commentsCount: { decrement: removed } } });
    });
  }

  private async live(commentId: string, viewerId: string) {
    const comment = await this.prisma.comment.findUnique({
      where: { id: commentId },
      select: { id: true, postId: true, parentId: true, authorId: true, isHidden: true, deletedAt: true, post: { select: { authorId: true } } },
    });
    if (!comment || comment.deletedAt || (comment.isHidden && comment.authorId !== viewerId)) throw notFound();
    await this.posts.accessible(comment.postId, viewerId);
    return comment;
  }

  async like(userId: string, commentId: string): Promise<CommentLikeState> {
    const comment = await this.live(commentId, userId);
    const added = await this.prisma.$transaction(async (tx) => {
      const { count } = await tx.commentLike.createMany({ data: [{ userId, commentId }], skipDuplicates: true });
      if (count === 1) await tx.comment.update({ where: { id: commentId }, data: { likesCount: { increment: 1 } } });
      return count === 1;
    });
    if (added && comment.authorId !== userId) {
      const event: CommentEvent = { commentId, postId: comment.postId, actorId: userId, recipientId: comment.authorId };
      this.events.emit(DomainEvents.CommentLiked, event);
    }
    return this.likeState(commentId, true);
  }

  async unlike(userId: string, commentId: string): Promise<CommentLikeState> {
    const exists = await this.prisma.comment.findUnique({ where: { id: commentId }, select: { id: true } });
    if (!exists) throw notFound();
    await this.prisma.$transaction(async (tx) => {
      const { count } = await tx.commentLike.deleteMany({ where: { userId, commentId } });
      if (count === 1) await tx.comment.update({ where: { id: commentId }, data: { likesCount: { decrement: 1 } } });
    });
    return this.likeState(commentId, false);
  }

  private async likeState(commentId: string, liked: boolean): Promise<CommentLikeState> {
    const { likesCount } = await this.prisma.comment.findUniqueOrThrow({ where: { id: commentId }, select: { likesCount: true } });
    return { liked, likesCount };
  }

  /** Only the post author pins, only root comments, at most three per post */
  async pin(userId: string, commentId: string, pinned: boolean): Promise<void> {
    const comment = await this.live(commentId, userId);
    if (comment.post.authorId !== userId) throw new AppError("FORBIDDEN", "Only the post author can pin comments", HttpStatus.FORBIDDEN);
    if (comment.parentId !== null) throw new AppError("CANNOT_PIN_REPLY", "Replies can't be pinned", HttpStatus.BAD_REQUEST);
    if (pinned) {
      const count = await this.prisma.comment.count({ where: { postId: comment.postId, isPinned: true, deletedAt: null, id: { not: commentId } } });
      if (count >= MAX_PINNED_COMMENTS) {
        throw new AppError("PIN_LIMIT", `You can pin up to ${MAX_PINNED_COMMENTS} comments`, HttpStatus.CONFLICT);
      }
    }
    await this.prisma.comment.update({ where: { id: commentId }, data: { isPinned: pinned } });
  }
}
