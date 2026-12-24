"use client";

import type { Post } from "@ig/shared";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTranslations } from "@/shared/i18n";
import { cn, useInfiniteScroll } from "@/shared/lib";
import { Button, EmptyState, ReelsIcon, Skeleton, Spinner } from "@/shared/ui";
import { usePost } from "@/entities/post";
import { useReelsFeed, type ReelsFeedType } from "@/entities/reel";
import { ReelCard } from "./ReelCard";

interface ReelsFeedProps {
  initialReelId?: string;
  onOpenComments: (reel: Post) => void;
}

export function ReelsFeed({ initialReelId, onOpenComments }: ReelsFeedProps) {
  const t = useTranslations("reels");
  const [feedType, setFeedType] = useState<ReelsFeedType>("for_you");
  const [activeId, setActiveId] = useState<string | null>(initialReelId ?? null);

  const nodeMapRef = useRef<Map<string, HTMLDivElement>>(new Map());

  const initialPostQuery = usePost(initialReelId ?? "");
  const feedQuery = useReelsFeed(feedType);

  const items = useMemo(() => {
    const pages = feedQuery.data?.pages.flatMap((page) => page.items) ?? [];
    const pinned = initialReelId && initialPostQuery.data ? initialPostQuery.data : null;
    if (!pinned) return pages;
    return [pinned, ...pages.filter((p) => p.id !== pinned.id)];
  }, [feedQuery.data, initialReelId, initialPostQuery.data]);

  const effectiveActiveId = activeId && items.some((r) => r.id === activeId)
    ? activeId
    : (items[0]?.id ?? null);

  const registerNode = useCallback((id: string, node: HTMLDivElement | null) => {
    if (node) {
      nodeMapRef.current.set(id, node);
    } else {
      nodeMapRef.current.delete(id);
    }
  }, []);

  const handleBecomeActive = useCallback((id: string) => {
    setActiveId(id);
  }, []);

  // Up / Down keyboard arrow navigation between Reels
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
      const target = event.target as HTMLElement | null;
      if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable)) {
        return;
      }
      if (items.length === 0) return;

      const currentIdx = Math.max(0, items.findIndex((r) => r.id === effectiveActiveId));
      const nextIdx =
        event.key === "ArrowDown"
          ? Math.min(items.length - 1, currentIdx + 1)
          : Math.max(0, currentIdx - 1);

      const nextReel = items[nextIdx];
      if (!nextReel || nextReel.id === effectiveActiveId) return;

      event.preventDefault();
      nodeMapRef.current.get(nextReel.id)?.scrollIntoView({ behavior: "smooth", block: "start" });
      setActiveId(nextReel.id);
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [items, effectiveActiveId]);

  const sentinelRef = useInfiniteScroll({
    onLoadMore: () => {
      if (feedQuery.hasNextPage && !feedQuery.isFetchingNextPage) {
        void feedQuery.fetchNextPage();
      }
    },
    enabled: Boolean(feedQuery.hasNextPage) && !feedQuery.isFetchingNextPage,
  });

  return (
    <div className="relative flex w-full flex-col items-center">
      {/* Top Feed Mode Switcher */}
      <div className="sticky top-0 z-30 flex items-center gap-1 rounded-full border border-separator bg-elevated/90 p-1 backdrop-blur-md mt-3 shadow-xs">
        <button
          type="button"
          onClick={() => {
            setFeedType("for_you");
            setActiveId(null);
          }}
          className={cn(
            "rounded-full px-4 py-1.5 text-xs font-semibold transition-colors",
            feedType === "for_you"
              ? "bg-foreground text-background"
              : "text-muted hover:text-foreground"
          )}
        >
          {t("forYou")}
        </button>
        <button
          type="button"
          onClick={() => {
            setFeedType("friends");
            setActiveId(null);
          }}
          className={cn(
            "rounded-full px-4 py-1.5 text-xs font-semibold transition-colors",
            feedType === "friends"
              ? "bg-foreground text-background"
              : "text-muted hover:text-foreground"
          )}
        >
          {t("friends")}
        </button>
      </div>

      {/* Scroll Container */}
      <div className="w-full max-w-[520px] h-[calc(100dvh-9.5rem)] md:h-[calc(100dvh-4.25rem)] overflow-y-auto snap-y snap-mandatory px-2 scrollbar-none">
        {feedQuery.isPending ? (
          <div className="flex h-full items-center justify-center py-6">
            <Skeleton className="h-[min(80dvh,720px)] w-full max-w-[400px] rounded-2xl" />
          </div>
        ) : feedQuery.isError ? (
          <div className="flex h-full flex-col items-center justify-center gap-3 text-center">
            <p className="text-sm text-muted">{t("loadError")}</p>
            <Button variant="secondary" onClick={() => void feedQuery.refetch()}>
              {t("retry")}
            </Button>
          </div>
        ) : items.length === 0 ? (
          <div className="flex h-full items-center justify-center">
            <EmptyState
              icon={<ReelsIcon className="size-8" />}
              title={t("emptyTitle")}
              description={feedType === "friends" ? t("emptyFriendsText") : t("emptyForYouText")}
            />
          </div>
        ) : (
          <>
            {items.map((reel) => (
              <ReelCard
                key={reel.id}
                reel={reel}
                isActive={reel.id === effectiveActiveId}
                onBecomeActive={handleBecomeActive}
                onOpenComments={onOpenComments}
                registerNode={registerNode}
              />
            ))}

            <div ref={sentinelRef} className="flex justify-center py-6">
              {feedQuery.isFetchingNextPage && <Spinner className="size-6 text-muted" />}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
