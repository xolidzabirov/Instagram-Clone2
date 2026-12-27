"use client";

import type { PostPreview } from "@ig/shared";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useState } from "react";
import type { ProfileTab } from "@/shared/config";
import { useTranslations } from "@/shared/i18n";
import { useInfiniteScroll } from "@/shared/lib";
import { BookmarkIcon, Button, CameraIcon, ChevronLeftIcon, ChevronRightIcon, EmptyState, ReelTabIcon, RepostIcon, Spinner, TaggedIcon, toast } from "@/shared/ui";
import { PostGrid, PostGridSkeleton, useProfileGrid, useReorderPosts } from "@/entities/post";
import { useCreatePostModal } from "@/features/create-post";

interface ProfileGridProps {
  username: string;
  tab: ProfileTab;
  isMe: boolean;
}

function EmptyGrid({ tab, isMe }: { tab: ProfileTab; isMe: boolean }) {
  const t = useTranslations("profile");
  const openCreatePost = useCreatePostModal((state) => state.open);

  switch (tab) {
    case "saved":
      return <EmptyState icon={<BookmarkIcon />} title={t("emptySavedTitle")} description={t("emptySavedText")} />;
    case "reposts":
      return <EmptyState icon={<RepostIcon />} title={isMe ? t("emptyRepostsOwnTitle") : t("emptyRepostsTitle")} />;
    case "tagged":
      return isMe ? (
        <EmptyState icon={<TaggedIcon />} title={t("emptyTaggedOwnTitle")} description={t("emptyTaggedOwnText")} />
      ) : (
        <EmptyState icon={<TaggedIcon />} title={t("emptyTaggedTitle")} />
      );
    case "reels":
      return <EmptyState icon={<ReelTabIcon />} title={isMe ? t("emptyReelsOwnTitle") : t("emptyReelsTitle")} />;
    default:
      return isMe ? (
        <EmptyState
          icon={<CameraIcon />}
          title={t("emptyOwnTitle")}
          description={t("emptyOwnText")}
          action={
            <Button variant="link" onClick={openCreatePost}>
              {t("emptyOwnAction")}
            </Button>
          }
        />
      ) : (
        <EmptyState icon={<CameraIcon />} title={t("emptyTitle")} />
      );
  }
}

/** The grid under the tabs: infinite scroll, skeletons, empty and error states */
export function ProfileGrid({ username, tab, isMe }: ProfileGridProps) {
  const common = useTranslations("common");
  const t = useTranslations("profile");
  const router = useRouter();
  const grid = useProfileGrid(username, tab);
  const reorderMutation = useReorderPosts(username);
  const posts = grid.data?.pages.flatMap((page) => page.items) ?? [];
  const [draftOrder, setDraftOrder] = useState<PostPreview[] | null>(null);

  const sentinel = useInfiniteScroll({
    onLoadMore: () => void grid.fetchNextPage(),
    enabled: Boolean(grid.hasNextPage) && !grid.isFetchingNextPage && draftOrder === null,
  });

  if (grid.isPending) return <PostGridSkeleton />;

  if (grid.isError && posts.length === 0) {
    return (
      <EmptyState
        title={common("errorTitle")}
        description={common("errorDescription")}
        action={
          <Button variant="secondary" size="sm" onClick={() => void grid.refetch()}>
            {common("retry")}
          </Button>
        }
      />
    );
  }

  if (posts.length === 0) return <EmptyGrid tab={tab} isMe={isMe} />;

  const canReorder = isMe && tab === "posts" && posts.length > 1;
  const moveItem = (index: number, delta: -1 | 1) => {
    setDraftOrder((current) => {
      if (!current) return current;
      const target = index + delta;
      if (target < 0 || target >= current.length) return current;
      const next = [...current];
      const [moved] = next.splice(index, 1);
      next.splice(target, 0, moved!);
      return next;
    });
  };

  return (
    <>
      {canReorder && (
        <div className="mb-3 flex items-center justify-end gap-2">
          {draftOrder ? (
            <>
              <Button variant="secondary" size="sm" onClick={() => setDraftOrder(null)} disabled={reorderMutation.isPending}>
                {t("reorderCancel")}
              </Button>
              <Button
                size="sm"
                disabled={reorderMutation.isPending}
                onClick={() =>
                  reorderMutation.mutate(
                    draftOrder.map((p) => p.id),
                    {
                      onSuccess: () => {
                        setDraftOrder(null);
                        toast(t("reorderSaved"));
                      },
                      onError: () => toast.error(common("errorTitle")),
                    }
                  )
                }
              >
                {t("reorderSave")}
              </Button>
            </>
          ) : (
            <Button variant="secondary" size="sm" onClick={() => setDraftOrder(posts)}>
              {t("reorder")}
            </Button>
          )}
        </div>
      )}

      {draftOrder ? (
        <div className="grid grid-cols-3 gap-[3px] md:gap-1">
          {draftOrder.map((post, index) => (
            <div key={post.id} className="relative aspect-[3/4] overflow-hidden bg-control ring-1 ring-primary/40">
              {post.thumbnail && (
                <Image src={post.thumbnail} alt="" fill sizes="(max-width: 767px) 33vw, 309px" className="object-cover opacity-90" />
              )}
              <span className="absolute left-2 top-2 rounded-full bg-black/70 px-2 py-0.5 text-xs font-semibold text-white">
                {index + 1}
              </span>
              <div className="absolute inset-x-0 bottom-2 flex items-center justify-center gap-2">
                <button
                  type="button"
                  aria-label={t("moveLeft")}
                  disabled={index === 0}
                  onClick={() => moveItem(index, -1)}
                  className="flex size-8 items-center justify-center rounded-full bg-black/75 text-white hover:bg-black disabled:opacity-35"
                >
                  <ChevronLeftIcon className="size-4" />
                </button>
                <button
                  type="button"
                  aria-label={t("moveRight")}
                  disabled={index === draftOrder.length - 1}
                  onClick={() => moveItem(index, 1)}
                  className="flex size-8 items-center justify-center rounded-full bg-black/75 text-white hover:bg-black disabled:opacity-35"
                >
                  <ChevronRightIcon className="size-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <PostGrid posts={posts} onPostClick={(id) => router.push(`/p/${id}`)} />
      )}

      <div ref={sentinel} aria-hidden />
      {grid.isFetchingNextPage && (
        <div className="flex justify-center py-6">
          <Spinner />
        </div>
      )}
    </>
  );
}
