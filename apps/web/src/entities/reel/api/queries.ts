"use client";

import { useInfiniteQuery, useMutation, useQuery } from "@tanstack/react-query";
import { ApiError } from "@/shared/api";
import { reelApi, type ReelsFeedType } from "./reelApi";

export const reelKeys = {
  all: ["reels"] as const,
  /** Shares the ["feed"] prefix so optimistic post mutations (likes/saves/comments) update Reels too */
  feeds: () => ["feed", "reels"] as const,
  feed: (type: ReelsFeedType) => ["feed", "reels", type] as const,
  audio: (id: string) => ["audio", id] as const,
  audioSearch: (q: string) => ["audio", "search", q] as const,
  audioPosts: (id: string) => ["audio", id, "posts"] as const,
};

const retryUnlessClientError = (count: number, error: unknown) =>
  !(error instanceof ApiError && error.status < 500) && count < 2;

export function useReelsFeed(type: ReelsFeedType) {
  return useInfiniteQuery({
    queryKey: reelKeys.feed(type),
    queryFn: ({ pageParam }) => reelApi.getFeed(type, pageParam),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (page) => page.nextCursor ?? undefined,
    staleTime: 5 * 60 * 1000,
  });
}

export function useRecordReelView() {
  return useMutation({
    mutationFn: (id: string) => reelApi.recordView(id),
  });
}

export function useAudio(id: string) {
  return useQuery({
    queryKey: reelKeys.audio(id),
    queryFn: () => reelApi.getAudio(id),
    retry: retryUnlessClientError,
    enabled: Boolean(id),
  });
}

export function useAudioPosts(id: string) {
  return useInfiniteQuery({
    queryKey: reelKeys.audioPosts(id),
    queryFn: ({ pageParam }) => reelApi.getAudioPosts(id, pageParam),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (page) => page.nextCursor ?? undefined,
    enabled: Boolean(id),
  });
}

export function useSearchAudio(q: string) {
  return useQuery({
    queryKey: reelKeys.audioSearch(q),
    queryFn: () => reelApi.searchAudio(q),
    enabled: q.trim().length > 0,
  });
}
