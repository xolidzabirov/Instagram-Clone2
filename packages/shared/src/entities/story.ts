/**
 * Story entity — shared domain model
 */

import type { UserPreview } from "./user";

export type StoryAudience = "ALL" | "CLOSE_FRIENDS";

export interface StorySticker {
  type: "mention" | "hashtag" | "location" | "link";
  text?: string;
  url?: string;
  x: number;
  y: number;
  scale?: number;
  rotation?: number;
}

export interface StoryMediaItem {
  id: string;
  type: "IMAGE" | "VIDEO";
  width: number | null;
  height: number | null;
  durationMs: number | null;
  blurhash: string | null;
  urls: Record<string, string>;
}

export interface Story {
  id: string;
  authorId: string;
  author: UserPreview;
  media: StoryMediaItem;
  audience: StoryAudience;
  stickers: StorySticker[];
  durationMs: number;
  viewsCount: number;
  isViewed: boolean;
  reaction: string | null;
  isCloseFriends: boolean;
  canDelete: boolean;
  createdAt: string;
  expiresAt: string;
}

export interface StoryTrayItem {
  user: UserPreview;
  hasUnseen: boolean;
  hasCloseFriends: boolean;
  latestAt: string;
  storiesCount: number;
}

export interface StoryViewer {
  user: UserPreview;
  viewedAt: string;
  reaction: string | null;
}

export interface Highlight {
  id: string;
  ownerId: string;
  title: string;
  coverUrl: string | null;
  storiesCount: number;
  createdAt: string;
}

export interface HighlightDetail extends Highlight {
  stories: Story[];
}
