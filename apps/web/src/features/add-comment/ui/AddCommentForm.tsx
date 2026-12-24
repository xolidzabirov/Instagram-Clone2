"use client";

import { useEffect, useRef, useState } from "react";
import type { Comment } from "@ig/shared";
import { useTranslations } from "@/shared/i18n";
import { CloseIcon, Spinner } from "@/shared/ui";
import { cn } from "@/shared/lib";
import { useAddComment } from "../model/useAddComment";

const QUICK_EMOJIS = ["❤️", "🙌", "🔥", "👏", "😢", "😍", "😮", "😂"];

interface AddCommentFormProps {
  postId: string;
  replyTo?: Comment | null;
  onCancelReply?: () => void;
  onSuccess?: () => void;
  autoFocus?: boolean;
  className?: string;
}

export function AddCommentForm({
  postId,
  replyTo,
  onCancelReply,
  onSuccess,
  autoFocus = false,
  className,
}: AddCommentFormProps) {
  const t = useTranslations("comments");
  const [text, setText] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const addMutation = useAddComment(postId);

  useEffect(() => {
    if (replyTo && inputRef.current) {
      inputRef.current.focus();
    }
  }, [replyTo]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = text.trim();
    if (!trimmed || addMutation.isPending) return;

    addMutation.mutate(
      { text: trimmed, parentId: replyTo?.id ?? null },
      {
        onSuccess: () => {
          setText("");
          onCancelReply?.();
          onSuccess?.();
        },
      }
    );
  };

  const handleAddEmoji = (emoji: string) => {
    setText((prev) => prev + emoji);
    inputRef.current?.focus();
  };

  return (
    <div className={cn("border-t border-separator bg-background", className)}>
      {/* Reply-to header */}
      {replyTo && (
        <div className="flex items-center justify-between bg-control/50 px-4 py-1.5 text-xs text-muted">
          <span>{t("replyingTo", { username: replyTo.author.username })}</span>
          <button
            type="button"
            onClick={onCancelReply}
            className="p-1 hover:text-foreground transition-colors"
            aria-label={t("cancelReply")}
          >
            <CloseIcon className="size-3.5" />
          </button>
        </div>
      )}

      {/* Quick emojis */}
      <div className="flex items-center gap-3 px-4 pt-2.5 text-lg overflow-x-auto no-scrollbar">
        {QUICK_EMOJIS.map((emoji) => (
          <button
            key={emoji}
            type="button"
            onClick={() => handleAddEmoji(emoji)}
            className="hover:scale-125 transition-transform shrink-0"
          >
            {emoji}
          </button>
        ))}
      </div>

      {/* Form */}
      <form onSubmit={handleSubmit} className="flex items-center gap-3 px-4 py-2.5">
        <input
          ref={inputRef}
          type="text"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={replyTo ? t("replyPlaceholder", { username: replyTo.author.username }) : t("addPlaceholder")}
          autoFocus={autoFocus}
          disabled={addMutation.isPending}
          className="w-full text-sm bg-transparent outline-none text-foreground placeholder:text-muted disabled:opacity-50"
        />

        <button
          type="submit"
          disabled={!text.trim() || addMutation.isPending}
          className="text-sm font-semibold text-primary hover:opacity-80 disabled:opacity-30 disabled:hover:opacity-30 shrink-0 transition-opacity"
        >
          {addMutation.isPending ? <Spinner size="sm" /> : t("post")}
        </button>
      </form>
    </div>
  );
}
