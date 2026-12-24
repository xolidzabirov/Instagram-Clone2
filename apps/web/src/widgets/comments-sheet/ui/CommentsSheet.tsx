"use client";

import { useState } from "react";
import type { Comment } from "@ig/shared";
import { useTranslations } from "@/shared/i18n";
import { Modal, Spinner } from "@/shared/ui";
import { CommentItem, CommentSkeleton, useComments } from "@/entities/comment";
import { AddCommentForm } from "@/features/add-comment";
import { CommentLikeButton } from "@/features/like-comment";
import { DeleteCommentButton } from "@/features/delete-comment";
import { PinCommentButton } from "@/features/pin-comment";

interface CommentsSheetProps {
  open: boolean;
  postId: string;
  onClose: () => void;
  commentsDisabled?: boolean;
}

export function CommentsSheet({ open, postId, onClose, commentsDisabled = false }: CommentsSheetProps) {
  const t = useTranslations("comments");
  const commentsQuery = useComments(postId, open);
  const [replyTo, setReplyTo] = useState<Comment | null>(null);

  const comments = commentsQuery.data?.pages.flatMap((page) => page.items) ?? [];

  return (
    <Modal
      open={open}
      onClose={onClose}
      variant="sheet"
      title={t("likes", { count: 0 }).replace("0", "").trim() ? "Комментарии" : "Comments"}
    >
      <div className="flex flex-col h-[75dvh] max-h-[600px] w-full bg-elevated">
        <header className="border-b border-separator px-4 py-3 text-center font-semibold text-sm">
          <span>Комментарии</span>
        </header>

        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {commentsQuery.isPending ? (
            <div className="space-y-3">
              <CommentSkeleton />
              <CommentSkeleton />
              <CommentSkeleton />
            </div>
          ) : comments.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 text-center">
              <p className="font-semibold text-sm">{t("noComments")}</p>
              <p className="text-xs text-muted mt-1">{t("startConversation")}</p>
            </div>
          ) : (
            <div className="space-y-1">
              {comments.map((comment) => (
                <CommentItem
                  key={comment.id}
                  comment={comment}
                  onReply={(target) => setReplyTo(target)}
                  likeSlot={<CommentLikeButton comment={comment} />}
                  actionSlot={
                    <div className="flex items-center gap-2">
                      <PinCommentButton comment={comment} />
                      <DeleteCommentButton comment={comment} />
                    </div>
                  }
                  renderLikeSlot={(reply) => <CommentLikeButton comment={reply} />}
                  renderActionSlot={(reply) => (
                    <div className="flex items-center gap-2">
                      <DeleteCommentButton comment={reply} />
                    </div>
                  )}
                />
              ))}

              {commentsQuery.hasNextPage && (
                <div className="pt-2 text-center">
                  <button
                    type="button"
                    disabled={commentsQuery.isFetchingNextPage}
                    onClick={() => void commentsQuery.fetchNextPage()}
                    className="text-xs font-semibold text-muted hover:opacity-70 disabled:opacity-50 inline-flex items-center gap-1.5"
                  >
                    {commentsQuery.isFetchingNextPage && <Spinner size="sm" />}
                    <span>{t("loadMore")}</span>
                  </button>
                </div>
              )}
            </div>
          )}
        </div>

        {commentsDisabled ? (
          <div className="p-3 text-center text-xs text-muted border-t border-separator">
            {t("disabled")}
          </div>
        ) : (
          <AddCommentForm
            postId={postId}
            replyTo={replyTo}
            onCancelReply={() => setReplyTo(null)}
          />
        )}
      </div>
    </Modal>
  );
}
