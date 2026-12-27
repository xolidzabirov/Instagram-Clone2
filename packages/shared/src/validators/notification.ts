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

export const pushSubscriptionSchema = z.discriminatedUnion("platform", [
  z.object({
    platform: z.literal("EXPO"),
    expoToken: z.string().min(10).max(512),
  }),
  z.object({
    platform: z.literal("WEB"),
    endpoint: z.url(),
    p256dh: z.string().min(1).max(512).optional(),
    auth: z.string().min(1).max(512).optional(),
  }),
]);

export const deletePushSubscriptionSchema = z.object({
  expoToken: z.string().min(1).max(512).optional(),
  endpoint: z.string().min(1).max(2048).optional(),
});

export type PushSubscriptionInput = z.infer<typeof pushSubscriptionSchema>;
export type DeletePushSubscriptionInput = z.infer<typeof deletePushSubscriptionSchema>;
