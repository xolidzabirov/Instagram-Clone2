import { HttpStatus, Injectable } from "@nestjs/common";
import { EventEmitter2 } from "@nestjs/event-emitter";
import type {
  CreateStoryInput,
  Paginated,
  PaginationInput,
  Story,
  StoryTrayItem,
  StoryViewer,
} from "@ig/shared";
import { AppError } from "../../common/errors/app-error";
import { DomainEvents, type StoryEvent } from "../../common/events/events";
import { decodeCursor, toPage, type Cursor } from "../../common/pagination/cursor";
import { PrismaService } from "../../infra/prisma/prisma.service";
import { PolicyService } from "../users/policy.service";
import { UserPresenter, userPreviewSelect } from "../users/user.presenter";
import { StoryPresenter, storyInclude, type StoryRow } from "./story.presenter";

const notFound = () => new AppError("STORY_NOT_FOUND", "Story not found", HttpStatus.NOT_FOUND);
const forbidden = () => new AppError("FORBIDDEN", "You cannot access this story", HttpStatus.FORBIDDEN);

@Injectable()
export class StoriesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly presenter: StoryPresenter,
    private readonly users: UserPresenter,
    private readonly policy: PolicyService,
    private readonly events: EventEmitter2
  ) {}

  /** Checks if the viewer can view stories by authorId */
  async assertCanViewAuthor(authorId: string, viewerId: string) {
    if (authorId === viewerId) return;

    // Check blocks
    if (await this.policy.isHiddenFrom(viewerId, authorId)) throw notFound();

    // Check hidden from
    const hidden = await this.prisma.storyHiddenFrom.findUnique({
      where: { ownerId_hiddenUserId: { ownerId: authorId, hiddenUserId: viewerId } },
      select: { ownerId: true },
    });
    if (hidden) throw notFound();

    // Check private account
    const author = await this.prisma.user.findUnique({
      where: { id: authorId },
      select: { isPrivate: true, status: true, deletedAt: true },
    });
    if (!author || author.status !== "ACTIVE" || author.deletedAt) throw notFound();

    if (author.isPrivate) {
      const follow = await this.prisma.follow.findUnique({
        where: { followerId_followingId: { followerId: viewerId, followingId: authorId } },
        select: { status: true },
      });
      if (follow?.status !== "ACCEPTED") {
        throw new AppError("PRIVATE_ACCOUNT", "This account is private", HttpStatus.FORBIDDEN);
      }
    }
  }

  /** Checks if the viewer can view a specific story (including close friends check) */
  async accessibleStory(storyId: string, viewerId: string): Promise<StoryRow> {
    const story = await this.prisma.story.findUnique({
      where: { id: storyId },
      include: storyInclude,
    });
    if (!story) throw notFound();

    await this.assertCanViewAuthor(story.authorId, viewerId);

    if (story.audience === "CLOSE_FRIENDS" && story.authorId !== viewerId) {
      const isCloseFriend = await this.prisma.closeFriend.findUnique({
        where: { ownerId_friendId: { ownerId: story.authorId, friendId: viewerId } },
        select: { ownerId: true },
      });
      if (!isCloseFriend) throw forbidden();
    }

    return story;
  }

  /** Tray of stories (the rings at the top of the feed) */
  async tray(viewerId: string): Promise<StoryTrayItem[]> {
    const now = new Date();

    // 1. Followed users who are active, not blocked, not muted, and not hiding from viewer
    const following = await this.prisma.follow.findMany({
      where: {
        followerId: viewerId,
        status: "ACCEPTED",
        mutedStories: false,
        following: {
          status: "ACTIVE",
          deletedAt: null,
          blocking: { none: { blockedId: viewerId } },
          blockedBy: { none: { blockerId: viewerId } },
          storyHiddenFrom: { none: { hiddenUserId: viewerId } },
        },
      },
      select: { followingId: true },
    });

    const candidateAuthorIds = [viewerId, ...following.map((f) => f.followingId)];
    if (candidateAuthorIds.length === 0) return [];

    // Close friends list of authors where viewer is included
    const closeFriendsAuthors = new Set(
      (
        await this.prisma.closeFriend.findMany({
          where: { friendId: viewerId, ownerId: { in: candidateAuthorIds } },
          select: { ownerId: true },
        })
      ).map((cf) => cf.ownerId)
    );

    // Active stories
    const activeStories = await this.prisma.story.findMany({
      where: {
        authorId: { in: candidateAuthorIds },
        expiresAt: { gt: now },
      },
      select: {
        id: true,
        authorId: true,
        audience: true,
        createdAt: true,
        author: { select: userPreviewSelect },
      },
      orderBy: { createdAt: "desc" },
    });

    // Filter by audience
    const visibleStories = activeStories.filter((s) => {
      if (s.authorId === viewerId) return true;
      if (s.audience === "ALL") return true;
      return closeFriendsAuthors.has(s.authorId);
    });

    if (visibleStories.length === 0) return [];

    // Get viewed story IDs for viewer
    const storyIds = visibleStories.map((s) => s.id);
    const viewedSet = new Set(
      (
        await this.prisma.storyView.findMany({
          where: { viewerId, storyId: { in: storyIds } },
          select: { storyId: true },
        })
      ).map((v) => v.storyId)
    );

    // Group by author
    const authorMap = new Map<
      string,
      {
        user: typeof visibleStories[0]["author"];
        stories: typeof visibleStories;
        hasUnseen: boolean;
        hasCloseFriends: boolean;
        latestAt: Date;
      }
    >();

    for (const story of visibleStories) {
      const existing = authorMap.get(story.authorId);
      const isUnseen = !viewedSet.has(story.id);
      const isCF = story.audience === "CLOSE_FRIENDS";

      if (!existing) {
        authorMap.set(story.authorId, {
          user: story.author,
          stories: [story],
          hasUnseen: isUnseen,
          hasCloseFriends: isCF,
          latestAt: story.createdAt,
        });
      } else {
        existing.stories.push(story);
        if (isUnseen) existing.hasUnseen = true;
        if (isCF) existing.hasCloseFriends = true;
        if (story.createdAt > existing.latestAt) existing.latestAt = story.createdAt;
      }
    }

    const items: StoryTrayItem[] = [];
    const own = authorMap.get(viewerId);
    if (own) {
      items.push({
        user: this.users.toPreview(own.user),
        hasUnseen: own.hasUnseen,
        hasCloseFriends: own.hasCloseFriends,
        latestAt: own.latestAt.toISOString(),
        storiesCount: own.stories.length,
      });
      authorMap.delete(viewerId);
    }

    // Sort others: unseen first, then by latestAt desc
    const others = Array.from(authorMap.values()).sort((a, b) => {
      if (a.hasUnseen !== b.hasUnseen) return a.hasUnseen ? -1 : 1;
      return b.latestAt.getTime() - a.latestAt.getTime();
    });

    for (const other of others) {
      items.push({
        user: this.users.toPreview(other.user),
        hasUnseen: other.hasUnseen,
        hasCloseFriends: other.hasCloseFriends,
        latestAt: other.latestAt.toISOString(),
        storiesCount: other.stories.length,
      });
    }

    return items;
  }

  /** Active stories of one user */
  async userStories(userId: string, viewerId: string): Promise<Story[]> {
    await this.assertCanViewAuthor(userId, viewerId);

    const now = new Date();
    const isOwner = userId === viewerId;

    const isCloseFriend = isOwner
      ? true
      : (await this.prisma.closeFriend.findUnique({
          where: { ownerId_friendId: { ownerId: userId, friendId: viewerId } },
          select: { ownerId: true },
        })) !== null;

    const rows = await this.prisma.story.findMany({
      where: {
        authorId: userId,
        expiresAt: { gt: now },
        audience: isCloseFriend ? undefined : "ALL",
      },
      include: storyInclude,
      orderBy: { createdAt: "asc" },
    });

    return this.presenter.present(rows, viewerId);
  }

  /** Creates a new story */
  async create(authorId: string, input: CreateStoryInput): Promise<Story> {
    const media = await this.prisma.media.findUnique({
      where: { id: input.mediaId },
      select: { id: true, ownerId: true, status: true, durationMs: true },
    });
    if (!media || media.ownerId !== authorId || media.status !== "READY") {
      throw new AppError("INVALID_MEDIA", "Media not found or not ready", HttpStatus.BAD_REQUEST);
    }

    const now = new Date();
    const expiresAt = new Date(now.getTime() + 24 * 60 * 60 * 1000);
    const durationMs = media.durationMs ?? 5000;

    const created = await this.prisma.story.create({
      data: {
        authorId,
        mediaId: input.mediaId,
        audience: input.audience,
        stickers: input.stickers ? JSON.parse(JSON.stringify(input.stickers)) : [],
        durationMs,
        expiresAt,
        createdAt: now,
      },
      include: storyInclude,
    });

    const event: StoryEvent = { storyId: created.id, authorId, actorId: authorId };
    this.events.emit(DomainEvents.StoryCreated, event);

    return (await this.presenter.present([created], authorId))[0]!;
  }

  /** Deletes a story */
  async remove(authorId: string, storyId: string): Promise<void> {
    const story = await this.prisma.story.findUnique({
      where: { id: storyId },
      select: { id: true, authorId: true },
    });
    if (!story) throw notFound();
    if (story.authorId !== authorId) throw forbidden();

    await this.prisma.story.delete({ where: { id: storyId } });
  }

  /** Records that the viewer saw a story */
  async recordView(viewerId: string, storyId: string): Promise<void> {
    const story = await this.accessibleStory(storyId, viewerId);

    const isFirstView = !(await this.prisma.storyView.findUnique({
      where: { storyId_viewerId: { storyId, viewerId } },
      select: { viewerId: true },
    }));

    if (isFirstView) {
      await this.prisma.$transaction([
        this.prisma.storyView.create({
          data: { storyId, viewerId },
        }),
        this.prisma.story.update({
          where: { id: storyId },
          data: { viewsCount: { increment: 1 } },
        }),
      ]);

      const event: StoryEvent = { storyId, authorId: story.authorId, actorId: viewerId };
      this.events.emit(DomainEvents.StoryViewed, event);
    }
  }

  /** Sets a reaction on a story */
  async react(viewerId: string, storyId: string, emoji: string): Promise<void> {
    const story = await this.accessibleStory(storyId, viewerId);

    await this.prisma.storyView.upsert({
      where: { storyId_viewerId: { storyId, viewerId } },
      create: { storyId, viewerId, reaction: emoji },
      update: { reaction: emoji },
    });

    const event: StoryEvent = { storyId, authorId: story.authorId, actorId: viewerId, reaction: emoji };
    this.events.emit(DomainEvents.StoryReacted, event);
  }

  /** Replies to a story */
  async reply(viewerId: string, storyId: string, text: string): Promise<void> {
    const story = await this.accessibleStory(storyId, viewerId);

    const event: StoryEvent = { storyId, authorId: story.authorId, actorId: viewerId, text };
    this.events.emit(DomainEvents.StoryReplied, event);
  }

  /** Viewers of a story (author only) */
  async viewers(authorId: string, storyId: string): Promise<StoryViewer[]> {
    const story = await this.prisma.story.findUnique({
      where: { id: storyId },
      select: { id: true, authorId: true },
    });
    if (!story) throw notFound();
    if (story.authorId !== authorId) throw forbidden();

    const views = await this.prisma.storyView.findMany({
      where: { storyId },
      select: {
        viewedAt: true,
        reaction: true,
        viewer: { select: userPreviewSelect },
      },
      orderBy: { viewedAt: "desc" },
    });

    return views.map((v) => ({
      user: this.users.toPreview(v.viewer),
      viewedAt: v.viewedAt.toISOString(),
      reaction: v.reaction,
    }));
  }

  /** User's own story archive */
  async archive(authorId: string, page: PaginationInput): Promise<Paginated<Story>> {
    const cursor = decodeCursor(page.cursor);

    const rows = await this.prisma.story.findMany({
      where: {
        authorId,
        ...(cursor && {
          OR: [{ createdAt: { lt: cursor.createdAt } }, { createdAt: cursor.createdAt, id: { lt: cursor.id } }],
        }),
      },
      include: storyInclude,
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: page.limit + 1,
    });

    const result = toPage(rows, page.limit, (row): Cursor => ({ createdAt: row.createdAt, id: row.id }), (items) => items);
    return {
      items: await this.presenter.present(result.items, authorId),
      nextCursor: result.nextCursor,
    };
  }
}
