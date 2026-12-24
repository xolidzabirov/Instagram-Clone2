import { z } from "zod";

export const interactionAudienceSchema = z.enum(["EVERYONE", "FOLLOWING", "FOLLOWERS", "OFF"]);

export const updatePrivacySettingsSchema = z
  .object({
    allowComments: interactionAudienceSchema.optional(),
    allowMentions: interactionAudienceSchema.optional(),
    allowMessages: interactionAudienceSchema.optional(),
    hiddenWords: z.array(z.string().trim().min(1).max(60)).max(200).optional(),
    hideLikeCounts: z.boolean().optional(),
  })
  .strict();

export type UpdatePrivacySettingsInput = z.infer<typeof updatePrivacySettingsSchema>;

export const reportTargetSchema = z.enum(["POST", "COMMENT", "USER", "MESSAGE", "STORY"]);

export const reportReasonSchema = z.enum([
  "SPAM",
  "NUDITY",
  "HATE",
  "VIOLENCE",
  "HARASSMENT",
  "SCAM",
  "FALSE_INFO",
  "IP_VIOLATION",
  "SELF_HARM",
  "OTHER",
]);

export const createReportSchema = z
  .object({
    targetType: reportTargetSchema,
    targetId: z.uuid(),
    reason: reportReasonSchema,
    details: z.string().trim().max(1000).optional(),
  })
  .strict();

export type CreateReportInput = z.infer<typeof createReportSchema>;

export const adminReportsQuerySchema = z.object({
  status: z.enum(["OPEN", "RESOLVED", "REJECTED"]).default("OPEN"),
  cursor: z.string().optional(),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});

export type AdminReportsQuery = z.infer<typeof adminReportsQuerySchema>;

export const resolveReportSchema = z
  .object({
    action: z.enum(["HIDE", "BAN_USER", "REJECT"]),
  })
  .strict();

export type ResolveReportInput = z.infer<typeof resolveReportSchema>;

export const confirmAccountActionSchema = z
  .object({
    password: z.string().min(1, "Введите пароль"),
  })
  .strict();

export type ConfirmAccountActionInput = z.infer<typeof confirmAccountActionSchema>;
