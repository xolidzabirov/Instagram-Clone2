"use client";

import type { Comment } from "@ig/shared";
import { HeartIcon } from "@/shared/ui";
import { useTranslations } from "@/shared/i18n";
import { useLikeComment } from "../model/useLikeComment";

interface CommentLikeButtonProps {
  comment: Comment;
}

export function CommentLikeButton({ comment }: CommentLikeButtonProps) {
  const t = useTranslations("post");
  const { toggle, isPending } = useLikeComment(comment);

  return (
    <button
      type="button"
      onClick={toggle}
      disabled={isPending}
      aria-label={comment.isLiked ? t("unlike") : t("like")}
      className="p-1 text-muted hover:opacity-70 transition-opacity shrink-0"
    >
      <HeartIcon
        filled={comment.isLiked}
        className={`size-3.5 ${comment.isLiked ? "text-danger" : ""}`}
      />
    </button>
  );
}
