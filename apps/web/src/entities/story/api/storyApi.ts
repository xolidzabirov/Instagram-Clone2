import type {
  CreateHighlightInput,
  CreateStoryInput,
  Highlight,
  HighlightDetail,
  Paginated,
  Story,
  StoryReactionInput,
  StoryReplyInput,
  StoryTrayItem,
  StoryViewer,
  UpdateHighlightInput,
} from "@ig/shared";
import { http } from "@/shared/api";

export const storyApi = {
  /** Signed-in user's active story tray */
  tray: () => http.get<StoryTrayItem[]>("/stories/tray").then((res) => res.data),

  /** Active stories for a specific user */
  userStories: (userId: string) => http.get<Story[]>(`/stories/users/${userId}`).then((res) => res.data),

  /** Create a new story */
  create: (body: CreateStoryInput) => http.post<Story>("/stories", body).then((res) => res.data),

  /** Delete own story */
  remove: (storyId: string) => http.delete(`/stories/${storyId}`).then(() => undefined),

  /** Mark story as viewed */
  view: (storyId: string) => http.post(`/stories/${storyId}/view`).then(() => undefined),

  /** React with emoji to a story */
  react: (storyId: string, body: StoryReactionInput) =>
    http.put(`/stories/${storyId}/reaction`, body).then(() => undefined),

  /** Reply with text to a story (sent via Direct message) */
  reply: (storyId: string, body: StoryReplyInput) =>
    http.post(`/stories/${storyId}/reply`, body).then(() => undefined),

  /** List of users who viewed this story (author only) */
  viewers: (storyId: string) => http.get<StoryViewer[]>(`/stories/${storyId}/viewers`).then((res) => res.data),

  /** Archive of past and active stories for current user */
  archive: (cursor?: string) =>
    http.get<Paginated<Story>>("/stories/archive", { params: { cursor, limit: 24 } }).then((res) => res.data),

  /** List of highlights for a user */
  highlights: (userId: string) => http.get<Highlight[]>(`/users/${userId}/highlights`).then((res) => res.data),

  /** Detail of a highlight with its stories */
  highlightDetail: (id: string) => http.get<HighlightDetail>(`/highlights/${id}`).then((res) => res.data),

  /** Create a new highlight from stories */
  createHighlight: (body: CreateHighlightInput) => http.post<Highlight>("/highlights", body).then((res) => res.data),

  /** Update an existing highlight */
  updateHighlight: (id: string, body: UpdateHighlightInput) =>
    http.patch<Highlight>(`/highlights/${id}`, body).then((res) => res.data),

  /** Delete a highlight */
  removeHighlight: (id: string) => http.delete(`/highlights/${id}`).then(() => undefined),
};
