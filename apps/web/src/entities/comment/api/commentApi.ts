import type { Comment, CommentLikeState, CreateCommentInput, Paginated } from "@ig/shared";
import { http } from "@/shared/api";

export const commentApi = {
  list: (postId: string, cursor?: string) =>
    http
      .get<Paginated<Comment>>(`/posts/${postId}/comments`, { params: { cursor, limit: 20 } })
      .then((res) => res.data),
  replies: (commentId: string, cursor?: string) =>
    http
      .get<Paginated<Comment>>(`/comments/${commentId}/replies`, { params: { cursor, limit: 20 } })
      .then((res) => res.data),
  create: (postId: string, body: CreateCommentInput) =>
    http.post<Comment>(`/posts/${postId}/comments`, body).then((res) => res.data),
  remove: (id: string) => http.delete(`/comments/${id}`).then(() => undefined),
  like: (id: string, value: boolean) =>
    (value
      ? http.put<CommentLikeState>(`/comments/${id}/like`)
      : http.delete<CommentLikeState>(`/comments/${id}/like`)
    ).then((res) => res.data),
  pin: (id: string, value: boolean) =>
    (value ? http.put(`/comments/${id}/pin`) : http.delete(`/comments/${id}/pin`)).then(() => undefined),
};
