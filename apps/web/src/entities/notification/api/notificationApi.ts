import type {
  Notification,
  NotificationSettings,
  Paginated,
  UnreadCounts,
  UpdateNotificationSettingsInput,
} from "@ig/shared";
import { http } from "@/shared/api";

export const notificationApi = {
  list: (cursor?: string, limit = 30) =>
    http
      .get<Paginated<Notification>>("/notifications", { params: { cursor, limit } })
      .then((res) => res.data),

  unreadCount: () =>
    http.get<UnreadCounts>("/notifications/unread-count").then((res) => res.data),

  markRead: () => http.post("/notifications/read").then(() => undefined),

  settings: () =>
    http.get<NotificationSettings>("/notifications/settings").then((res) => res.data),

  updateSettings: (body: UpdateNotificationSettingsInput) =>
    http.patch<NotificationSettings>("/notifications/settings", body).then((res) => res.data),
};
