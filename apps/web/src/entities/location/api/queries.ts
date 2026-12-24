"use client";

import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import type { LocationDetail, LocationSummary, Paginated, PostPreview } from "@ig/shared";
import { locationApi } from "./locationApi";

export const locationKeys = {
  all: ["locations"] as const,
  detail: (id: string) => [...locationKeys.all, "detail", id] as const,
  posts: (id: string, sort: "top" | "recent") => [...locationKeys.all, "posts", id, sort] as const,
  search: (q: string) => [...locationKeys.all, "search", q] as const,
};

export function useLocation(id: string) {
  return useQuery<LocationDetail>({
    queryKey: locationKeys.detail(id),
    queryFn: () => locationApi.get(id),
    enabled: Boolean(id),
    staleTime: 5 * 60 * 1000,
  });
}

export function useLocationPosts(id: string, sort: "top" | "recent" = "top") {
  return useInfiniteQuery<Paginated<PostPreview>>({
    queryKey: locationKeys.posts(id, sort),
    queryFn: ({ pageParam }) =>
      locationApi.posts(id, {
        sort,
        cursor: pageParam as string | undefined,
        limit: 24,
      }),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
    enabled: Boolean(id),
  });
}

export function useLocationSearch(q: string) {
  return useQuery<LocationSummary[]>({
    queryKey: locationKeys.search(q),
    queryFn: () => locationApi.search({ q }),
    enabled: Boolean(q.trim()),
    staleTime: 60 * 1000,
  });
}
