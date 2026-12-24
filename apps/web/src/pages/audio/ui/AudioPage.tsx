"use client";

import Image from "next/image";
import { useParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { FiMusic, FiPause, FiPlay } from "react-icons/fi";
import { useTranslations } from "@/shared/i18n";
import { useInfiniteScroll } from "@/shared/lib";
import { Button, EmptyState, ReelsIcon, Skeleton, Spinner } from "@/shared/ui";
import { PostGrid, PostGridSkeleton, usePostStore } from "@/entities/post";
import { useAudio, useAudioPosts } from "@/entities/reel";

export function AudioPage() {
  const params = useParams<{ id: string }>();
  const audioId = typeof params?.id === "string" ? params.id : "";
  const t = useTranslations("reels");

  const [isPlayingPreview, setIsPlayingPreview] = useState(false);
  const audioRef = useRef<HTMLAudioElement>(null);

  const openPostDetail = usePostStore((s) => s.openPostDetail);
  const audioQuery = useAudio(audioId);
  const postsQuery = useAudioPosts(audioId);

  const audio = audioQuery.data;
  const posts = postsQuery.data?.pages.flatMap((page) => page.items) ?? [];

  const sentinelRef = useInfiniteScroll({
    onLoadMore: () => {
      if (postsQuery.hasNextPage && !postsQuery.isFetchingNextPage) {
        void postsQuery.fetchNextPage();
      }
    },
    enabled: Boolean(postsQuery.hasNextPage) && !postsQuery.isFetchingNextPage,
  });

  useEffect(() => {
    const el = audioRef.current;
    return () => {
      el?.pause();
    };
  }, []);

  const togglePreview = () => {
    const el = audioRef.current;
    if (!el) return;
    if (el.paused) {
      void el.play().then(() => setIsPlayingPreview(true)).catch(() => {});
    } else {
      el.pause();
      setIsPlayingPreview(false);
    }
  };

  if (audioQuery.isPending) {
    return (
      <div className="w-full max-w-[935px] px-4 py-8 space-y-8">
        <div className="flex items-center gap-6">
          <Skeleton className="size-24 rounded-xl md:size-32" />
          <div className="space-y-3 flex-1">
            <Skeleton className="h-6 w-48" />
            <Skeleton className="h-4 w-32" />
            <Skeleton className="h-4 w-24" />
          </div>
        </div>
        <PostGridSkeleton />
      </div>
    );
  }

  if (audioQuery.isError || !audio) {
    return (
      <div className="w-full max-w-[935px] px-4 py-16">
        <EmptyState
          icon={<ReelsIcon className="size-8" />}
          title={t("audioNotFound")}
          action={
            <Button variant="secondary" onClick={() => void audioQuery.refetch()}>
              {t("retry")}
            </Button>
          }
        />
      </div>
    );
  }

  return (
    <div className="w-full max-w-[935px] px-4 py-8 flex flex-col gap-8">
      {/* Header */}
      <header className="flex flex-col sm:flex-row sm:items-center gap-6">
        <div className="relative size-24 md:size-32 shrink-0 overflow-hidden rounded-xl border border-separator bg-control flex items-center justify-center">
          {audio.coverUrl ? (
            <Image
              src={audio.coverUrl}
              alt={audio.title}
              fill
              sizes="128px"
              className="object-cover"
            />
          ) : (
            <FiMusic className="size-10 text-muted" />
          )}
        </div>

        <div className="flex flex-col gap-2 min-w-0">
          <h1 className="text-xl md:text-2xl font-bold text-foreground truncate">
            {audio.title}
          </h1>
          <p className="text-sm text-muted truncate">{audio.artist}</p>
          <p className="text-xs font-medium text-muted">
            {t("audioUses", { count: audio.usesCount })}
          </p>

          {audio.audioUrl && (
            <div className="mt-2">
              <audio
                ref={audioRef}
                src={audio.audioUrl}
                onEnded={() => setIsPlayingPreview(false)}
                preload="metadata"
              />
              <Button
                variant="secondary"
                size="sm"
                onClick={togglePreview}
                leftIcon={isPlayingPreview ? <FiPause className="size-4" /> : <FiPlay className="size-4" />}
              >
                {isPlayingPreview ? t("pausePreview") : t("playPreview")}
              </Button>
            </div>
          )}
        </div>
      </header>

      {/* Section header */}
      <div className="border-b border-separator pb-3">
        <span className="text-xs font-semibold uppercase tracking-wider text-foreground">
          {t("audioTop")}
        </span>
      </div>

      {/* Grid */}
      {postsQuery.isPending ? (
        <PostGridSkeleton />
      ) : posts.length === 0 ? (
        <EmptyState
          icon={<ReelsIcon className="size-8" />}
          title={t("audioEmpty")}
        />
      ) : (
        <>
          <PostGrid posts={posts} onPostClick={(id) => openPostDetail(id)} />
          <div ref={sentinelRef} className="flex justify-center py-6">
            {postsQuery.isFetchingNextPage && <Spinner className="size-6 text-muted" />}
          </div>
        </>
      )}
    </div>
  );
}
