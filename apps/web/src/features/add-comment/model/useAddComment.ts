"use client";

import type { Comment } from "@ig/shared";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { commentApi, prependComment, prependReply, patchComment } from "@/entities/comment";
import { patchPost, patchPreview } from "@/entities/post";
import { toast } from "@/shared/ui";
import { useTranslations } from "@/shared/i18n";

export function useAddComment(postId: string) {
  const queryClient = useQueryClient();
  const t = useTranslations("common");

  const mutation = useMutation({
    mutationFn: (vars: { text: string; parentId?: string | null }) =>
      commentApi.create(postId, {
        text: vars.text.trim(),
        parentId: vars.parentId ?? undefined,
      }),
    onSuccess: (comment: Comment, vars) => {
      if (vars.parentId) {
        prependReply(queryClient, vars.parentId, comment);
        patchComment(queryClient, postId, vars.parentId, (prev) => ({
          repliesCount: prev.repliesCount + 1,
        }));
      } else {
        prependComment(queryClient, postId, comment);
      }

      if (!comment.isHidden) {
        patchPost(queryClient, postId, (post) => ({
          commentsCount: post.commentsCount + 1,
        }));
        patchPreview(queryClient, postId, {
          commentsCount: undefined,
        });
      }
    },
    onError: () => {
      toast.error(t("errorTitle"));
    },
  });

  return mutation;
}
