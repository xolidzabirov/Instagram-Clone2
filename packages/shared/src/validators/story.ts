import { z } from "zod";

export const storyStickerSchema = z.object({
  type: z.enum(["mention", "hashtag", "location", "link"]),
  text: z.string().max(100).optional(),
  url: z.string().url().max(500).optional(),
  x: z.number().min(0).max(1),
  y: z.number().min(0).max(1),
  scale: z.number().optional(),
  rotation: z.number().optional(),
});

export const createStorySchema = z.object({
  mediaId: z.string().uuid("Invalid media ID"),
  audience: z.enum(["ALL", "CLOSE_FRIENDS"]).default("ALL"),
  stickers: z.array(storyStickerSchema).max(20).optional().default([]),
});

export type CreateStoryInput = z.infer<typeof createStorySchema>;

export const storyReactionSchema = z.object({
  emoji: z.string().min(1).max(16),
});

export type StoryReactionInput = z.infer<typeof storyReactionSchema>;

export const storyReplySchema = z.object({
  text: z.string().trim().min(1, "Reply cannot be empty").max(500),
});

export type StoryReplyInput = z.infer<typeof storyReplySchema>;

export const createHighlightSchema = z.object({
  title: z.string().trim().min(1, "Title cannot be empty").max(30),
  coverMediaId: z.string().uuid().optional().nullable(),
  storyIds: z.array(z.string().uuid()).min(1, "At least one story is required"),
});

export type CreateHighlightInput = z.infer<typeof createHighlightSchema>;

export const updateHighlightSchema = z.object({
  title: z.string().trim().min(1).max(30).optional(),
  coverMediaId: z.string().uuid().optional().nullable(),
  storyIds: z.array(z.string().uuid()).min(1).optional(),
});

export type UpdateHighlightInput = z.infer<typeof updateHighlightSchema>;
