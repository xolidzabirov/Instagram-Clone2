"use client";

import { useInfiniteQuery } from "@tanstack/react-query";
import { exploreApi, type ExploreResponse } from "./exploreApi";

export const exploreKeys = {
  all: ["explore"] as const,
};

export function useExplore() {
  return useInfiniteQuery<ExploreResponse>({
    queryKey: exploreKeys.all,
    queryFn: ({ pageParam }) => exploreApi.get(pageParam as string | undefined),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
    staleTime: 60 * 1000,
  });
}
