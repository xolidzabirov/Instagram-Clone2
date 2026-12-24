"use client";

import type { Comment } from "@ig/shared";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { commentApi, patchComment } from "@/entities/comment";
import { toast } from "@/shared/ui";
import { useTranslations } from "@/shared/i18n";

export function usePinComment(comment: Comment) {
  const queryClient = useQueryClient();
  const t = useTranslations("comments");
  const common = useTranslations("common");

  const mutation = useMutation({
    mutationFn: () => commentApi.pin(comment.id, !comment.isPinned),
    onMutate: () => {
      patchComment(queryClient, comment.postId, comment.id, (prev) => ({
        isPinned: !prev.isPinned,
      }));
    },
    onSuccess: () => {
      toast(comment.isPinned ? t("unpin") : t("pin"));
    },
    onError: () => {
      // Rollback
      patchComment(queryClient, comment.postId, comment.id, () => ({
        isPinned: comment.isPinned,
      }));
      toast.error(common("errorTitle"));
    },
  });

  return mutation;
}
