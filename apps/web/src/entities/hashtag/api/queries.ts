"use client";

import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import type { HashtagSummary, Paginated, PostPreview } from "@ig/shared";
import { hashtagApi } from "./hashtagApi";

export const hashtagKeys = {
  all: ["hashtags"] as const,
  detail: (name: string) => [...hashtagKeys.all, "detail", name.toLowerCase()] as const,
  posts: (name: string, sort: "top" | "recent") => [...hashtagKeys.all, "posts", name.toLowerCase(), sort] as const,
};

export function useHashtag(name: string) {
  return useQuery<HashtagSummary>({
    queryKey: hashtagKeys.detail(name),
    queryFn: () => hashtagApi.get(name),
    enabled: Boolean(name),
    staleTime: 5 * 60 * 1000,
  });
}

export function useHashtagPosts(name: string, sort: "top" | "recent" = "top") {
  return useInfiniteQuery<Paginated<PostPreview>>({
    queryKey: hashtagKeys.posts(name, sort),
    queryFn: ({ pageParam }) =>
      hashtagApi.posts(name, {
        sort,
        cursor: pageParam as string | undefined,
        limit: 24,
      }),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
    enabled: Boolean(name),
  });
}
