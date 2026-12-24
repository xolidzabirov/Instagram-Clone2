"use client";

import { useEffect, useRef, useState } from "react";
import { useParams } from "next/navigation";
import Image from "next/image";
import { useLocation, useLocationPosts } from "@/entities/location";
import { usePostStore } from "@/entities/post";
import { useFormatCount } from "@/shared/i18n";
import { CarouselIcon, HeartIcon, CommentFilledIcon, ReelTabIcon, LocationIcon } from "@/shared/ui/icons";
import { Spinner } from "@/shared/ui";

export function LocationPage() {
  const params = useParams<{ id: string }>();
  const locationId = decodeURIComponent(params?.id ?? "");

  const [sort, setSort] = useState<"top" | "recent">("top");
  const formatCount = useFormatCount();
  const openPostDetail = usePostStore((s) => s.openPostDetail);

  const { data: location, isLoading: isLoadingLocation } = useLocation(locationId);
  const {
    data: postsData,
    isLoading: isLoadingPosts,
    hasNextPage,
    fetchNextPage,
    isFetchingNextPage,
  } = useLocationPosts(locationId, sort);

  const observerRef = useRef<HTMLDivElement>(null);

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

  const allPosts = postsData?.pages.flatMap((page) => page.items) ?? [];

  return (
    <div className="w-full max-w-[975px] py-6 px-4 flex flex-col gap-8">
      {/* Location Header */}
      <div className="flex items-center gap-8 md:gap-16 pt-2 pb-6 border-b border-separator">
        <div className="size-20 md:size-32 rounded-full border border-separator flex items-center justify-center text-foreground select-none shrink-0 bg-secondary/30">
          <LocationIcon className="size-10 md:size-16" />
        </div>

        <div className="flex flex-col gap-1.5 min-w-0">
          <h1 className="text-xl md:text-2xl font-bold truncate text-foreground">
            {location?.name || "Место"}
          </h1>

          {location?.city && (
            <p className="text-sm text-muted-foreground truncate">
              {location.city}
              {location.country ? `, ${location.country}` : ""}
            </p>
          )}

          {isLoadingLocation ? (
            <div className="h-4 w-28 bg-separator/50 rounded animate-pulse mt-1" />
          ) : (
            <p className="text-sm text-foreground mt-1">
              <span className="font-semibold">{formatCount(location?.postsCount ?? 0)}</span>{" "}
              <span className="text-muted-foreground">публикаций</span>
            </p>
          )}
        </div>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-separator justify-center gap-12 text-xs font-semibold uppercase tracking-wider">
        <button
          type="button"
          onClick={() => setSort("top")}
          className={`pb-3 border-b-2 transition-colors ${
            sort === "top"
              ? "border-foreground text-foreground"
              : "border-transparent text-muted-foreground hover:text-foreground"
          }`}
        >
          Топ публикаций
        </button>
        <button
          type="button"
          onClick={() => setSort("recent")}
          className={`pb-3 border-b-2 transition-colors ${
            sort === "recent"
              ? "border-foreground text-foreground"
              : "border-transparent text-muted-foreground hover:text-foreground"
          }`}
        >
          Недавние
        </button>
      </div>

      {/* Posts Grid */}
      {isLoadingPosts ? (
        <div className="flex justify-center py-20">
          <Spinner className="size-8 text-muted-foreground" />
        </div>
      ) : allPosts.length === 0 ? (
        <div className="text-center py-20 text-sm text-muted-foreground">
          Пока нет публикаций в этом месте
        </div>
      ) : (
        <div className="grid grid-cols-3 gap-1 md:gap-2">
          {allPosts.map((post) => (
            <div
              key={post.id}
              onClick={() => openPostDetail(post.id)}
              className="relative aspect-square group bg-zinc-100 dark:bg-zinc-900 overflow-hidden cursor-pointer rounded-xs select-none"
            >
              {post.thumbnail && (
                <Image
                  src={post.thumbnail}
                  alt="Post preview"
                  fill
                  className="object-cover group-hover:scale-105 transition-transform duration-300"
                  sizes="(max-width: 768px) 33vw, 300px"
                />
              )}

              {/* Badges in top right */}
              <div className="absolute top-2 right-2 text-white drop-shadow pointer-events-none">
                {post.isVideo && <ReelTabIcon className="size-4" />}
                {post.isMultiple && <CarouselIcon className="size-4" />}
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
          ))}
        </div>
      )}

      {/* Sentinel for infinite scroll */}
      <div ref={observerRef} className="h-10 flex items-center justify-center">
        {isFetchingNextPage && <Spinner className="size-6 text-muted-foreground" />}
      </div>
    </div>
  );
}
