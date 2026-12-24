import { Injectable } from "@nestjs/common";
import type {
  ConversationDetail,
  ConversationMemberItem,
  ConversationPreview,
  ConversationType,
  MemberRole,
  MemberStatus,
  MessageItem,
  MessageMediaItem,
  MessageReactionItem,
  MessageReplyPreview,
  MessageType,
  UserPreview,
} from "@ig/shared";
import type { Prisma } from "../../generated/prisma/client";
import { PrismaService } from "../../infra/prisma/prisma.service";
import { RealtimeGateway } from "../../infra/realtime/realtime.gateway";
import { MediaUrlService } from "../../infra/storage/media-url.service";
import { PostPresenter, postPreviewInclude } from "../posts/post.presenter";
import { UserPresenter, userPreviewSelect } from "../users/user.presenter";

export const messageInclude = {
  sender: { select: userPreviewSelect },
  media: {
    select: {
      id: true,
      type: true,
      width: true,
      height: true,
      blurhash: true,
      variants: true,
    },
  },
  sharedPost: {
    include: postPreviewInclude,
  },
  sharedUser: {
    select: userPreviewSelect,
  },
  replyTo: {
    select: {
      id: true,
      senderId: true,
      type: true,
      text: true,
      deletedAt: true,
      sender: { select: { username: true } },
    },
  },
  reactions: {
    select: {
      emoji: true,
      userId: true,
      createdAt: true,
    },
  },
} satisfies Prisma.MessageInclude;

export type MessageRow = Prisma.MessageGetPayload<{ include: typeof messageInclude }>;

export const conversationMemberInclude = {
  user: { select: userPreviewSelect },
} satisfies Prisma.ConversationMemberInclude;

export type ConversationMemberRow = Prisma.ConversationMemberGetPayload<{
  include: typeof conversationMemberInclude;
}>;

export const conversationInclude = {
  avatarMedia: { select: { variants: true } },
  members: { include: conversationMemberInclude },
  lastMessage: { include: messageInclude },
} satisfies Prisma.ConversationInclude;

export type ConversationRow = Prisma.ConversationGetPayload<{
  include: typeof conversationInclude;
}>;

@Injectable()
export class DirectPresenter {
  constructor(
    private readonly prisma: PrismaService,
    private readonly users: UserPresenter,
    private readonly urls: MediaUrlService,
    private readonly posts: PostPresenter,
    private readonly realtime: RealtimeGateway
  ) {}

  presentMessage(msg: MessageRow, viewerId: string | null = null): MessageItem {
    let media: MessageMediaItem | null = null;
    if (msg.media) {
      const variants = (msg.media.variants ?? {}) as Record<string, string>;
      const urls: Record<string, string> = {};
      for (const [k, v] of Object.entries(variants)) {
        urls[k] = this.urls.resolve(v);
      }
      media = {
        id: msg.media.id,
        type: msg.media.type as "IMAGE" | "VIDEO",
        width: msg.media.width,
        height: msg.media.height,
        blurhash: msg.media.blurhash,
        urls,
      };
    }

    let replyTo: MessageReplyPreview | null = null;
    if (msg.replyTo) {
      replyTo = {
        id: msg.replyTo.id,
        senderId: msg.replyTo.senderId,
        senderUsername: msg.replyTo.sender.username,
        text: msg.replyTo.deletedAt ? null : msg.replyTo.text,
        type: msg.replyTo.type as MessageType,
      };
    }

    const reactions: MessageReactionItem[] = (msg.reactions ?? []).map((r) => ({
      emoji: r.emoji,
      userId: r.userId,
      createdAt: r.createdAt.toISOString(),
    }));

    return {
      id: msg.id,
      conversationId: msg.conversationId,
      senderId: msg.senderId,
      sender: msg.sender ? this.users.toPreview(msg.sender) : undefined,
      type: msg.type as MessageType,
      text: msg.deletedAt ? null : msg.text,
      mediaId: msg.mediaId,
      media,
      sharedPostId: msg.sharedPostId,
      sharedPost: msg.sharedPost ? this.posts.toPreview(msg.sharedPost, viewerId) : null,
      sharedUserId: msg.sharedUserId,
      sharedUser: msg.sharedUser ? this.users.toPreview(msg.sharedUser) : null,
      storyId: msg.storyId,
      replyToId: msg.replyToId,
      replyTo,
      clientId: msg.clientId,
      reactions,
      scheduledAt: msg.scheduledAt?.toISOString() ?? null,
      editedAt: msg.editedAt?.toISOString() ?? null,
      deletedAt: msg.deletedAt?.toISOString() ?? null,
      createdAt: msg.createdAt.toISOString(),
    };
  }

  presentMember(member: ConversationMemberRow): ConversationMemberItem {
    return {
      conversationId: member.conversationId,
      userId: member.userId,
      user: this.users.toPreview(member.user),
      role: member.role as MemberRole,
      status: member.status as MemberStatus,
      lastReadMessageId: member.lastReadMessageId,
      isMuted: member.isMuted,
      isPinned: member.isPinned,
      joinedAt: member.joinedAt.toISOString(),
    };
  }

  async presentConversation(
    conv: ConversationRow,
    viewerId: string
  ): Promise<ConversationPreview> {
    const members = conv.members.map((m) => this.presentMember(m));
    const currentMember = conv.members.find((m) => m.userId === viewerId);

    // Identify other participant for 1-on-1 direct
    const otherMember = conv.members.find((m) => m.userId !== viewerId);
    let otherParticipant: UserPreview | null = null;
    let isOnline = false;
    const lastSeenAt: string | null = null;

    if (conv.type === "DIRECT" && otherMember) {
      otherParticipant = this.users.toPreview(otherMember.user);
      isOnline = this.realtime.isOnline(otherMember.userId);
    }

    // Avatar url: either custom group avatar or other participant avatar
    let avatarUrl: string | null = null;
    if (conv.avatarMedia) {
      avatarUrl = this.urls.pick(conv.avatarMedia.variants, ["320", "150", "original"]);
    } else if (conv.type === "DIRECT" && otherParticipant) {
      avatarUrl = otherParticipant.avatar;
    }

    // Title: custom title or other participant full name / username
    let title = conv.title;
    if (!title && conv.type === "DIRECT" && otherParticipant) {
      title = otherParticipant.fullName || otherParticipant.username;
    } else if (!title && conv.type === "GROUP") {
      title = members.map((m) => m.user.username).slice(0, 3).join(", ");
    }

    // Unread count: messages in this conversation created after caller's last read message
    let unreadCount = 0;
    if (currentMember) {
      const readAtCondition: Prisma.DateTimeFilter = currentMember.lastReadMessageId
        ? {
            gt:
              conv.lastMessage?.id === currentMember.lastReadMessageId
                ? conv.lastMessage.createdAt
                : (
                    await this.prisma.message.findUnique({
                      where: { id: currentMember.lastReadMessageId },
                      select: { createdAt: true },
                    })
                  )?.createdAt ?? currentMember.joinedAt,
          }
        : { gte: currentMember.joinedAt };

      unreadCount = await this.prisma.message.count({
        where: {
          conversationId: conv.id,
          senderId: { not: viewerId },
          createdAt: readAtCondition,
          deletedAt: null,
        },
      });
    }

    const lastMessage = conv.lastMessage ? this.presentMessage(conv.lastMessage, viewerId) : null;

    return {
      id: conv.id,
      type: conv.type as ConversationType,
      title,
      avatarUrl,
      lastMessage,
      lastMessageAt: conv.lastMessageAt.toISOString(),
      unreadCount,
      isMuted: currentMember?.isMuted ?? false,
      isPinned: currentMember?.isPinned ?? false,
      members,
      otherParticipant,
      isOnline,
      lastSeenAt,
    };
  }

  async presentConversationDetail(
    conv: ConversationRow,
    viewerId: string
  ): Promise<ConversationDetail> {
    const preview = await this.presentConversation(conv, viewerId);
    return {
      ...preview,
      createdById: conv.createdById,
      createdAt: conv.createdAt.toISOString(),
    };
  }
}
