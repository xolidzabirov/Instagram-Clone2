import type { HashtagPostsQuery, HashtagSummary, Paginated, PostPreview } from "@ig/shared";
import { http } from "@/shared/api";

export const hashtagApi = {
  get: (name: string) =>
    http.get<HashtagSummary>(`/hashtags/${encodeURIComponent(name.replace(/^#/, ""))}`).then((res) => res.data),

  posts: (name: string, query?: Partial<HashtagPostsQuery>) =>
    http
      .get<Paginated<PostPreview>>(`/hashtags/${encodeURIComponent(name.replace(/^#/, ""))}/posts`, {
        params: query,
      })
      .then((res) => res.data),
};
