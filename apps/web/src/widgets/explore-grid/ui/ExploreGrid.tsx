"use client";

import { useEffect, useRef } from "react";
import Image from "next/image";
import { usePostStore } from "@/entities/post";
import { CarouselIcon, HeartIcon, CommentFilledIcon, ReelTabIcon } from "@/shared/ui/icons";
import { useFormatCount } from "@/shared/i18n";
import { Spinner } from "@/shared/ui";
import { useExplore } from "../api/queries";

export function ExploreGrid() {
  const {
    data,
    isLoading,
    isError,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
  } = useExplore();

  const openPostDetail = usePostStore((s) => s.openPostDetail);
  const formatCount = useFormatCount();
  const observerRef = useRef<HTMLDivElement>(null);

  // Intersection observer for automatic infinite scroll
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

  if (isLoading) {
    return (
      <div className="w-full flex justify-center py-20">
        <Spinner className="size-8 text-muted-foreground" />
      </div>
    );
  }

  if (isError) {
    return (
      <div className="w-full text-center py-20 text-muted-foreground text-sm">
        Не удалось загрузить рекомендации
      </div>
    );
  }

  const allItems = data?.pages.flatMap((page) => page.items) ?? [];

  if (allItems.length === 0) {
    return (
      <div className="w-full text-center py-20 text-muted-foreground text-sm">
        Пока нет публикаций для рекомендаций
      </div>
    );
  }

  return (
    <div className="w-full flex flex-col gap-6">
      <div className="grid grid-cols-3 gap-1 sm:gap-2 auto-rows-[130px] sm:auto-rows-[220px] md:auto-rows-[290px]">
        {allItems.map((item) => {
          const post = item.post;
          const isLarge = item.layout === "LARGE";
          const firstMedia = post.media[0];
          const mediaUrl =
            firstMedia?.urls?.["640"] ??
            firstMedia?.urls?.["1080"] ??
            firstMedia?.urls?.["poster640"] ??
            firstMedia?.urls?.["poster"] ??
            "";
          const isVideo = firstMedia?.type === "VIDEO" || post.type === "REEL";
          const isMultiple = post.media.length > 1;

          return (
            <div
              key={post.id}
              onClick={() => openPostDetail(post.id)}
              className={`relative group bg-zinc-100 dark:bg-zinc-900 overflow-hidden cursor-pointer rounded-xs select-none ${
                isLarge ? "col-span-2 row-span-2" : "col-span-1 row-span-1"
              }`}
            >
              {mediaUrl && (
                <Image
                  src={mediaUrl}
                  alt={post.caption || "Explore post"}
                  fill
                  className="object-cover group-hover:scale-105 transition-transform duration-300"
                  sizes={isLarge ? "(max-width: 768px) 66vw, 50vw" : "(max-width: 768px) 33vw, 25vw"}
                />
              )}

              {/* Badges in top right */}
              <div className="absolute top-2.5 right-2.5 text-white drop-shadow flex items-center gap-1.5 pointer-events-none">
                {isVideo && <ReelTabIcon className="size-4.5" />}
                {isMultiple && !isVideo && <CarouselIcon className="size-4.5" />}
              </div>

              {/* Hover overlay with likes & comments */}
              <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-6">
                <span className="flex items-center gap-1.5 text-white font-semibold text-sm drop-shadow">
                  <HeartIcon filled className="size-5 text-white" />
                  {formatCount(post.likesCount ?? 0)}
                </span>
                <span className="flex items-center gap-1.5 text-white font-semibold text-sm drop-shadow">
                  <CommentFilledIcon className="size-5 text-white" />
                  {formatCount(post.commentsCount)}
                </span>
              </div>
            </div>
          );
        })}
      </div>

      {/* Infinite scroll sentinel */}
      <div ref={observerRef} className="h-10 flex items-center justify-center">
        {isFetchingNextPage && <Spinner className="size-6 text-muted-foreground" />}
      </div>
    </div>
  );
}
