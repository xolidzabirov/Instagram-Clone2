/**
 * Notification entity — shared domain model
 */

import type { UserPreview } from "./user";

export type NotificationType =
  | "LIKE"
  | "COMMENT"
  | "COMMENT_REPLY"
  | "COMMENT_LIKE"
  | "MENTION"
  | "TAG"
  | "FOLLOW"
  | "FOLLOW_REQUEST"
  | "FOLLOW_ACCEPTED"
  | "REPOST"
  | "STORY_MENTION"
  | "like"
  | "comment"
  | "follow"
  | "mention"
  | "follow_request"
  | "comment_like";

export interface Notification {
  id: string;
  type: NotificationType;
  actor: UserPreview;
  otherActorsCount?: number;
  groupKey?: string;
  postId?: string;
  postThumbnail?: string | null;
  commentId?: string;
  commentText?: string | null;
  storyId?: string;
  isRead: boolean;
  createdAt: string;
}

export interface UnreadCounts {
  notifications: number;
  messages: number;
}

export type NotificationLevel = "OFF" | "FOLLOWING" | "EVERYONE";

export interface NotificationSettings {
  userId: string;
  likes: NotificationLevel;
  comments: NotificationLevel;
  follows: NotificationLevel;
  mentions: NotificationLevel;
  messages: NotificationLevel;
  pushEnabled: boolean;
}
