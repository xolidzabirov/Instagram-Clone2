import type { LocationSummary, Post } from "./post";
import type { UserPreview } from "./user";

export type SearchType = "all" | "users" | "hashtags" | "locations";

export interface HashtagSummary {
  id: string;
  name: string;
  postsCount: number;
}

export interface LocationDetail extends LocationSummary {
  address: string | null;
  lat: number;
  lng: number;
  postsCount: number;
}

export interface SearchResult {
  users: UserPreview[];
  hashtags: HashtagSummary[];
  locations: LocationSummary[];
}

export type SearchHistoryType = "USER" | "HASHTAG" | "LOCATION" | "QUERY";

export interface SearchHistoryItem {
  id: string;
  type: SearchHistoryType;
  targetUser?: UserPreview | null;
  targetHashtag?: HashtagSummary | null;
  targetLocation?: LocationSummary | null;
  query?: string | null;
  createdAt: string;
}
