import { z } from "zod";

export const reelsFeedQuerySchema = z.object({
  type: z.enum(["for_you", "friends"]).default("for_you"),
  cursor: z.string().optional(),
  limit: z.coerce.number().int().min(1).max(50).default(10),
});

export type ReelsFeedQuery = z.infer<typeof reelsFeedQuerySchema>;
export type ReelsFeedQueryInput = z.input<typeof reelsFeedQuerySchema>;

export const audioSearchQuerySchema = z.object({
  q: z.string().trim().min(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});

export type AudioSearchQuery = z.infer<typeof audioSearchQuerySchema>;
export type AudioSearchQueryInput = z.input<typeof audioSearchQuerySchema>;

export const audioPostsQuerySchema = z.object({
  cursor: z.string().optional(),
  limit: z.coerce.number().int().min(1).max(50).default(24),
});

export type AudioPostsQuery = z.infer<typeof audioPostsQuerySchema>;
export type AudioPostsQueryInput = z.input<typeof audioPostsQuerySchema>;
