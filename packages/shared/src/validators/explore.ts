import { z } from "zod";

export const exploreQuerySchema = z.object({
  cursor: z.string().optional(),
  limit: z.coerce.number().int().min(1).max(50).default(18),
});

export type ExploreQuery = z.infer<typeof exploreQuerySchema>;
