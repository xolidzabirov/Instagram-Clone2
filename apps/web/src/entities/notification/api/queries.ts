"use client";

import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type {
  Notification,
  NotificationSettings,
  Paginated,
  UnreadCounts,
  UpdateNotificationSettingsInput,
} from "@ig/shared";
import { notificationApi } from "./notificationApi";

export const notificationKeys = {
  all: ["notifications"] as const,
  list: () => [...notificationKeys.all, "list"] as const,
  unreadCount: () => [...notificationKeys.all, "unreadCount"] as const,
  settings: () => [...notificationKeys.all, "settings"] as const,
};

export function useNotifications() {
  return useInfiniteQuery<Paginated<Notification>>({
    queryKey: notificationKeys.list(),
    queryFn: ({ pageParam }) =>
      notificationApi.list(pageParam as string | undefined),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
    staleTime: 30 * 1000,
  });
}

export function useUnreadCount(enabled = true) {
  return useQuery<UnreadCounts>({
    queryKey: notificationKeys.unreadCount(),
    queryFn: notificationApi.unreadCount,
    enabled,
    staleTime: 30 * 1000,
    refetchInterval: 60 * 1000,
  });
}

export function useMarkNotificationsRead() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: notificationApi.markRead,
    onSuccess: () => {
      queryClient.setQueryData<UnreadCounts>(notificationKeys.unreadCount(), (prev) =>
        prev ? { ...prev, notifications: 0 } : { notifications: 0, messages: 0 }
      );
      void queryClient.invalidateQueries({ queryKey: notificationKeys.list() });
    },
  });
}

export function useNotificationSettings() {
  return useQuery<NotificationSettings>({
    queryKey: notificationKeys.settings(),
    queryFn: notificationApi.settings,
  });
}

export function useUpdateNotificationSettings() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: UpdateNotificationSettingsInput) => notificationApi.updateSettings(body),
    onSuccess: (data) => {
      queryClient.setQueryData(notificationKeys.settings(), data);
    },
  });
}
