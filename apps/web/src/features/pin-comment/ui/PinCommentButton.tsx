"use client";

import type { Comment } from "@ig/shared";
import { useTranslations } from "@/shared/i18n";
import { usePinComment } from "../model/usePinComment";

interface PinCommentButtonProps {
  comment: Comment;
}

export function PinCommentButton({ comment }: PinCommentButtonProps) {
  const t = useTranslations("comments");
  const pinMutation = usePinComment(comment);

  if (!comment.canPin) return null;

  return (
    <button
      type="button"
      onClick={() => pinMutation.mutate()}
      disabled={pinMutation.isPending}
      className="font-semibold text-muted hover:text-foreground transition-colors disabled:opacity-50"
    >
      {comment.isPinned ? t("unpin") : t("pin")}
    </button>
  );
}
