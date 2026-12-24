import type {
  AudioDetail,
  AudioSummary,
  Paginated,
  Post,
  PostPreview,
  ReelsFeedQuery,
} from "@ig/shared";
import { http } from "@/shared/api";

export type ReelsFeedType = ReelsFeedQuery["type"];

export const reelApi = {
  getFeed: (type: ReelsFeedType, cursor?: string) =>
    http.get<Paginated<Post>>("/reels", { params: { type, cursor, limit: 10 } }).then((r) => r.data),

  recordView: (id: string) => http.post<void>(`/reels/${id}/view`).then((r) => r.data),

  getAudio: (id: string) => http.get<AudioDetail>(`/audio/${id}`).then((r) => r.data),

  searchAudio: (q: string) =>
    http.get<AudioSummary[]>("/audio/search", { params: { q, limit: 20 } }).then((r) => r.data),

  getAudioPosts: (id: string, cursor?: string) =>
    http
      .get<Paginated<PostPreview>>(`/audio/${id}/posts`, { params: { cursor, limit: 18 } })
      .then((r) => r.data),
};
