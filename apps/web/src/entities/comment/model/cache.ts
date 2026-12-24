import type { Comment, Paginated } from "@ig/shared";
import type { InfiniteData, QueryClient } from "@tanstack/react-query";
import { commentKeys } from "../api/queries";

export function prependComment(queryClient: QueryClient, postId: string, comment: Comment) {
  queryClient.setQueryData<InfiniteData<Paginated<Comment>>>(commentKeys.list(postId), (data) =>
    data && data.pages.length > 0
      ? {
          ...data,
          pages: [
            { ...data.pages[0], items: [comment, ...data.pages[0].items] },
            ...data.pages.slice(1),
          ],
        }
      : data
  );
}

export function prependReply(queryClient: QueryClient, parentId: string, reply: Comment) {
  queryClient.setQueryData<InfiniteData<Paginated<Comment>>>(commentKeys.replies(parentId), (data) =>
    data && data.pages.length > 0
      ? {
          ...data,
          pages: [
            { ...data.pages[0], items: [...data.pages[0].items, reply] },
            ...data.pages.slice(1),
          ],
        }
      : data
  );
}

export function patchComment(
  queryClient: QueryClient,
  postId: string,
  commentId: string,
  patch: (prev: Comment) => Partial<Comment>,
  parentId?: string | null
) {
  const applyPatch = (data: InfiniteData<Paginated<Comment>> | undefined) =>
    data
      ? {
          ...data,
          pages: data.pages.map((page) => ({
            ...page,
            items: page.items.map((c) => (c.id === commentId ? { ...c, ...patch(c) } : c)),
          })),
        }
      : data;

  queryClient.setQueryData<InfiniteData<Paginated<Comment>>>(commentKeys.list(postId), applyPatch);
  if (parentId) {
    queryClient.setQueryData<InfiniteData<Paginated<Comment>>>(commentKeys.replies(parentId), applyPatch);
  }
}

export function removeCommentFromCache(
  queryClient: QueryClient,
  postId: string,
  commentId: string,
  parentId?: string | null
) {
  const drop = (data: InfiniteData<Paginated<Comment>> | undefined) =>
    data
      ? {
          ...data,
          pages: data.pages.map((page) => ({
            ...page,
            items: page.items.filter((c) => c.id !== commentId),
          })),
        }
      : data;

  queryClient.setQueryData<InfiniteData<Paginated<Comment>>>(commentKeys.list(postId), drop);
  if (parentId) {
    queryClient.setQueryData<InfiniteData<Paginated<Comment>>>(commentKeys.replies(parentId), drop);
    patchComment(queryClient, postId, parentId, (parent) => ({
      repliesCount: Math.max(0, parent.repliesCount - 1),
    }));
  }
}
