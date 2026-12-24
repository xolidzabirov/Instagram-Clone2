import { z } from "zod";

export const mapPostsQuerySchema = z.object({
  swLat: z.coerce.number().min(-90).max(90).default(-90),
  swLng: z.coerce.number().min(-180).max(180).default(-180),
  neLat: z.coerce.number().min(-90).max(90).default(90),
  neLng: z.coerce.number().min(-180).max(180).default(180),
  limit: z.coerce.number().int().min(1).max(100).default(50),
});

export type MapPostsQuery = z.infer<typeof mapPostsQuerySchema>;
