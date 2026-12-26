"use client";

import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type {
  Highlight,
  HighlightDetail,
  Paginated,
  Story,
  StoryTrayItem,
  StoryViewer,
} from "@ig/shared";
import { storyApi } from "./storyApi";

export const storyKeys = {
  all: ["stories"] as const,
  tray: () => [...storyKeys.all, "tray"] as const,
  user: (userId: string) => [...storyKeys.all, "user", userId] as const,
  viewers: (storyId: string) => [...storyKeys.all, "viewers", storyId] as const,
  archive: () => [...storyKeys.all, "archive"] as const,
  highlights: {
    all: ["highlights"] as const,
    user: (userId: string) => [...storyKeys.highlights.all, "user", userId] as const,
    detail: (id: string) => [...storyKeys.highlights.all, "detail", id] as const,
  },
};

/** Active story tray for home feed */
export function useStoryTray() {
  return useQuery<StoryTrayItem[]>({
    queryKey: storyKeys.tray(),
    queryFn: storyApi.tray,
    staleTime: 60 * 1000,
  });
}

/** Archived and active stories of the signed-in user */
export function useStoryArchive(enabled = true) {
  return useInfiniteQuery<Paginated<Story>>({
    queryKey: storyKeys.archive(),
    queryFn: ({ pageParam }) => storyApi.archive(pageParam as string | undefined),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (page) => page.nextCursor ?? undefined,
    enabled,
  });
}

/** Active stories for a specific user */
export function useUserStories(userId: string | null, enabled = true) {
  return useQuery<Story[]>({
    queryKey: storyKeys.user(userId ?? ""),
    queryFn: () => (userId ? storyApi.userStories(userId) : Promise.resolve([])),
    enabled: Boolean(userId) && enabled,
    staleTime: 30 * 1000,
  });
}

/** Viewers of a story (author only) */
export function useStoryViewers(storyId: string | null, enabled = true) {
  return useQuery<StoryViewer[]>({
    queryKey: storyKeys.viewers(storyId ?? ""),
    queryFn: () => (storyId ? storyApi.viewers(storyId) : Promise.resolve([])),
    enabled: Boolean(storyId) && enabled,
  });
}

/** Highlights of a profile */
export function useUserHighlights(userId: string | null, enabled = true) {
  return useQuery<Highlight[]>({
    queryKey: storyKeys.highlights.user(userId ?? ""),
    queryFn: () => (userId ? storyApi.highlights(userId) : Promise.resolve([])),
    enabled: Boolean(userId) && enabled,
    staleTime: 2 * 60 * 1000,
  });
}

/** Highlight detail with stories */
export function useHighlightDetail(id: string | null, enabled = true) {
  return useQuery<HighlightDetail>({
    queryKey: storyKeys.highlights.detail(id ?? ""),
    queryFn: () => (id ? storyApi.highlightDetail(id) : Promise.reject(new Error("No id"))),
    enabled: Boolean(id) && enabled,
    staleTime: 2 * 60 * 1000,
  });
}

/** Mutation to delete own story */
export function useDeleteStory() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (storyId: string) => storyApi.remove(storyId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: storyKeys.all });
    },
  });
}

/** Mark story as viewed and optimistically update tray cache */
export function useRecordStoryView() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (storyId: string) => storyApi.view(storyId),
    onSuccess: () => {
      // Invalidate tray so unseen count / ring state refreshes
      void queryClient.invalidateQueries({ queryKey: storyKeys.tray() });
    },
  });
}
