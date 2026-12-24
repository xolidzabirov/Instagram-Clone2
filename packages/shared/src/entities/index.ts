/**
 * Shared domain entities — barrel export
 */

export type {
  User,
  UserPreview,
  UserLink,
  UserProfile,
  Relationship,
  FollowListItem,
  SuggestedUser,
  FollowRequest,
  FollowStatus,
  CurrentUser,
  Language,
  UserRole,
} from "./user";
export type { AuthResponse, SessionInfo, UsernameAvailability } from "./session";
export type {
  Post,
  PostType,
  AspectRatio,
  PostTag,
  PostMediaItem,
  LocationSummary,
  PostPreview,
  FeedItem,
} from "./post";
export type { Comment, CommentLikeState } from "./comment";
export type {
  Story,
  StoryAudience,
  StorySticker,
  StoryMediaItem,
  StoryTrayItem,
  StoryViewer,
  Highlight,
  HighlightDetail,
} from "./story";
export type {
  Notification,
  NotificationType,
  UnreadCounts,
  NotificationLevel,
  NotificationSettings,
} from "./notification";
export type { Paginated } from "./pagination";
export type { MediaUpload, MediaInfo, MediaStatus } from "./media";
export type { Collection } from "./collection";
export type {
  ConversationType,
  MemberRole,
  MemberStatus,
  MessageType,
  NoteAudience,
  MessageReactionItem,
  MessageMediaItem,
  MessageReplyPreview,
  MessageItem,
  ConversationMemberItem,
  ConversationPreview,
  ConversationDetail,
  NoteItem,
} from "./direct";
export type { AudioSummary, AudioDetail } from "./audio";
export type { Topic, UserTopic } from "./topic";
export type { ExploreLayout, ExploreItem } from "./explore";
export type {
  SearchType,
  HashtagSummary,
  LocationDetail,
  SearchResult,
  SearchHistoryType,
  SearchHistoryItem,
} from "./search";
export type {
  InteractionAudience,
  PrivacySettings,
  ReportTarget,
  ReportReason,
  ReportStatus,
  ReportResolveAction,
  ReportItem,
} from "./settings";
export type { MapPostMarker } from "./map";
