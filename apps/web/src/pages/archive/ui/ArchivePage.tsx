"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { useArchivedPosts, useUnarchivePost } from "@/entities/post";
import { useStoryArchive, useStoryViewerStore } from "@/entities/story";
import { useSession } from "@/entities/session";
import { useRelativeTime, useTranslations } from "@/shared/i18n";
import { cn, useClientNow } from "@/shared/lib";
import { Button, ClockIcon, EmptyState, Spinner, toast } from "@/shared/ui";

type ArchiveTab = "stories" | "posts";

/** Personal archive of past stories and archived posts with one-click restore */
export function ArchivePage() {
  const t = useTranslations("archive");
  const common = useTranslations("common");
  const relativeTime = useRelativeTime();
  const user = useSession();
  const now = useClientNow();
  const [tab, setTab] = useState<ArchiveTab>("stories");

  const storiesQuery = useStoryArchive(tab === "stories");
  const postsQuery = useArchivedPosts(tab === "posts");
  const unarchive = useUnarchivePost();
  const openUserStories = useStoryViewerStore((s) => s.openUserStories);

  const stories = storiesQuery.data?.pages.flatMap((page) => page.items) ?? [];
  const posts = postsQuery.data?.pages.flatMap((page) => page.items) ?? [];

  return (
    <div className="mx-auto flex w-full max-w-[935px] flex-col gap-5 px-4 py-6">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-separator pb-4">
        <div>
          <h1 className="text-xl font-bold">{t("title")}</h1>
          <p className="text-sm text-muted">{t("subtitle")}</p>
        </div>

        <div className="flex gap-1 rounded-lg border border-separator p-1">
          {(["stories", "posts"] as const).map((key) => (
            <button
              key={key}
              type="button"
              onClick={() => setTab(key)}
              className={cn(
                "rounded-md px-4 py-1.5 text-sm font-semibold transition-colors",
                tab === key ? "bg-foreground text-background" : "text-muted hover:text-foreground"
              )}
            >
              {key === "stories" ? t("storiesTab") : t("postsTab")}
            </button>
          ))}
        </div>
      </header>

      {tab === "stories" ? (
        storiesQuery.isPending ? (
          <div className="flex justify-center py-12">
            <Spinner />
          </div>
        ) : stories.length === 0 ? (
          <EmptyState icon={<ClockIcon />} title={t("emptyStories")} />
        ) : (
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 md:grid-cols-5">
            {stories.map((story, idx) => {
              const thumb = story.media.urls["poster640"] ?? story.media.urls["640"] ?? story.media.urls["poster"] ?? story.media.urls["1080"];
              const isActive = now !== null && new Date(story.expiresAt).getTime() > now;
              return (
                <button
                  key={story.id}
                  type="button"
                  onClick={() => {
                    if (user) {
                      openUserStories(
                        [
                          {
                            user: {
                              id: user.id,
                              username: user.username,
                              fullName: user.fullName,
                              avatar: user.avatar,
                              isVerified: user.isVerified,
                            },
                            hasUnseen: false,
                          },
                        ],
                        0,
                        stories,
                        idx
                      );
                    }
                  }}
                  className="group relative aspect-[9/16] overflow-hidden rounded-lg bg-control text-left"
                >
                  {thumb && (
                    <Image src={thumb} alt="" fill sizes="200px" className="object-cover transition-transform group-hover:scale-105" />
                  )}
                  <div className="absolute inset-x-0 top-0 flex items-center justify-between bg-gradient-to-b from-black/70 p-2 text-[10px] font-semibold text-white">
                    <span>{relativeTime(story.createdAt)}</span>
                    <span className={cn("rounded-full px-1.5 py-0.5", isActive ? "bg-emerald-600/80" : "bg-black/60")}>
                      {isActive ? t("activeBadge") : t("expiredBadge")}
                    </span>
                  </div>
                  <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 p-2 text-[11px] text-white">
                    {t("views", { count: story.viewsCount })}
                  </div>
                </button>
              );
            })}
          </div>
        )
      ) : postsQuery.isPending ? (
        <div className="flex justify-center py-12">
          <Spinner />
        </div>
      ) : posts.length === 0 ? (
        <EmptyState icon={<ClockIcon />} title={t("emptyPosts")} />
      ) : (
        <div className="grid grid-cols-3 gap-2 sm:gap-3">
          {posts.map((post) => (
            <div key={post.id} className="group relative aspect-[3/4] overflow-hidden rounded-md bg-control">
              <Link href={`/p/${post.id}`} className="block size-full">
                {post.thumbnail && (
                  <Image src={post.thumbnail} alt="" fill sizes="300px" className="object-cover" />
                )}
              </Link>
              <div className="absolute inset-x-0 bottom-0 flex justify-center bg-gradient-to-t from-black/80 p-2">
                <Button
                  size="sm"
                  variant="secondary"
                  disabled={unarchive.isPending}
                  onClick={() =>
                    unarchive.mutate(post.id, {
                      onSuccess: () => toast(t("restored")),
                      onError: () => toast.error(common("errorTitle")),
                    })
                  }
                >
                  {t("restore")}
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
