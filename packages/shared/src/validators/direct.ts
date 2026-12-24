import { z } from "zod";

export const createConversationSchema = z.object({
  participantIds: z.array(z.string().uuid()).min(1),
  title: z.string().trim().max(100).optional(),
});

export type CreateConversationInput = z.infer<typeof createConversationSchema>;

export const updateConversationSchema = z.object({
  title: z.string().trim().max(100).optional(),
  avatarMediaId: z.string().uuid().nullable().optional(),
  isMuted: z.boolean().optional(),
  isPinned: z.boolean().optional(),
});

export type UpdateConversationInput = z.infer<typeof updateConversationSchema>;

export const addConversationMembersSchema = z.object({
  userIds: z.array(z.string().uuid()).min(1),
});

export type AddConversationMembersInput = z.infer<typeof addConversationMembersSchema>;

export const sendMessageSchema = z.object({
  clientId: z.string().min(1).max(64),
  type: z
    .enum([
      "TEXT",
      "MEDIA",
      "VOICE",
      "POST_SHARE",
      "PROFILE_SHARE",
      "STORY_REPLY",
      "STORY_REACTION",
      "LIKE",
    ])
    .default("TEXT"),
  text: z.string().max(2000).optional(),
  mediaId: z.string().uuid().optional(),
  sharedPostId: z.string().uuid().optional(),
  sharedUserId: z.string().uuid().optional(),
  storyId: z.string().uuid().optional(),
  replyToId: z.string().uuid().optional(),
  scheduledAt: z.iso.datetime().optional(),
});

export type SendMessageInput = z.infer<typeof sendMessageSchema>;
export type SendMessageForm = z.input<typeof sendMessageSchema>;

export const editMessageSchema = z.object({
  text: z.string().min(1).max(2000),
});

export type EditMessageInput = z.infer<typeof editMessageSchema>;

export const messageReactionSchema = z.object({
  emoji: z.string().min(1).max(16),
});

export type MessageReactionInput = z.infer<typeof messageReactionSchema>;

export const markReadSchema = z.object({
  messageId: z.string().uuid(),
});

export type MarkReadInput = z.infer<typeof markReadSchema>;

export const getConversationsQuerySchema = z.object({
  folder: z.enum(["primary", "general", "requests"]).default("primary"),
  cursor: z.string().optional(),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});

export type GetConversationsQuery = z.infer<typeof getConversationsQuerySchema>;
export type GetConversationsQueryInput = z.input<typeof getConversationsQuerySchema>;

export const getMessagesQuerySchema = z.object({
  cursor: z.string().optional(),
  limit: z.coerce.number().int().min(1).max(50).default(30),
});

export type GetMessagesQuery = z.infer<typeof getMessagesQuerySchema>;
export type GetMessagesQueryInput = z.input<typeof getMessagesQuerySchema>;

export const createNoteSchema = z.object({
  text: z.string().min(1).max(60),
  audience: z.enum(["MUTUAL_FOLLOWERS", "CLOSE_FRIENDS"]).default("MUTUAL_FOLLOWERS"),
});

export type CreateNoteInput = z.infer<typeof createNoteSchema>;

export const translateMessageSchema = z.object({
  targetLang: z.enum(["ru", "en"]).default("ru"),
});

export type TranslateMessageInput = z.infer<typeof translateMessageSchema>;
export type CreateNoteForm = z.input<typeof createNoteSchema>;
