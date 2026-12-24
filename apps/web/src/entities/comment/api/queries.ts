"use client";

import { useInfiniteQuery } from "@tanstack/react-query";
import { commentApi } from "./commentApi";

export const commentKeys = {
  all: ["comments"] as const,
  list: (postId: string) => ["comments", "post", postId] as const,
  replies: (commentId: string) => ["comments", "replies", commentId] as const,
};

export function useComments(postId: string, enabled = true) {
  return useInfiniteQuery({
    queryKey: commentKeys.list(postId),
    queryFn: ({ pageParam }) => commentApi.list(postId, pageParam),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (page) => page.nextCursor ?? undefined,
    enabled: Boolean(postId) && enabled,
  });
}

export function useReplies(commentId: string, enabled = false) {
  return useInfiniteQuery({
    queryKey: commentKeys.replies(commentId),
    queryFn: ({ pageParam }) => commentApi.replies(commentId, pageParam),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (page) => page.nextCursor ?? undefined,
    enabled: Boolean(commentId) && enabled,
  });
}
