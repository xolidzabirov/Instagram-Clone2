import type {
  AddConversationMembersInput,
  ConversationDetail,
  ConversationPreview,
  CreateConversationInput,
  EditMessageInput,
  GetConversationsQueryInput,
  GetMessagesQueryInput,
  MessageItem,
  Paginated,
  SendMessageInput,
  UpdateConversationInput,
} from "@ig/shared";
import { http } from "@/shared/api";

export const directApi = {
  list: (query?: GetConversationsQueryInput) =>
    http.get<Paginated<ConversationPreview>>("/conversations", { params: query }).then((res) => res.data),

  get: (id: string) =>
    http.get<ConversationDetail>(`/conversations/${id}`).then((res) => res.data),

  create: (body: CreateConversationInput) =>
    http.post<ConversationPreview>("/conversations", body).then((res) => res.data),

  update: (id: string, body: UpdateConversationInput) =>
    http.patch<ConversationPreview>(`/conversations/${id}`, body).then((res) => res.data),

  addMembers: (id: string, body: AddConversationMembersInput) =>
    http.post<ConversationDetail>(`/conversations/${id}/members`, body).then((res) => res.data),

  leave: (id: string) =>
    http.delete(`/conversations/${id}/members/me`).then(() => undefined),

  accept: (id: string) =>
    http.post<ConversationPreview>(`/conversations/${id}/accept`).then((res) => res.data),

  messages: (id: string, query?: GetMessagesQueryInput) =>
    http.get<Paginated<MessageItem>>(`/conversations/${id}/messages`, { params: query }).then((res) => res.data),

  send: (id: string, body: SendMessageInput) =>
    http.post<MessageItem>(`/conversations/${id}/messages`, body).then((res) => res.data),

  edit: (id: string, body: EditMessageInput) =>
    http.patch<MessageItem>(`/messages/${id}`, body).then((res) => res.data),

  delete: (id: string) =>
    http.delete<MessageItem>(`/messages/${id}`).then((res) => res.data),

  react: (id: string, emoji: string) =>
    http.put<MessageItem>(`/messages/${id}/reaction`, { emoji }).then((res) => res.data),

  removeReaction: (id: string) =>
    http.delete<MessageItem>(`/messages/${id}/reaction`).then((res) => res.data),

  markRead: (id: string, messageId: string) =>
    http.post(`/conversations/${id}/read`, { messageId }).then(() => undefined),

  translate: (id: string, targetLang: "ru" | "en") =>
    http
      .post<{ messageId: string; originalText: string; translatedText: string; targetLang: "ru" | "en" }>(
        `/messages/${id}/translate`,
        { targetLang }
      )
      .then((res) => res.data),
};
