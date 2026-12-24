/**
 * Privacy settings and moderation entities — shared domain model
 */

import type { UserPreview } from "./user";

export type InteractionAudience = "EVERYONE" | "FOLLOWING" | "FOLLOWERS" | "OFF";

export interface PrivacySettings {
  allowComments: InteractionAudience;
  allowMentions: InteractionAudience;
  allowMessages: InteractionAudience;
  hiddenWords: string[];
  hideLikeCounts: boolean;
}

export type ReportTarget = "POST" | "COMMENT" | "USER" | "MESSAGE" | "STORY";

export type ReportReason =
  | "SPAM"
  | "NUDITY"
  | "HATE"
  | "VIOLENCE"
  | "HARASSMENT"
  | "SCAM"
  | "FALSE_INFO"
  | "IP_VIOLATION"
  | "SELF_HARM"
  | "OTHER";

export type ReportStatus = "OPEN" | "RESOLVED" | "REJECTED";

export type ReportResolveAction = "HIDE" | "BAN_USER" | "REJECT";

export interface ReportItem {
  id: string;
  targetType: ReportTarget;
  targetId: string;
  reason: ReportReason;
  details: string | null;
  status: ReportStatus;
  reporter: UserPreview;
  resolvedBy: UserPreview | null;
  resolvedAt: string | null;
  createdAt: string;
}
