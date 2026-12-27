import { Inject, Injectable, Logger, Optional, type OnModuleInit } from "@nestjs/common";
import { OnEvent } from "@nestjs/event-emitter";
import type {
  DeletePushSubscriptionInput,
  Notification,
  NotificationSettings,
  Paginated,
  PaginationInput,
  PushSubscriptionInput,
  UnreadCounts,
  UpdateNotificationSettingsInput,
} from "@ig/shared";
import {
  DomainEvents,
  type CommentEvent,
  type FollowEvent,
  type PostEngagementEvent,
  type UserMentionedEvent,
  type UserTaggedEvent,
} from "../../common/events/events";
import { decodeCursor, encodeCursor } from "../../common/pagination/cursor";
import { countUnreadMessagesForUser } from "../../common/unread/count-unread-messages";
import { ENV } from "../../config/config.module";
import type { Env } from "../../config/env";
import type {
  NotificationLevel as PrismaNotificationLevel,
  NotificationType as PrismaNotificationType,
  Prisma,
} from "../../generated/prisma/client";
import { PrismaService } from "../../infra/prisma/prisma.service";
import { JobQueue } from "../../infra/queue/job-queue";
import { RealtimeGateway } from "../../infra/realtime/realtime.gateway";
import { NotificationPresenter, notificationInclude } from "./notification.presenter";

const PUSH_DELIVER_JOB = "notifications.push-deliver";

interface PushDeliverPayload {
  recipientId: string;
  title: string;
  body: string;
  data: Record<string, string>;
}

@Injectable()
export class NotificationsService implements OnModuleInit {
  private readonly logger = new Logger(NotificationsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly realtime: RealtimeGateway,
    private readonly presenter: NotificationPresenter,
    private readonly queue: JobQueue,
    @Optional() @Inject(ENV) private readonly env?: Env
  ) {}

  onModuleInit() {
    this.queue.register<PushDeliverPayload>(PUSH_DELIVER_JOB, (payload) => this.deliverPush(payload));
  }

  async list(userId: string, page: PaginationInput): Promise<Paginated<Notification>> {
    const limit = page.limit ?? 30;
    const cursor = decodeCursor(page.cursor);

    const where: Prisma.NotificationWhereInput = { recipientId: userId };
    if (cursor) {
      where.OR = [
        { createdAt: { lt: cursor.createdAt } },
        { createdAt: cursor.createdAt, id: { lt: cursor.id } },
      ];
    }

    const rows = await this.prisma.notification.findMany({
      where,
      include: notificationInclude,
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: limit + 1,
    });

    const hasNext = rows.length > limit;
    const slice = hasNext ? rows.slice(0, limit) : rows;

    // Aggregate counts for grouped notifications (e.g. 5 likes on same post)
    const groupKeys = slice.map((r) => r.groupKey).filter(Boolean);
    const countsByGroup = new Map<string, number>();

    if (groupKeys.length > 0) {
      const counts = await this.prisma.notification.groupBy({
        by: ["groupKey"],
        where: { recipientId: userId, groupKey: { in: groupKeys } },
        _count: { id: true },
      });
      for (const c of counts) {
        countsByGroup.set(c.groupKey, c._count.id);
      }
    }

    const items: Notification[] = [];
    const seenGroups = new Set<string>();

    for (const row of slice) {
      if (row.groupKey && seenGroups.has(row.groupKey)) {
        continue;
      }
      if (row.groupKey) {
        seenGroups.add(row.groupKey);
      }
      const totalInGroup = countsByGroup.get(row.groupKey) ?? 1;
      const otherActorsCount = Math.max(0, totalInGroup - 1);
      items.push(this.presenter.present(row, otherActorsCount));
    }

    const nextCursor = hasNext && slice.length > 0 ? encodeCursor(slice[slice.length - 1]) : null;
    return { items, nextCursor };
  }

  async getUnreadCount(userId: string): Promise<UnreadCounts> {
    const [notifications, messages] = await Promise.all([
      this.prisma.notification.count({
        where: { recipientId: userId, readAt: null },
      }),
      countUnreadMessagesForUser(this.prisma, userId),
    ]);
    return { notifications, messages };
  }

  async markAllRead(userId: string): Promise<void> {
    await this.prisma.notification.updateMany({
      where: { recipientId: userId, readAt: null },
      data: { readAt: new Date() },
    });

    const messages = await countUnreadMessagesForUser(this.prisma, userId);
    this.realtime.sendUnread(userId, { notifications: 0, messages });
  }

  getVapidPublicKey(): string | null {
    return this.env?.VAPID_PUBLIC_KEY?.trim() || null;
  }

  async registerPushSubscription(userId: string, input: PushSubscriptionInput): Promise<void> {
    if (input.platform === "EXPO") {
      await this.prisma.pushSubscription.upsert({
        where: { expoToken: input.expoToken },
        create: {
          userId,
          platform: "EXPO",
          expoToken: input.expoToken,
        },
        update: { userId },
      });
      return;
    }

    await this.prisma.pushSubscription.upsert({
      where: { endpoint: input.endpoint },
      create: {
        userId,
        platform: "WEB",
        endpoint: input.endpoint,
        p256dh: input.p256dh ?? null,
        auth: input.auth ?? null,
      },
      update: {
        userId,
        p256dh: input.p256dh ?? null,
        auth: input.auth ?? null,
      },
    });
  }

  async unregisterPushSubscription(userId: string, input: DeletePushSubscriptionInput): Promise<void> {
    if (input.expoToken) {
      await this.prisma.pushSubscription.deleteMany({
        where: { userId, expoToken: input.expoToken },
      });
    }
    if (input.endpoint) {
      await this.prisma.pushSubscription.deleteMany({
        where: { userId, endpoint: input.endpoint },
      });
    }
  }

  async getSettings(userId: string): Promise<NotificationSettings> {
    let settings = await this.prisma.notificationSettings.findUnique({
      where: { userId },
    });

    if (!settings) {
      settings = await this.prisma.notificationSettings.create({
        data: { userId },
      });
    }

    return {
      userId: settings.userId,
      likes: settings.likes,
      comments: settings.comments,
      follows: settings.follows,
      mentions: settings.mentions,
      messages: settings.messages,
      pushEnabled: settings.pushEnabled,
    };
  }

  async updateSettings(
    userId: string,
    body: UpdateNotificationSettingsInput
  ): Promise<NotificationSettings> {
    const settings = await this.prisma.notificationSettings.upsert({
      where: { userId },
      create: { userId, ...body },
      update: body,
    });

    return {
      userId: settings.userId,
      likes: settings.likes,
      comments: settings.comments,
      follows: settings.follows,
      mentions: settings.mentions,
      messages: settings.messages,
      pushEnabled: settings.pushEnabled,
    };
  }

  // ─── Event Listeners ────────────────────────────────────────────────────────

  @OnEvent(DomainEvents.PostLiked)
  async handlePostLiked(event: PostEngagementEvent) {
    if (event.userId === event.authorId) return;
    await this.createNotification({
      recipientId: event.authorId,
      actorId: event.userId,
      type: "LIKE",
      postId: event.postId,
      groupKey: `LIKE:post:${event.postId}`,
      settingKey: "likes",
    });
  }

  @OnEvent(DomainEvents.PostReposted)
  async handlePostReposted(event: PostEngagementEvent) {
    if (event.userId === event.authorId) return;
    await this.createNotification({
      recipientId: event.authorId,
      actorId: event.userId,
      type: "REPOST",
      postId: event.postId,
      groupKey: `REPOST:post:${event.postId}`,
      settingKey: "likes",
    });
  }

  @OnEvent(DomainEvents.CommentCreated)
  async handleCommentCreated(event: CommentEvent) {
    if (event.actorId === event.recipientId) return;
    await this.createNotification({
      recipientId: event.recipientId,
      actorId: event.actorId,
      type: "COMMENT",
      postId: event.postId,
      commentId: event.commentId,
      groupKey: `COMMENT:post:${event.postId}`,
      settingKey: "comments",
    });
  }

  @OnEvent(DomainEvents.CommentReplied)
  async handleCommentReplied(event: CommentEvent) {
    if (event.actorId === event.recipientId) return;
    await this.createNotification({
      recipientId: event.recipientId,
      actorId: event.actorId,
      type: "COMMENT_REPLY",
      postId: event.postId,
      commentId: event.commentId,
      groupKey: `COMMENT_REPLY:comment:${event.commentId}`,
      settingKey: "comments",
    });
  }

  @OnEvent(DomainEvents.CommentLiked)
  async handleCommentLiked(event: CommentEvent) {
    if (event.actorId === event.recipientId) return;
    await this.createNotification({
      recipientId: event.recipientId,
      actorId: event.actorId,
      type: "COMMENT_LIKE",
      postId: event.postId,
      commentId: event.commentId,
      groupKey: `COMMENT_LIKE:comment:${event.commentId}`,
      settingKey: "likes",
    });
  }

  @OnEvent(DomainEvents.UserFollowed)
  async handleUserFollowed(event: FollowEvent) {
    if (event.followerId === event.followingId) return;
    await this.createNotification({
      recipientId: event.followingId,
      actorId: event.followerId,
      type: "FOLLOW",
      groupKey: `FOLLOW:user:${event.followerId}`,
      settingKey: "follows",
    });
  }

  @OnEvent(DomainEvents.FollowRequested)
  async handleFollowRequested(event: FollowEvent) {
    if (event.followerId === event.followingId) return;
    await this.createNotification({
      recipientId: event.followingId,
      actorId: event.followerId,
      type: "FOLLOW_REQUEST",
      groupKey: `FOLLOW_REQ:user:${event.followerId}`,
      settingKey: "follows",
    });
  }

  @OnEvent(DomainEvents.FollowAccepted)
  async handleFollowAccepted(event: FollowEvent) {
    if (event.followerId === event.followingId) return;
    await this.createNotification({
      recipientId: event.followerId,
      actorId: event.followingId,
      type: "FOLLOW_ACCEPTED",
      groupKey: `FOLLOW_ACC:user:${event.followingId}`,
      settingKey: "follows",
    });
  }

  @OnEvent(DomainEvents.UserMentioned)
  async handleUserMentioned(event: UserMentionedEvent) {
    if (event.actorId === event.mentionedUserId) return;
    await this.createNotification({
      recipientId: event.mentionedUserId,
      actorId: event.actorId,
      type: "MENTION",
      postId: event.postId,
      groupKey: `MENTION:${event.sourceType}:${event.sourceId}`,
      settingKey: "mentions",
    });
  }

  @OnEvent(DomainEvents.UserTagged)
  async handleUserTagged(event: UserTaggedEvent) {
    if (event.actorId === event.taggedUserId) return;
    await this.createNotification({
      recipientId: event.taggedUserId,
      actorId: event.actorId,
      type: "TAG",
      postId: event.postId,
      groupKey: `TAG:post:${event.postId}`,
      settingKey: "mentions",
    });
  }

  private async createNotification(params: {
    recipientId: string;
    actorId: string;
    type: PrismaNotificationType;
    postId?: string;
    commentId?: string;
    storyId?: string;
    groupKey: string;
    settingKey: "likes" | "comments" | "follows" | "mentions" | "messages";
  }) {
    try {
      // Check notification settings
      const settings = await this.prisma.notificationSettings.findUnique({
        where: { userId: params.recipientId },
      });

      if (settings) {
        const level: PrismaNotificationLevel = settings[params.settingKey];
        if (level === "OFF") return;
        if (level === "FOLLOWING") {
          const follows = await this.prisma.follow.findUnique({
            where: {
              followerId_followingId: {
                followerId: params.recipientId,
                followingId: params.actorId,
              },
            },
          });
          if (!follows || follows.status !== "ACCEPTED") return;
        }
      }

      const row = await this.prisma.notification.create({
        data: {
          recipientId: params.recipientId,
          actorId: params.actorId,
          type: params.type,
          postId: params.postId ?? null,
          commentId: params.commentId ?? null,
          storyId: params.storyId ?? null,
          groupKey: params.groupKey,
        },
        include: notificationInclude,
      });

      const presented = this.presenter.present(row);

      // Realtime emit
      this.realtime.sendToUser(params.recipientId, "notification:new", presented);

      const [unreadCount, messagesCount] = await Promise.all([
        this.prisma.notification.count({
          where: { recipientId: params.recipientId, readAt: null },
        }),
        countUnreadMessagesForUser(this.prisma, params.recipientId),
      ]);
      this.realtime.sendUnread(params.recipientId, {
        notifications: unreadCount,
        messages: messagesCount,
      });

      if (!settings || settings.pushEnabled) {
        this.queue.enqueue<PushDeliverPayload>(PUSH_DELIVER_JOB, {
          recipientId: params.recipientId,
          title: presented.actor.username,
          body: this.describePushBody(params.type, presented.actor.username),
          data: {
            notificationId: row.id,
            type: params.type,
            ...(params.postId ? { postId: params.postId } : {}),
          },
        });
      }
    } catch (err) {
      this.logger.error("Failed to record notification", err);
    }
  }

  private describePushBody(type: PrismaNotificationType, username: string): string {
    switch (type) {
      case "LIKE":
        return `${username} liked your post`;
      case "REPOST":
        return `${username} reposted your post`;
      case "COMMENT":
        return `${username} commented on your post`;
      case "COMMENT_REPLY":
        return `${username} replied to your comment`;
      case "COMMENT_LIKE":
        return `${username} liked your comment`;
      case "FOLLOW":
        return `${username} started following you`;
      case "FOLLOW_REQUEST":
        return `${username} requested to follow you`;
      case "FOLLOW_ACCEPTED":
        return `${username} accepted your follow request`;
      case "MENTION":
        return `${username} mentioned you`;
      case "TAG":
        return `${username} tagged you in a post`;
      case "STORY_MENTION":
        return `${username} mentioned you in their story`;
    }
  }

  private async deliverPush(payload: PushDeliverPayload): Promise<void> {
    if (this.env?.NODE_ENV === "test") return;

    const subs = await this.prisma.pushSubscription.findMany({
      where: { userId: payload.recipientId },
    });
    if (subs.length === 0) return;

    const expoTokens = subs.filter((s) => s.platform === "EXPO" && s.expoToken).map((s) => s.expoToken!);
    if (expoTokens.length > 0) {
      try {
        await fetch("https://exp.push.notification/api/v2/push/send", {
          method: "POST",
          headers: { "Content-Type": "application/json", Accept: "application/json" },
          body: JSON.stringify(
            expoTokens.map((to) => ({
              to,
              title: payload.title,
              body: payload.body,
              data: payload.data,
              sound: "default",
            }))
          ),
        });
      } catch (err) {
        this.logger.warn(`Expo push delivery failed: ${err instanceof Error ? err.message : err}`);
      }
    }
  }
}
