"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import type { Comment } from "@ig/shared";
import { profileRoute } from "@/shared/config";
import { useRelativeTime, useTranslations } from "@/shared/i18n";
import { Avatar, PinIcon, RichText, Spinner, VerifiedBadge } from "@/shared/ui";
import { useReplies } from "../api/queries";

interface CommentItemProps {
  comment: Comment;
  isReply?: boolean;
  onReply?: (comment: Comment) => void;
  likeSlot?: ReactNode;
  actionSlot?: ReactNode;
  renderLikeSlot?: (comment: Comment) => ReactNode;
  renderActionSlot?: (comment: Comment) => ReactNode;
}

export function CommentItem({
  comment,
  isReply = false,
  onReply,
  likeSlot,
  actionSlot,
  renderLikeSlot,
  renderActionSlot,
}: CommentItemProps) {
  const t = useTranslations("comments");
  const common = useTranslations("common");
  const relativeTime = useRelativeTime();
  const [showReplies, setShowReplies] = useState(false);

  const repliesQuery = useReplies(comment.id, showReplies);
  const replies = repliesQuery.data?.pages.flatMap((page) => page.items) ?? [];

  const authorHref = profileRoute(comment.author.username);

  return (
    <div className="group/comment py-2 text-sm leading-[18px]">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-3 min-w-0 flex-1">
          <Link href={authorHref} className="shrink-0 pt-0.5">
            <Avatar src={comment.author.avatar} alt="" size="sm" />
          </Link>

          <div className="min-w-0 flex-1 break-words">
            <div>
              <Link href={authorHref} className="mr-1.5 font-semibold text-foreground hover:opacity-60 inline-flex items-center gap-0.5">
                <span>{comment.author.username}</span>
                {comment.author.isVerified && <VerifiedBadge label={common("verified")} className="text-[10px]" />}
              </Link>
              <RichText text={comment.text} />
            </div>

            <div className="mt-1 flex items-center gap-3 text-xs text-muted">
              <time dateTime={comment.createdAt}>{relativeTime(comment.createdAt)}</time>

              {comment.likesCount > 0 && (
                <span className="font-semibold">{t("likes", { count: comment.likesCount })}</span>
              )}

              {onReply && (
                <button
                  type="button"
                  onClick={() => onReply(comment)}
                  className="font-semibold transition-opacity hover:opacity-60"
                >
                  {t("reply")}
                </button>
              )}

              {comment.isPinned && (
                <span className="inline-flex items-center gap-1 text-primary">
                  <PinIcon className="size-3" />
                  <span>{t("pinned")}</span>
                </span>
              )}

              {comment.isHidden && (
                <span className="text-muted italic">{t("onlyYou")}</span>
              )}

              {actionSlot}
            </div>
          </div>
        </div>

        {likeSlot && <div className="shrink-0 pt-1">{likeSlot}</div>}
      </div>

      {/* Replies section */}
      {!isReply && comment.repliesCount > 0 && (
        <div className="ml-11 mt-2">
          <button
            type="button"
            onClick={() => setShowReplies((prev) => !prev)}
            className="flex items-center gap-2 text-xs font-semibold text-muted transition-opacity hover:opacity-60"
          >
            {repliesQuery.isFetching ? (
              <Spinner size="sm" />
            ) : (
              <span>
                {showReplies ? t("hideReplies") : t("viewReplies", { count: comment.repliesCount })}
              </span>
            )}
          </button>

          {showReplies && (
            <div className="mt-2 space-y-2 border-l-2 border-separator pl-3">
              {replies.map((reply) => (
                <CommentItem
                  key={reply.id}
                  comment={reply}
                  isReply
                  onReply={onReply}
                  likeSlot={renderLikeSlot ? renderLikeSlot(reply) : undefined}
                  actionSlot={renderActionSlot ? renderActionSlot(reply) : undefined}
                />
              ))}

              {repliesQuery.hasNextPage && (
                <button
                  type="button"
                  disabled={repliesQuery.isFetchingNextPage}
                  onClick={() => void repliesQuery.fetchNextPage()}
                  className="text-xs font-semibold text-muted hover:opacity-60 disabled:opacity-50"
                >
                  {repliesQuery.isFetchingNextPage ? <Spinner size="sm" /> : t("loadMore")}
                </button>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
