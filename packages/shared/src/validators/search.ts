import { z } from "zod";

export const searchQuerySchema = z.object({
  q: z.string().trim().default(""),
  type: z.enum(["all", "users", "hashtags", "locations"]).default("all"),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});

export type SearchQuery = z.infer<typeof searchQuerySchema>;
export type SearchQueryInput = z.input<typeof searchQuerySchema>;

export const createSearchHistorySchema = z.object({
  type: z.enum(["USER", "HASHTAG", "LOCATION", "QUERY"]),
  targetId: z.string().uuid().optional(),
  query: z.string().trim().max(100).optional(),
});

export type CreateSearchHistoryInput = z.infer<typeof createSearchHistorySchema>;

export const hashtagPostsQuerySchema = z.object({
  sort: z.enum(["top", "recent"]).default("top"),
  cursor: z.string().optional(),
  limit: z.coerce.number().int().min(1).max(50).default(24),
});

export type HashtagPostsQuery = z.infer<typeof hashtagPostsQuerySchema>;
export type HashtagPostsQueryInput = z.input<typeof hashtagPostsQuerySchema>;

export const locationPostsQuerySchema = z.object({
  sort: z.enum(["top", "recent"]).default("top"),
  cursor: z.string().optional(),
  limit: z.coerce.number().int().min(1).max(50).default(24),
});

export type LocationPostsQuery = z.infer<typeof locationPostsQuerySchema>;
export type LocationPostsQueryInput = z.input<typeof locationPostsQuerySchema>;

export const locationSearchQuerySchema = z.object({
  q: z.string().trim().default(""),
  limit: z.coerce.number().int().min(1).max(50).default(10),
});

export type LocationSearchQuery = z.infer<typeof locationSearchQuerySchema>;
export type LocationSearchQueryInput = z.input<typeof locationSearchQuerySchema>;

export const createLocationSchema = z.object({
  name: z.string().trim().min(1).max(200),
  city: z.string().trim().max(100).nullable().optional(),
  country: z.string().trim().max(100).nullable().optional(),
  lat: z.number().min(-90).max(90).default(38.5598),
  lng: z.number().min(-180).max(180).default(68.787),
});

export type CreateLocationInput = z.infer<typeof createLocationSchema>;
