"use client";

import { useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import type { UnreadCounts } from "@ig/shared";
import { connectSocket, disconnectSocket, getAccessToken } from "@/shared/api";
import { notificationKeys } from "../api/queries";

export function useRealtimeNotifications() {
  const queryClient = useQueryClient();

  useEffect(() => {
    const token = getAccessToken();
    if (!token) {
      disconnectSocket();
      return;
    }

    const socket = connectSocket();

    const handleNewNotification = () => {
      // Invalidate list so new notification appears at the top
      void queryClient.invalidateQueries({ queryKey: notificationKeys.list() });

      // Update unread count
      queryClient.setQueryData<UnreadCounts>(notificationKeys.unreadCount(), (prev) => {
        if (!prev) return { notifications: 1, messages: 0 };
        return { ...prev, notifications: prev.notifications + 1 };
      });
    };

    const handleUnreadUpdate = (unread: UnreadCounts) => {
      queryClient.setQueryData(notificationKeys.unreadCount(), unread);
    };

    socket.on("notification:new", handleNewNotification);
    socket.on("notification:unread", handleUnreadUpdate);

    return () => {
      socket.off("notification:new", handleNewNotification);
      socket.off("notification:unread", handleUnreadUpdate);
    };
  }, [queryClient]);
}
