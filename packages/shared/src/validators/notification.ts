import { z } from "zod";

export const updateNotificationSettingsSchema = z.object({
  likes: z.enum(["OFF", "FOLLOWING", "EVERYONE"]).optional(),
  comments: z.enum(["OFF", "FOLLOWING", "EVERYONE"]).optional(),
  follows: z.enum(["OFF", "FOLLOWING", "EVERYONE"]).optional(),
  mentions: z.enum(["OFF", "FOLLOWING", "EVERYONE"]).optional(),
  messages: z.enum(["OFF", "FOLLOWING", "EVERYONE"]).optional(),
  pushEnabled: z.boolean().optional(),
});

export type UpdateNotificationSettingsInput = z.infer<typeof updateNotificationSettingsSchema>;
