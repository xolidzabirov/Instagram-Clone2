import type {
  ChangePasswordInput,
  CreateReportInput,
  CurrentUser,
  Paginated,
  PrivacySettings,
  ReportItem,
  ReportResolveAction,
  ReportStatus,
  SessionInfo,
  Topic,
  UpdatePrivacySettingsInput,
  UserPreview,
  UserTopic,
} from "@ig/shared";
import { http } from "@/shared/api";

export const settingsApi = {
  getPrivacy: () => http.get<PrivacySettings>("/settings/privacy").then((r) => r.data),
  updatePrivacy: (body: UpdatePrivacySettingsInput) =>
    http.patch<PrivacySettings>("/settings/privacy", body).then((r) => r.data),

  getCloseFriends: (cursor?: string) =>
    http.get<Paginated<UserPreview>>("/close-friends", { params: { cursor, limit: 30 } }).then((r) => r.data),
  addCloseFriend: (userId: string) => http.put(`/close-friends/${userId}`).then(() => undefined),
  removeCloseFriend: (userId: string) => http.delete(`/close-friends/${userId}`).then(() => undefined),

  getBlocked: (cursor?: string) =>
    http.get<Paginated<UserPreview>>("/blocked", { params: { cursor, limit: 30 } }).then((r) => r.data),
  unblock: (userId: string) => http.delete(`/users/${userId}/block`).then(() => undefined),

  getRestricted: (cursor?: string) =>
    http.get<Paginated<UserPreview>>("/restricted", { params: { cursor, limit: 30 } }).then((r) => r.data),
  unrestrict: (userId: string) => http.delete(`/users/${userId}/restrict`).then(() => undefined),

  getMuted: (cursor?: string) =>
    http.get<Paginated<UserPreview>>("/muted", { params: { cursor, limit: 30 } }).then((r) => r.data),
  unmute: (userId: string) =>
    http.patch(`/users/${userId}/relationship`, { mutedPosts: false, mutedStories: false }).then(() => undefined),

  getAllTopics: () => http.get<Topic[]>("/topics").then((r) => r.data),
  getMyTopics: () => http.get<UserTopic[]>("/topics/me").then((r) => r.data),
  setTopicWeight: (topicId: string, weight: number) =>
    http.put<UserTopic>(`/topics/me/${topicId}`, { weight }).then((r) => r.data),
  resetTopic: (topicId: string) => http.delete(`/topics/me/${topicId}`).then(() => undefined),
  notInterested: (postId: string) => http.post(`/posts/${postId}/not-interested`).then(() => undefined),

  getSessions: () => http.get<SessionInfo[]>("/sessions").then((r) => r.data),
  revokeSession: (id: string) => http.delete(`/sessions/${id}`).then(() => undefined),
  changePassword: (body: ChangePasswordInput) => http.post("/auth/password/change", body).then(() => undefined),
  setup2fa: () =>
    http.post<{ secret: string; otpauthUrl: string }>("/auth/2fa/setup").then((r) => r.data),
  enable2fa: (code: string) => http.post<CurrentUser>("/auth/2fa/enable", { code }).then((r) => r.data),
  disable2fa: (code: string) => http.post<CurrentUser>("/auth/2fa/disable", { code }).then((r) => r.data),
  deactivateAccount: (password: string) =>
    http.post("/users/me/deactivate", { password }).then(() => undefined),
  deleteAccount: (password: string) =>
    http.delete("/users/me", { data: { password } }).then(() => undefined),

  createReport: (body: CreateReportInput) =>
    http.post<ReportItem>("/reports", body).then((r) => r.data),
  getAdminReports: (status: ReportStatus, cursor?: string) =>
    http.get<Paginated<ReportItem>>("/admin/reports", { params: { status, cursor, limit: 20 } }).then((r) => r.data),
  resolveReport: (id: string, action: ReportResolveAction) =>
    http.post<ReportItem>(`/admin/reports/${id}/resolve`, { action }).then((r) => r.data),
};
