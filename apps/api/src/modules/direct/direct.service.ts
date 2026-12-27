import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  type OnModuleInit,
} from "@nestjs/common";
import { OnEvent } from "@nestjs/event-emitter";
import type {
  AddConversationMembersInput,
  ConversationDetail,
  ConversationPreview,
  CreateConversationInput,
  GetConversationsQuery,
  GetMessagesQuery,
  MessageItem,
  Paginated,
  SendMessageInput,
  UpdateConversationInput,
} from "@ig/shared";
import { DomainEvents, type StoryEvent } from "../../common/events/events";
import { countUnreadMessagesForUser } from "../../common/unread/count-unread-messages";
import type { MessageType, Prisma } from "../../generated/prisma/client";
import { PrismaService } from "../../infra/prisma/prisma.service";
import { JobQueue } from "../../infra/queue/job-queue";
import { RealtimeGateway } from "../../infra/realtime/realtime.gateway";
import {
  DirectPresenter,
  conversationInclude,
  messageInclude,
} from "./direct.presenter";

const DIRECT_SCHEDULED_MESSAGE_JOB = "direct.scheduled-message";

interface ScheduledMessagePayload {
  messageId: string;
  conversationId: string;
  senderId: string;
  memberIds: string[];
}

@Injectable()
export class DirectService implements OnModuleInit {
  constructor(
    private readonly prisma: PrismaService,
    private readonly presenter: DirectPresenter,
    private readonly realtime: RealtimeGateway,
    private readonly queue: JobQueue
  ) {}

  onModuleInit() {
    this.queue.register<ScheduledMessagePayload>(DIRECT_SCHEDULED_MESSAGE_JOB, (payload) =>
      this.deliverScheduledMessage(
        payload.messageId,
        payload.conversationId,
        payload.senderId,
        payload.memberIds
      )
    );
  }

  async listConversations(
    userId: string,
    query: GetConversationsQuery
  ): Promise<Paginated<ConversationPreview>> {
    const limit = query.limit ?? 20;
    const folder = query.folder ?? "primary";

    const memberStatus = folder === "requests" ? "REQUEST" : "ACTIVE";

    const where: Prisma.ConversationWhereInput = {
      members: {
        some: {
          userId,
          status: memberStatus,
        },
      },
    };

    if (query.cursor) {
      const cursorConv = await this.prisma.conversation.findUnique({
        where: { id: query.cursor },
        select: { lastMessageAt: true },
      });
      if (cursorConv) {
        where.lastMessageAt = { lt: cursorConv.lastMessageAt };
      }
    }

    const rows = await this.prisma.conversation.findMany({
      where,
      orderBy: { lastMessageAt: "desc" },
      take: limit + 1,
      include: conversationInclude,
    });

    const hasNext = rows.length > limit;
    const items = hasNext ? rows.slice(0, limit) : rows;
    const nextCursor = hasNext ? items[items.length - 1].id : null;

    const presented = await Promise.all(
      items.map((row) => this.presenter.presentConversation(row, userId))
    );

    // Sort pinned conversations to top within folder
    presented.sort((a, b) => {
      if (a.isPinned !== b.isPinned) return a.isPinned ? -1 : 1;
      return new Date(b.lastMessageAt).getTime() - new Date(a.lastMessageAt).getTime();
    });

    return {
      items: presented,
      nextCursor,
    };
  }

  async getConversation(userId: string, id: string): Promise<ConversationDetail> {
    const conv = await this.prisma.conversation.findUnique({
      where: { id },
      include: conversationInclude,
    });

    if (!conv) {
      throw new NotFoundException("Conversation not found");
    }

    const member = conv.members.find((m) => m.userId === userId);
    if (!member || member.status === "LEFT") {
      throw new ForbiddenException("You are not a member of this conversation");
    }

    return this.presenter.presentConversationDetail(conv, userId);
  }

  async createConversation(
    userId: string,
    input: CreateConversationInput
  ): Promise<ConversationPreview> {
    const targetIds = [...new Set(input.participantIds.filter((id) => id !== userId))];
    if (targetIds.length === 0) {
      throw new BadRequestException("At least one other participant is required");
    }

    // 1-on-1 Direct Chat
    if (targetIds.length === 1) {
      const otherId = targetIds[0];

      // Check user existence
      const targetUser = await this.prisma.user.findUnique({
        where: { id: otherId, status: "ACTIVE", deletedAt: null },
        select: { id: true, isPrivate: true },
      });
      if (!targetUser) {
        throw new NotFoundException("User not found");
      }

      // Check blocks
      const isBlocked = await this.prisma.block.findFirst({
        where: {
          OR: [
            { blockerId: userId, blockedId: otherId },
            { blockerId: otherId, blockedId: userId },
          ],
        },
      });
      if (isBlocked) {
        throw new ForbiddenException("Cannot message this user");
      }

      const directKey = [userId, otherId].sort().join(":");

      // Check existing conversation
      const existing = await this.prisma.conversation.findUnique({
        where: { directKey },
        include: conversationInclude,
      });

      if (existing) {
        // Ensure caller is active member
        const currentMember = existing.members.find((m) => m.userId === userId);
        if (currentMember && currentMember.status !== "ACTIVE") {
          await this.prisma.conversationMember.update({
            where: { conversationId_userId: { conversationId: existing.id, userId } },
            data: { status: "ACTIVE" },
          });
        }
        return this.presenter.presentConversation(existing, userId);
      }

      // Check recipient messaging privacy
      await this.assertMayMessage(userId, otherId);

      // Determine recipient status (ACTIVE or REQUEST)
      // If recipient follows caller, active directly. Otherwise request.
      const followsCaller = await this.prisma.follow.findUnique({
        where: { followerId_followingId: { followerId: otherId, followingId: userId } },
      });
      const recipientStatus = followsCaller ? "ACTIVE" : "REQUEST";

      const created = await this.prisma.conversation.create({
        data: {
          type: "DIRECT",
          directKey,
          createdById: userId,
          members: {
            create: [
              { userId, role: "ADMIN", status: "ACTIVE" },
              { userId: otherId, role: "MEMBER", status: recipientStatus },
            ],
          },
        },
        include: conversationInclude,
      });

      return this.presenter.presentConversation(created, userId);
    }

    // Group Chat
    const users = await this.prisma.user.findMany({
      where: { id: { in: targetIds }, status: "ACTIVE", deletedAt: null },
      select: { id: true },
    });
    if (users.length !== targetIds.length) {
      throw new BadRequestException("Some participants were not found");
    }

    const created = await this.prisma.conversation.create({
      data: {
        type: "GROUP",
        title: input.title ?? null,
        createdById: userId,
        members: {
          create: [
            { userId, role: "ADMIN", status: "ACTIVE" },
            ...targetIds.map((tid) => ({
              userId: tid,
              role: "MEMBER" as const,
              status: "ACTIVE" as const,
            })),
          ],
        },
      },
      include: conversationInclude,
    });

    return this.presenter.presentConversation(created, userId);
  }

  private async assertMayMessage(senderId: string, recipientId: string) {
    const settings = await this.prisma.privacySettings.findUnique({
      where: { userId: recipientId },
      select: { allowMessages: true },
    });
    const audience = settings?.allowMessages ?? "EVERYONE";
    if (audience === "EVERYONE") return;
    if (audience === "OFF") {
      throw new ForbiddenException("This user does not accept messages");
    }
    const follow = await this.prisma.follow.findUnique({
      where:
        audience === "FOLLOWERS"
          ? { followerId_followingId: { followerId: senderId, followingId: recipientId } }
          : { followerId_followingId: { followerId: recipientId, followingId: senderId } },
      select: { status: true },
    });
    if (follow?.status !== "ACCEPTED") {
      throw new ForbiddenException("This user limited who can message them");
    }
  }

  async updateConversation(
    userId: string,
    id: string,
    input: UpdateConversationInput
  ): Promise<ConversationPreview> {
    const member = await this.prisma.conversationMember.findUnique({
      where: { conversationId_userId: { conversationId: id, userId } },
      include: { conversation: true },
    });

    if (!member || member.status !== "ACTIVE") {
      throw new ForbiddenException("You are not an active member of this conversation");
    }

    // Update conversation metadata (title, avatar)
    const convData: Prisma.ConversationUpdateInput = {};
    if (input.title !== undefined) convData.title = input.title;
    if (input.avatarMediaId !== undefined) {
      convData.avatarMedia = input.avatarMediaId
        ? { connect: { id: input.avatarMediaId } }
        : { disconnect: true };
    }

    if (Object.keys(convData).length > 0) {
      await this.prisma.conversation.update({
        where: { id },
        data: convData,
      });
    }

    // Update member preferences (isMuted, isPinned)
    const memberData: Prisma.ConversationMemberUpdateInput = {};
    if (input.isMuted !== undefined) memberData.isMuted = input.isMuted;
    if (input.isPinned !== undefined) memberData.isPinned = input.isPinned;

    if (Object.keys(memberData).length > 0) {
      await this.prisma.conversationMember.update({
        where: { conversationId_userId: { conversationId: id, userId } },
        data: memberData,
      });
    }

    const updated = await this.prisma.conversation.findUniqueOrThrow({
      where: { id },
      include: conversationInclude,
    });

    return this.presenter.presentConversation(updated, userId);
  }

  async addMembers(
    userId: string,
    id: string,
    input: AddConversationMembersInput
  ): Promise<ConversationDetail> {
    const member = await this.prisma.conversationMember.findUnique({
      where: { conversationId_userId: { conversationId: id, userId } },
      include: { conversation: true },
    });

    if (!member || member.status !== "ACTIVE") {
      throw new ForbiddenException("You are not an active member of this conversation");
    }

    if (member.conversation.type !== "GROUP") {
      throw new BadRequestException("Cannot add members to a 1-on-1 direct conversation");
    }

    const targetIds = [...new Set(input.userIds)];
    for (const targetId of targetIds) {
      await this.prisma.conversationMember.upsert({
        where: { conversationId_userId: { conversationId: id, userId: targetId } },
        create: { conversationId: id, userId: targetId, role: "MEMBER", status: "ACTIVE" },
        update: { status: "ACTIVE" },
      });
    }

    const updated = await this.prisma.conversation.findUniqueOrThrow({
      where: { id },
      include: conversationInclude,
    });

    return this.presenter.presentConversationDetail(updated, userId);
  }

  async leaveConversation(userId: string, id: string): Promise<void> {
    const member = await this.prisma.conversationMember.findUnique({
      where: { conversationId_userId: { conversationId: id, userId } },
      include: { conversation: true },
    });

    if (!member) {
      throw new NotFoundException("Not a member of this conversation");
    }

    if (member.conversation.type !== "GROUP") {
      throw new BadRequestException("Cannot leave a 1-on-1 direct conversation");
    }

    await this.prisma.conversationMember.update({
      where: { conversationId_userId: { conversationId: id, userId } },
      data: { status: "LEFT" },
    });
  }

  async acceptRequest(userId: string, id: string): Promise<ConversationPreview> {
    const member = await this.prisma.conversationMember.findUnique({
      where: { conversationId_userId: { conversationId: id, userId } },
    });

    if (!member) {
      throw new NotFoundException("Conversation not found");
    }

    await this.prisma.conversationMember.update({
      where: { conversationId_userId: { conversationId: id, userId } },
      data: { status: "ACTIVE" },
    });

    const updated = await this.prisma.conversation.findUniqueOrThrow({
      where: { id },
      include: conversationInclude,
    });

    return this.presenter.presentConversation(updated, userId);
  }

  async getMessages(
    userId: string,
    conversationId: string,
    query: GetMessagesQuery
  ): Promise<Paginated<MessageItem>> {
    const member = await this.prisma.conversationMember.findUnique({
      where: { conversationId_userId: { conversationId, userId } },
    });

    if (!member || member.status === "LEFT") {
      throw new ForbiddenException("You are not a member of this conversation");
    }

    const limit = query.limit ?? 30;
    const now = new Date();
    const where: Prisma.MessageWhereInput = {
      conversationId,
      OR: [{ scheduledAt: null }, { scheduledAt: { lte: now } }, { senderId: userId }],
    };

    if (query.cursor) {
      const cursorMsg = await this.prisma.message.findUnique({
        where: { id: query.cursor },
        select: { createdAt: true },
      });
      if (cursorMsg) {
        where.createdAt = { lt: cursorMsg.createdAt };
      }
    }

    const rows = await this.prisma.message.findMany({
      where,
      orderBy: { createdAt: "desc" },
      take: limit + 1,
      include: messageInclude,
    });

    const hasNext = rows.length > limit;
    const items = hasNext ? rows.slice(0, limit) : rows;
    const nextCursor = hasNext ? items[items.length - 1].id : null;

    const presented = items.map((msg) => this.presenter.presentMessage(msg, userId));

    return {
      items: presented,
      nextCursor,
    };
  }

  async sendMessage(
    userId: string,
    conversationId: string,
    input: SendMessageInput
  ): Promise<MessageItem> {
    const member = await this.prisma.conversationMember.findUnique({
      where: { conversationId_userId: { conversationId, userId } },
      include: {
        conversation: {
          include: { members: { select: { userId: true, status: true } } },
        },
      },
    });

    if (!member || member.status === "LEFT") {
      throw new ForbiddenException("Cannot send messages to this conversation");
    }

    // Idempotency check via senderId + clientId
    const existing = await this.prisma.message.findUnique({
      where: {
        senderId_clientId: {
          senderId: userId,
          clientId: input.clientId,
        },
      },
      include: messageInclude,
    });

    if (existing) {
      return this.presenter.presentMessage(existing, userId);
    }

    // Check blocks in direct conversation
    if (member.conversation.type === "DIRECT") {
      const other = member.conversation.members.find((m) => m.userId !== userId);
      if (other) {
        const isBlocked = await this.prisma.block.findFirst({
          where: {
            OR: [
              { blockerId: userId, blockedId: other.userId },
              { blockerId: other.userId, blockedId: userId },
            ],
          },
        });
        if (isBlocked) {
          throw new ForbiddenException("Cannot send message to this user");
        }
      }
    }

    const scheduledAtDate = input.scheduledAt ? new Date(input.scheduledAt) : null;
    const isScheduledFuture = Boolean(scheduledAtDate && scheduledAtDate.getTime() > Date.now());

    const message = await this.prisma.message.create({
      data: {
        conversationId,
        senderId: userId,
        type: input.type as MessageType,
        text: input.text ?? null,
        mediaId: input.mediaId ?? null,
        sharedPostId: input.sharedPostId ?? null,
        sharedUserId: input.sharedUserId ?? null,
        storyId: input.storyId ?? null,
        replyToId: input.replyToId ?? null,
        scheduledAt: scheduledAtDate,
        clientId: input.clientId,
      },
      include: messageInclude,
    });

    const presented = this.presenter.presentMessage(message, userId);

    if (isScheduledFuture && scheduledAtDate) {
      const delayMs = Math.min(scheduledAtDate.getTime() - Date.now(), 2_147_483_647);
      this.queue.enqueue<ScheduledMessagePayload>(
        DIRECT_SCHEDULED_MESSAGE_JOB,
        {
          messageId: message.id,
          conversationId,
          senderId: userId,
          memberIds: member.conversation.members.map((m) => m.userId),
        },
        { delayMs, jobId: `sched-${message.id}`, attempts: 2 }
      );
      return presented;
    }

    // Update conversation lastMessage info
    await this.prisma.conversation.update({
      where: { id: conversationId },
      data: {
        lastMessageId: message.id,
        lastMessageAt: message.createdAt,
      },
    });

    // Update sender's last read message
    await this.prisma.conversationMember.update({
      where: { conversationId_userId: { conversationId, userId } },
      data: { lastReadMessageId: message.id },
    });

    // Broadcast via WebSockets
    this.realtime.sendToConversation(conversationId, "message:new", presented);

    for (const m of member.conversation.members) {
      this.realtime.sendToUser(m.userId, "message:new", presented);
      if (m.userId !== userId) {
        void this.sendUnreadCount(m.userId);
      }
    }

    return presented;
  }

  async editMessage(userId: string, id: string, text: string): Promise<MessageItem> {
    const msg = await this.prisma.message.findUnique({
      where: { id },
      include: messageInclude,
    });

    if (!msg) {
      throw new NotFoundException("Message not found");
    }

    if (msg.senderId !== userId) {
      throw new ForbiddenException("Cannot edit messages from other users");
    }

    if (msg.deletedAt) {
      throw new BadRequestException("Cannot edit deleted message");
    }

    // 15-minute edit window
    const fifteenMinutes = 15 * 60 * 1000;
    if (Date.now() - msg.createdAt.getTime() > fifteenMinutes) {
      throw new BadRequestException("Messages can only be edited within 15 minutes of sending");
    }

    const updated = await this.prisma.message.update({
      where: { id },
      data: {
        text,
        editedAt: new Date(),
      },
      include: messageInclude,
    });

    const presented = this.presenter.presentMessage(updated, userId);
    this.realtime.sendToConversation(msg.conversationId, "message:updated", presented);

    const members = await this.prisma.conversationMember.findMany({
      where: { conversationId: msg.conversationId, status: "ACTIVE" },
      select: { userId: true },
    });
    for (const m of members) {
      this.realtime.sendToUser(m.userId, "message:updated", presented);
    }

    return presented;
  }

  async deleteMessage(userId: string, id: string): Promise<MessageItem> {
    const msg = await this.prisma.message.findUnique({
      where: { id },
      include: messageInclude,
    });

    if (!msg) {
      throw new NotFoundException("Message not found");
    }

    if (msg.senderId !== userId) {
      throw new ForbiddenException("Cannot unsend messages from other users");
    }

    const updated = await this.prisma.message.update({
      where: { id },
      data: {
        deletedAt: new Date(),
        text: null,
      },
      include: messageInclude,
    });

    const presented = this.presenter.presentMessage(updated, userId);
    this.realtime.sendToConversation(msg.conversationId, "message:updated", presented);

    const members = await this.prisma.conversationMember.findMany({
      where: { conversationId: msg.conversationId, status: "ACTIVE" },
      select: { userId: true },
    });
    for (const m of members) {
      this.realtime.sendToUser(m.userId, "message:updated", presented);
    }

    return presented;
  }

  async reactToMessage(userId: string, messageId: string, emoji: string): Promise<MessageItem> {
    const msg = await this.prisma.message.findUnique({
      where: { id: messageId },
      include: { conversation: { select: { id: true, members: { select: { userId: true } } } } },
    });

    if (!msg) {
      throw new NotFoundException("Message not found");
    }

    const isMember = msg.conversation.members.some((m) => m.userId === userId);
    if (!isMember) {
      throw new ForbiddenException("You are not a member of this conversation");
    }

    await this.prisma.messageReaction.upsert({
      where: { messageId_userId: { messageId, userId } },
      create: { messageId, userId, emoji },
      update: { emoji },
    });

    const updated = await this.prisma.message.findUniqueOrThrow({
      where: { id: messageId },
      include: messageInclude,
    });

    const presented = this.presenter.presentMessage(updated, userId);
    this.realtime.sendToConversation(msg.conversationId, "message:updated", presented);
    for (const m of msg.conversation.members) {
      this.realtime.sendToUser(m.userId, "message:updated", presented);
    }

    return presented;
  }

  async removeReaction(userId: string, messageId: string): Promise<MessageItem> {
    const msg = await this.prisma.message.findUnique({
      where: { id: messageId },
      include: { conversation: { select: { id: true, members: { select: { userId: true } } } } },
    });

    if (!msg) {
      throw new NotFoundException("Message not found");
    }

    await this.prisma.messageReaction.deleteMany({
      where: { messageId, userId },
    });

    const updated = await this.prisma.message.findUniqueOrThrow({
      where: { id: messageId },
      include: messageInclude,
    });

    const presented = this.presenter.presentMessage(updated, userId);
    this.realtime.sendToConversation(msg.conversationId, "message:updated", presented);
    for (const m of msg.conversation.members) {
      this.realtime.sendToUser(m.userId, "message:updated", presented);
    }

    return presented;
  }

  async markRead(userId: string, conversationId: string, messageId: string): Promise<void> {
    await this.prisma.conversationMember.update({
      where: { conversationId_userId: { conversationId, userId } },
      data: { lastReadMessageId: messageId },
    });

    const payload = { conversationId, userId, messageId };
    this.realtime.sendToConversation(conversationId, "conversation:read", payload);

    const members = await this.prisma.conversationMember.findMany({
      where: { conversationId, status: "ACTIVE" },
      select: { userId: true },
    });
    for (const m of members) {
      this.realtime.sendToUser(m.userId, "conversation:read", payload);
    }

    await this.sendUnreadCount(userId);
  }

  async sendStoryReply(
    viewerId: string,
    targetUserId: string,
    storyId: string,
    text: string
  ): Promise<MessageItem> {
    const conv = await this.createConversation(viewerId, { participantIds: [targetUserId] });
    return this.sendMessage(viewerId, conv.id, {
      clientId: `reply_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
      type: "STORY_REPLY",
      storyId,
      text,
    });
  }

  async sendStoryReaction(
    viewerId: string,
    targetUserId: string,
    storyId: string,
    emoji: string
  ): Promise<MessageItem> {
    const conv = await this.createConversation(viewerId, { participantIds: [targetUserId] });
    return this.sendMessage(viewerId, conv.id, {
      clientId: `reaction_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
      type: "STORY_REACTION",
      storyId,
      text: emoji,
    });
  }

  @OnEvent(DomainEvents.StoryReacted)
  async handleStoryReacted(event: StoryEvent) {
    if (!event.reaction || event.authorId === event.actorId) return;
    try {
      await this.sendStoryReaction(event.actorId, event.authorId, event.storyId, event.reaction);
    } catch {
      // Ignore if direct blocked or disabled
    }
  }

  @OnEvent(DomainEvents.StoryReplied)
  async handleStoryReplied(event: StoryEvent) {
    if (!event.text || event.authorId === event.actorId) return;
    try {
      await this.sendStoryReply(event.actorId, event.authorId, event.storyId, event.text);
    } catch {
      // Ignore if direct blocked or disabled
    }
  }

  async countUnreadMessages(userId: string): Promise<number> {
    return countUnreadMessagesForUser(this.prisma, userId);
  }

  private async sendUnreadCount(userId: string) {
    const [notificationsCount, messagesCount] = await Promise.all([
      this.prisma.notification.count({ where: { recipientId: userId, readAt: null } }),
      this.countUnreadMessages(userId),
    ]);
    this.realtime.sendUnread(userId, { notifications: notificationsCount, messages: messagesCount });
  }

  private async deliverScheduledMessage(
    messageId: string,
    conversationId: string,
    senderId: string,
    memberIds: string[]
  ) {
    try {
      const msg = await this.prisma.message.findUnique({
        where: { id: messageId },
        include: messageInclude,
      });
      if (!msg || msg.deletedAt) return;

      await this.prisma.conversation.update({
        where: { id: conversationId },
        data: { lastMessageId: msg.id, lastMessageAt: new Date() },
      });

      const presented = this.presenter.presentMessage(msg, senderId);
      this.realtime.sendToConversation(conversationId, "message:new", presented);
      for (const memberId of memberIds) {
        this.realtime.sendToUser(memberId, "message:new", presented);
        if (memberId !== senderId) {
          void this.sendUnreadCount(memberId);
        }
      }
    } catch {
      // ignore if conversation or message deleted before scheduled time
    }
  }

  async translateMessage(
    userId: string,
    messageId: string,
    targetLang: "ru" | "en"
  ): Promise<{ messageId: string; originalText: string; translatedText: string; targetLang: "ru" | "en" }> {
    const msg = await this.prisma.message.findUnique({
      where: { id: messageId },
      include: {
        conversation: { include: { members: { select: { userId: true, status: true } } } },
      },
    });
    if (!msg || msg.deletedAt) throw new NotFoundException("Message not found");
    const isMember = msg.conversation.members.some((m) => m.userId === userId && m.status !== "LEFT");
    if (!isMember) throw new ForbiddenException("Access denied");

    const originalText = msg.text ?? "";
    const PHRASES_EN_TO_RU: Record<string, string> = {
      hello: "привет",
      hi: "привет",
      thanks: "спасибо",
      "thank you": "спасибо",
      "how are you": "как дела",
      "good morning": "доброе утро",
      ok: "хорошо",
      yes: "да",
      no: "нет",
    };
    const PHRASES_RU_TO_EN: Record<string, string> = {
      привет: "hello",
      спасибо: "thank you",
      "как дела": "how are you",
      "доброе утро": "good morning",
      хорошо: "ok",
      да: "yes",
      нет: "no",
    };

    const normalized = originalText.trim().toLowerCase();
    const mapped =
      targetLang === "ru" ? PHRASES_EN_TO_RU[normalized] : PHRASES_RU_TO_EN[normalized];
    const translatedText = mapped ?? `[${targetLang.toUpperCase()}] ${originalText}`;

    return {
      messageId: msg.id,
      originalText,
      translatedText,
      targetLang,
    };
  }
}
