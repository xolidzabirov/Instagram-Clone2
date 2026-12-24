"use client";

import type { Comment } from "@ig/shared";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { commentApi, patchComment } from "@/entities/comment";
import { toast } from "@/shared/ui";
import { useTranslations } from "@/shared/i18n";

export function useLikeComment(comment: Comment) {
  const queryClient = useQueryClient();
  const t = useTranslations("common");

  const mutation = useMutation({
    mutationFn: (nextLiked: boolean) => commentApi.like(comment.id, nextLiked),
    onMutate: async (nextLiked) => {
      patchComment(
        queryClient,
        comment.postId,
        comment.id,
        (prev) => ({
          isLiked: nextLiked,
          likesCount: nextLiked ? prev.likesCount + 1 : Math.max(0, prev.likesCount - 1),
        }),
        comment.parentId
      );
    },
    onError: () => {
      // Rollback
      patchComment(
        queryClient,
        comment.postId,
        comment.id,
        () => ({
          isLiked: comment.isLiked,
          likesCount: comment.likesCount,
        }),
        comment.parentId
      );
      toast.error(t("errorTitle"));
    },
  });

  const toggle = () => {
    mutation.mutate(!comment.isLiked);
  };

  return { toggle, isPending: mutation.isPending };
}
