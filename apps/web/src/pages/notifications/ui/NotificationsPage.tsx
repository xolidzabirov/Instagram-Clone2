"use client";

import { useEffect, useMemo, useRef } from "react";
import { NotificationItem, useMarkNotificationsRead, useNotifications } from "@/entities/notification";
import { usePostStore } from "@/entities/post";
import { useClientNow } from "@/shared/lib";
import { Spinner } from "@/shared/ui";

export function NotificationsPage() {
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

  useEffect(() => {
    markRead();
  }, [markRead]);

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

  return (
    <div className="w-full max-w-[600px] py-6 px-4 flex flex-col gap-6">
      <h1 className="text-2xl font-bold tracking-tight text-foreground px-2">
        Уведомления
      </h1>

      <div className="flex-1 overflow-y-auto">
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
                <h2 className="px-2 py-2 text-sm font-semibold text-foreground">Сегодня</h2>
                {todayList.map((item) => (
                  <NotificationItem
                    key={item.id}
                    notification={item}
                    onOpenPost={openPostDetail}
                  />
                ))}
              </div>
            )}

            {weekList.length > 0 && (
              <div className="mb-4">
                <h2 className="px-2 py-2 text-sm font-semibold text-foreground">На этой неделе</h2>
                {weekList.map((item) => (
                  <NotificationItem
                    key={item.id}
                    notification={item}
                    onOpenPost={openPostDetail}
                  />
                ))}
              </div>
            )}

            {earlierList.length > 0 && (
              <div className="mb-4">
                <h2 className="px-2 py-2 text-sm font-semibold text-foreground">Ранее</h2>
                {earlierList.map((item) => (
                  <NotificationItem
                    key={item.id}
                    notification={item}
                    onOpenPost={openPostDetail}
                  />
                ))}
              </div>
            )}

            <div ref={observerRef} className="h-8 flex items-center justify-center">
              {isFetchingNextPage && <Spinner className="size-5 text-muted-foreground" />}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
