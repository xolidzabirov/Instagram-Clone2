"use client";

import type { Comment } from "@ig/shared";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { commentApi, removeCommentFromCache } from "@/entities/comment";
import { patchPost } from "@/entities/post";
import { toast } from "@/shared/ui";
import { useTranslations } from "@/shared/i18n";

export function useDeleteComment(comment: Comment) {
  const queryClient = useQueryClient();
  const t = useTranslations("post");

  const mutation = useMutation({
    mutationFn: () => commentApi.remove(comment.id),
    onSuccess: () => {
      removeCommentFromCache(queryClient, comment.postId, comment.id, comment.parentId);
      if (!comment.isHidden) {
        patchPost(queryClient, comment.postId, (post) => ({
          commentsCount: Math.max(0, post.commentsCount - (1 + comment.repliesCount)),
        }));
      }
      toast(t("deleted"));
    },
    onError: () => {
      toast.error(t("error"));
    },
  });

  return mutation;
}
