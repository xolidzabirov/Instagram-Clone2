import type { ExploreItem } from "@ig/shared";
import { http } from "@/shared/api";

export interface ExploreResponse {
  items: ExploreItem[];
  nextCursor: string | null;
}

export const exploreApi = {
  get: (cursor?: string, limit = 18) =>
    http.get<ExploreResponse>("/explore", { params: { cursor, limit } }).then((res) => res.data),
};
