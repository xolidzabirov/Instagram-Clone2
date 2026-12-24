"use client";

import { useRealtimeNotifications } from "@/entities/notification";

/** Subscribes to realtime notification events while the signed-in shell is mounted */
export function RealtimeListener() {
  useRealtimeNotifications();
  return null;
}
