/**
 * Direct messaging and Notes entities — shared domain model
 */

import type { UserPreview } from "./user";
import type { PostPreview } from "./post";

export type ConversationType = "DIRECT" | "GROUP";
export type MemberRole = "ADMIN" | "MEMBER";
export type MemberStatus = "ACTIVE" | "REQUEST" | "LEFT";
export type MessageType =
  | "TEXT"
  | "MEDIA"
  | "VOICE"
  | "POST_SHARE"
  | "PROFILE_SHARE"
  | "STORY_REPLY"
  | "STORY_REACTION"
  | "LIKE";

export type NoteAudience = "MUTUAL_FOLLOWERS" | "CLOSE_FRIENDS";

export interface MessageReactionItem {
  emoji: string;
  userId: string;
  createdAt: string;
}

export interface MessageMediaItem {
  id: string;
  type: "IMAGE" | "VIDEO" | "AUDIO";
  width: number | null;
  height: number | null;
  blurhash: string | null;
  urls: Record<string, string>;
}

export interface MessageReplyPreview {
  id: string;
  senderId: string;
  senderUsername?: string;
  text: string | null;
  type: MessageType;
}

export interface MessageItem {
  id: string;
  conversationId: string;
  senderId: string;
  sender?: UserPreview;
  type: MessageType;
  text: string | null;
  mediaId: string | null;
  media?: MessageMediaItem | null;
  sharedPostId: string | null;
  sharedPost?: PostPreview | null;
  sharedUserId: string | null;
  sharedUser?: UserPreview | null;
  storyId: string | null;
  replyToId: string | null;
  replyTo?: MessageReplyPreview | null;
  clientId: string;
  reactions: MessageReactionItem[];
  scheduledAt: string | null;
  editedAt: string | null;
  deletedAt: string | null;
  createdAt: string;
}

export interface ConversationMemberItem {
  conversationId: string;
  userId: string;
  user: UserPreview;
  role: MemberRole;
  status: MemberStatus;
  lastReadMessageId: string | null;
  isMuted: boolean;
  isPinned: boolean;
  joinedAt: string;
}

export interface ConversationPreview {
  id: string;
  type: ConversationType;
  title: string | null;
  avatarUrl: string | null;
  lastMessage: MessageItem | null;
  lastMessageAt: string;
  unreadCount: number;
  isMuted: boolean;
  isPinned: boolean;
  members: ConversationMemberItem[];
  otherParticipant?: UserPreview | null;
  isOnline?: boolean;
  lastSeenAt?: string | null;
}

export interface ConversationDetail extends ConversationPreview {
  createdById: string;
  createdAt: string;
}

export interface NoteItem {
  id: string;
  authorId: string;
  author: UserPreview;
  text: string;
  audience: NoteAudience;
  expiresAt: string;
  createdAt: string;
}
