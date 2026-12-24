"use client";

import { useEffect, useMemo, useRef } from "react";
import { NotificationItem, useMarkNotificationsRead, useNotifications } from "@/entities/notification";
import { usePostStore } from "@/entities/post";
import { useClientNow } from "@/shared/lib";
import { Spinner } from "@/shared/ui";
import { useNavigationStore } from "../model/useNavigationStore";

export function NotificationsPanel() {
  const isOpen = useNavigationStore((s) => s.activePanel === "notifications");
  const closePanel = useNavigationStore((s) => s.closePanel);
  const openPostDetail = usePostStore((s) => s.openPostDetail);

  const {
    data,
    isLoading,
    hasNextPage,
    fetchNextPage,
    isFetchingNextPage,
  } = useNotifications();

  const { mutate: markRead } = useMarkNotificationsRead();
  const observerRef = useRef<HTMLDivElement>(null);
  const mountedAt = useClientNow();

  // Mark all read when notifications panel is opened
  useEffect(() => {
    if (isOpen) {
      markRead();
    }
  }, [isOpen, markRead]);

  // Infinite scroll
  useEffect(() => {
    const el = observerRef.current;
    if (!el || !hasNextPage || isFetchingNextPage) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          void fetchNextPage();
        }
      },
      { threshold: 0.1 }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [hasNextPage, isFetchingNextPage, fetchNextPage]);

  const allNotifications = useMemo(
    () => data?.pages.flatMap((page) => page.items) ?? [],
    [data]
  );

  const { todayList, weekList, earlierList } = useMemo(() => {
    const oneDay = 24 * 60 * 60 * 1000;
    const sevenDays = 7 * oneDay;

    const today: typeof allNotifications = [];
    const week: typeof allNotifications = [];
    const earlier: typeof allNotifications = [];

    if (mountedAt === null) {
      return { todayList: today, weekList: week, earlierList: earlier };
    }

    for (const item of allNotifications) {
      const time = new Date(item.createdAt).getTime();
      const diff = mountedAt - time;
      if (diff < oneDay) {
        today.push(item);
      } else if (diff < sevenDays) {
        week.push(item);
      } else {
        earlier.push(item);
      }
    }

    return { todayList: today, weekList: week, earlierList: earlier };
  }, [allNotifications, mountedAt]);

  if (!isOpen) return null;

  return (
    <>
      {/* Backdrop */}
      <div className="fixed inset-0 z-20" onClick={closePanel} />

      {/* Drawer */}
      <div className="fixed inset-x-0 top-14 bottom-12 z-30 flex flex-col bg-background md:inset-x-auto md:left-[72px] md:top-0 md:bottom-0 md:w-[397px] md:rounded-r-2xl md:border-r md:border-separator md:shadow-[4px_0_24px_rgba(0,0,0,0.15)] animate-slide-in-left select-none">
        {/* Header */}
        <div className="p-6 border-b border-separator">
          <h2 className="text-2xl font-bold tracking-tight text-foreground">Уведомления</h2>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto py-2">
          {isLoading ? (
            <div className="flex justify-center py-20">
              <Spinner className="size-6 text-muted-foreground" />
            </div>
          ) : allNotifications.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-20 text-muted-foreground text-sm">
              <span>У вас пока нет уведомлений.</span>
            </div>
          ) : (
            <>
              {todayList.length > 0 && (
                <div className="mb-4">
                  <h3 className="px-6 py-2 text-sm font-semibold text-foreground">Сегодня</h3>
                  {todayList.map((item) => (
                    <NotificationItem
                      key={item.id}
                      notification={item}
                      onClick={closePanel}
                      onOpenPost={openPostDetail}
                    />
                  ))}
                </div>
              )}

              {weekList.length > 0 && (
                <div className="mb-4">
                  <h3 className="px-6 py-2 text-sm font-semibold text-foreground">На этой неделе</h3>
                  {weekList.map((item) => (
                    <NotificationItem
                      key={item.id}
                      notification={item}
                      onClick={closePanel}
                      onOpenPost={openPostDetail}
                    />
                  ))}
                </div>
              )}

              {earlierList.length > 0 && (
                <div className="mb-4">
                  <h3 className="px-6 py-2 text-sm font-semibold text-foreground">Ранее</h3>
                  {earlierList.map((item) => (
                    <NotificationItem
                      key={item.id}
                      notification={item}
                      onClick={closePanel}
                      onOpenPost={openPostDetail}
                    />
                  ))}
                </div>
              )}

              {/* Sentinel */}
              <div ref={observerRef} className="h-8 flex items-center justify-center">
                {isFetchingNextPage && <Spinner className="size-5 text-muted-foreground" />}
              </div>
            </>
          )}
        </div>
      </div>
    </>
  );
}
