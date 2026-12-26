"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import type { Comment } from "@ig/shared";
import { profileRoute } from "@/shared/config";
import { useFormatter, useRelativeTime, useTranslations } from "@/shared/i18n";
import { Avatar, CloseIcon, CommentIcon, MoreIcon, RichText, Spinner, VerifiedBadge } from "@/shared/ui";
import { useSession } from "@/entities/session";
import { PostCardSkeleton, PostMedia, usePost } from "@/entities/post";
import { CommentItem, CommentSkeleton, useComments } from "@/entities/comment";
import { AddCommentForm } from "@/features/add-comment";
import { CommentLikeButton } from "@/features/like-comment";
import { DeleteCommentButton } from "@/features/delete-comment";
import { PinCommentButton } from "@/features/pin-comment";
import { LikeButton, useLikePost } from "@/features/like-post";
import { SaveButton } from "@/features/save-post";
import { ShareButton } from "@/features/share-post";
import { PostDetailOptionsDialog } from "./PostDetailOptionsDialog";

interface PostDetailViewProps {
  postId: string;
  onClose?: () => void;
  asModal?: boolean;
}

export function PostDetailView({ postId, onClose, asModal = false }: PostDetailViewProps) {
  const t = useTranslations("post");
  const commentT = useTranslations("comments");
  const common = useTranslations("common");
  const relativeTime = useRelativeTime();
  const format = useFormatter();

  const viewer = useSession();
  const postQuery = usePost(postId);
  const commentsQuery = useComments(postId);

  const [replyTo, setReplyTo] = useState<Comment | null>(null);
  const [optionsOpen, setOptionsOpen] = useState(false);
  const commentInputRef = useRef<HTMLInputElement>(null);

  const post = postQuery.data;
  const like = useLikePost(post ?? { id: postId, isLiked: false });

  if (postQuery.isPending) {
    return (
      <div className="flex items-center justify-center p-12 w-full max-w-4xl mx-auto">
        <PostCardSkeleton />
      </div>
    );
  }

  if (postQuery.isError || !post) {
    return (
      <div className="p-8 text-center">
        <h2 className="text-lg font-bold">{t("notFoundTitle")}</h2>
      </div>
    );
  }

  const isOwn = viewer?.id === post.author.id;
  const authorHref = profileRoute(post.author.username);
  const allComments = commentsQuery.data?.pages.flatMap((page) => page.items) ?? [];

  return (
    <div
      className={`relative flex flex-col md:flex-row bg-elevated border border-separator overflow-hidden shadow-2xl ${
        asModal
          ? "w-full max-w-5xl md:h-[85dvh] md:max-h-[720px] rounded-xl"
          : "w-full max-w-4xl rounded-xl"
      }`}
    >
      {/* Close button for modal */}
      {onClose && (
        <button
          type="button"
          onClick={onClose}
          aria-label={common("close")}
          className="absolute right-3 top-3 z-30 hidden md:flex size-8 items-center justify-center rounded-full bg-black/60 text-white hover:bg-black/80 transition-colors"
        >
          <CloseIcon className="size-5" />
        </button>
      )}

      {/* Media section */}
      <div className="relative flex-1 bg-black flex items-center justify-center select-none overflow-hidden min-h-[300px] md:min-h-full">
        <PostMedia
          media={post.media}
          aspectRatio={post.aspectRatio}
          onDoubleTap={like.like}
          priority
          className="size-full object-contain"
        />
      </div>

      {/* Details & comments sidebar */}
      <div className="flex flex-col w-full md:w-[400px] lg:w-[440px] border-t md:border-t-0 md:border-l border-separator bg-background shrink-0">
        {/* Header */}
        <header className="flex items-center justify-between px-4 py-3 border-b border-separator shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <Link href={authorHref} className="shrink-0">
              <Avatar src={post.author.avatar} alt="" size="sm" />
            </Link>
            <div className="min-w-0 truncate">
              <Link href={authorHref} className="font-semibold text-sm hover:opacity-60 inline-flex items-center gap-1">
                <span className="truncate">{post.author.username}</span>
                {post.author.isVerified && <VerifiedBadge label={common("verified")} className="text-[10px]" />}
              </Link>
              {post.location && (
                <Link
                  href={`/explore/locations/${post.location.id}`}
                  className="block truncate text-xs text-muted hover:underline"
                >
                  {post.location.name}
                </Link>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={() => setOptionsOpen(true)}
            aria-label={t("options")}
            className="p-1 text-foreground hover:opacity-60 transition-opacity"
          >
            <MoreIcon className="size-5" />
          </button>
        </header>

        {/* Scrollable comments and caption */}
        <div className="flex-1 overflow-y-auto px-4 py-3 space-y-3 min-h-[200px] max-h-[360px] md:max-h-none">
          {/* Post Caption as first comment item */}
          {post.caption && (
            <div className="flex items-start gap-3 border-b border-separator pb-3 text-sm leading-[18px]">
              <Link href={authorHref} className="shrink-0 pt-0.5">
                <Avatar src={post.author.avatar} alt="" size="sm" />
              </Link>
              <div className="min-w-0 flex-1 break-words">
                <div>
                  <Link href={authorHref} className="mr-1.5 font-semibold text-foreground hover:opacity-60 inline-flex items-center gap-0.5">
                    <span>{post.author.username}</span>
                    {post.author.isVerified && <VerifiedBadge label={common("verified")} className="text-[10px]" />}
                  </Link>
                  <RichText text={post.caption} />
                </div>
                <div className="mt-1 text-xs text-muted">
                  <time dateTime={post.createdAt}>{relativeTime(post.createdAt)}</time>
                </div>
              </div>
            </div>
          )}

          {/* Comments list */}
          {commentsQuery.isPending ? (
            <div className="space-y-3 py-2">
              <CommentSkeleton />
              <CommentSkeleton />
              <CommentSkeleton />
            </div>
          ) : allComments.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-10 text-center">
              <p className="font-semibold text-sm">{commentT("noComments")}</p>
              <p className="text-xs text-muted mt-1">{commentT("startConversation")}</p>
            </div>
          ) : (
            <div className="space-y-1">
              {allComments.map((comment) => (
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
                    <span>{commentT("loadMore")}</span>
                  </button>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Action bar */}
        <div className="border-t border-separator px-4 py-2.5 shrink-0 bg-background">
          <div className="-mx-2 flex items-center">
            <LikeButton isLiked={post.isLiked} onToggle={like.toggle} />
            <button
              type="button"
              onClick={() => commentInputRef.current?.focus()}
              aria-label={t("comment")}
              className="p-2 transition-opacity hover:opacity-60"
            >
              <CommentIcon className="size-6 -scale-x-100" />
            </button>
            <ShareButton postId={post.id} />
            <div className="ml-auto">
              <SaveButton post={post} />
            </div>
          </div>

          <div className="mt-1 space-y-0.5">
            <p className="text-sm font-semibold">
              {post.likesCount === null
                ? t("likesHidden")
                : post.likesCount === 0
                  ? t("beFirst")
                  : t("likes", { count: post.likesCount })}
            </p>
            <time
              dateTime={post.createdAt}
              title={format.dateTime(new Date(post.createdAt), { dateStyle: "long" })}
              className="text-[10px] text-muted tracking-wide uppercase"
            >
              {relativeTime(post.createdAt)}
            </time>
          </div>
        </div>

        {/* Composer */}
        <div className="shrink-0">
          {post.commentsDisabled ? (
            <div className="p-3 text-center text-xs text-muted border-t border-separator">
              {commentT("disabled")}
            </div>
          ) : (
            <AddCommentForm
              postId={post.id}
              replyTo={replyTo}
              onCancelReply={() => setReplyTo(null)}
            />
          )}
        </div>
      </div>

      {optionsOpen && (
        <PostDetailOptionsDialog
          post={post}
          isOwn={isOwn}
          onClose={() => setOptionsOpen(false)}
        />
      )}
    </div>
  );
}
