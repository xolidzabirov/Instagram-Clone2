"use client";

import { ALLOWED_MIME_TYPES, type UserProfile } from "@ig/shared";
import { useQueryClient } from "@tanstack/react-query";
import Image from "next/image";
import { useId, useState } from "react";
import { useDrafts, usePublishDraft } from "@/entities/post";
import { useSessionStore } from "@/entities/session";
import { userKeys } from "@/entities/user";
import { useTranslations } from "@/shared/i18n";
import { cn } from "@/shared/lib";
import { Button, toast } from "@/shared/ui";

export const ACCEPT = [...ALLOWED_MIME_TYPES.IMAGE.filter((type) => !type.includes("hei")), ...ALLOWED_MIME_TYPES.VIDEO].join(",");

/** Instagram's illustration: a photo and a play button tilted against each other */
function MediaArt() {
  return (
    <svg viewBox="0 0 97.6 77.3" className="h-[77px] w-[97px]" fill="currentColor" aria-hidden>
      <path d="M16.3 24h.3c2.8-.2 4.9-2.6 4.8-5.4-.2-2.8-2.6-4.9-5.4-4.8s-4.9 2.6-4.8 5.4c.1 2.7 2.4 4.8 5.1 4.8zm-2.4-7.2c.5-.6 1.3-1 2.1-1h.2c1.7 0 3.1 1.4 3.1 3.1 0 1.7-1.4 3.1-3.1 3.1-1.7 0-3.1-1.4-3.1-3.1 0-.8.3-1.5.8-2.1z" />
      <path d="M84.7 18.4 58 16.9l-.2-3c-.3-5.7-5.2-10.1-11-9.8L12.9 6c-5.7.3-10.1 5.3-9.8 11L5 51v.8c.7 5.2 5.1 9.1 10.3 9.1h.6l21.7-1.2v.6c-.3 5.7 4 10.7 9.8 11l34 2h.6c5.5 0 10.1-4.3 10.4-9.8l2-34c.4-5.8-4-10.7-9.7-11.1zM7.2 10.8C8.7 9.1 10.8 8.1 13 8l34-1.9c4.6-.3 8.6 3.3 8.9 7.9l.2 2.8-5.3-.3c-5.7-.3-10.7 4-11 9.8l-.6 9.5-9.5 10.7c-.2.3-.6.4-1 .5-.4 0-.7-.1-1-.4l-7.8-7c-1.4-1.3-3.5-1.1-4.8.3L7 49 5.2 17c-.2-2.3.6-4.5 2-6.2zm8.7 48c-4.3.2-8.1-2.8-8.8-7.1l9.4-10.5c.2-.3.6-.4 1-.5.4 0 .7.1 1 .4l7.8 7c.7.6 1.6.9 2.5.9.9 0 1.7-.5 2.3-1.1l7.8-8.8-1.1 18.6-21.9 1.1zm76.5-29.5-2 34c-.3 4.6-4.3 8.2-8.9 7.9l-34-2c-4.6-.3-8.2-4.3-7.9-8.9l2-34c.3-4.4 3.9-7.9 8.4-7.9h.5l34 2c4.7.3 8.2 4.3 7.9 8.9z" />
      <path d="M78.2 41.6 61.3 30.5c-2.1-1.4-4.9-.8-6.2 1.3-.4.7-.7 1.4-.7 2.2l-1.2 20.1c-.1 2.5 1.7 4.6 4.2 4.8h.3c.7 0 1.4-.2 2-.5l18-9c2.2-1.1 3.1-3.8 2-6-.4-.7-.9-1.3-1.5-1.8zm-1.4 6-18 9c-.4.2-.8.3-1.3.3-.4 0-.9-.2-1.2-.4-.7-.5-1.2-1.3-1.1-2.2l1.2-20.1c.1-.9.6-1.7 1.4-2.1.8-.4 1.7-.3 2.5.1L77 43.3c1.2.8 1.5 2.3.7 3.4-.2.4-.5.7-.9.9z" />
    </svg>
  );
}

/** First step: drop files anywhere on the panel or pick them, or publish a saved draft */
export function SelectStep({ onFiles, onPublished }: { onFiles: (files: File[]) => void; onPublished?: () => void }) {
  const t = useTranslations("create");
  const inputId = useId();
  const [over, setOver] = useState(false);
  const [showDrafts, setShowDrafts] = useState(false);
  const queryClient = useQueryClient();
  const draftsQuery = useDrafts(showDrafts);
  const publishDraft = usePublishDraft();
  const drafts = draftsQuery.data?.pages.flatMap((page) => page.items) ?? [];

  const handlePublishDraft = (id: string) => {
    publishDraft.mutate(id, {
      onSuccess: () => {
        const { user, setUser } = useSessionStore.getState();
        if (user) {
          setUser({ ...user, postsCount: user.postsCount + 1 });
          queryClient.setQueryData<UserProfile>(userKeys.profile(user.username), (profile) =>
            profile ? { ...profile, postsCount: profile.postsCount + 1 } : profile
          );
        }
        toast(t("draftPublished"));
        onPublished?.();
      },
      onError: () => {
        toast.error(t("failed"));
      },
    });
  };

  if (showDrafts) {
    return (
      <div className="flex size-full flex-col p-4">
        <div className="mb-3 flex items-center justify-between border-b border-separator pb-2">
          <h3 className="text-sm font-semibold">{t("drafts")}</h3>
          <button
            type="button"
            onClick={() => setShowDrafts(false)}
            className="text-xs font-semibold text-primary hover:text-link"
          >
            {t("back")}
          </button>
        </div>
        {draftsQuery.isLoading ? (
          <p className="py-8 text-center text-sm text-muted">...</p>
        ) : drafts.length === 0 ? (
          <p className="py-12 text-center text-sm text-muted">{t("noDrafts")}</p>
        ) : (
          <div className="grid grid-cols-3 gap-2 overflow-y-auto">
            {drafts.map((draft) => (
              <div key={draft.id} className="group relative aspect-square overflow-hidden rounded-md bg-control">
                {draft.thumbnail && (
                  <Image src={draft.thumbnail} alt="" fill sizes="200px" className="object-cover" />
                )}
                <div className="absolute inset-x-0 bottom-0 flex justify-center bg-gradient-to-t from-black/80 p-2">
                  <Button
                    size="sm"
                    disabled={publishDraft.isPending}
                    onClick={() => handlePublishDraft(draft.id)}
                  >
                    {t("publishDraft")}
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  }

  return (
    <div
      className={cn("flex size-full flex-col items-center justify-center gap-4 p-6 text-center transition-colors", over && "bg-hover")}
      onDragOver={(event) => {
        event.preventDefault();
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(event) => {
        event.preventDefault();
        setOver(false);
        onFiles([...event.dataTransfer.files]);
      }}
    >
      <span className={cn("text-foreground", over && "text-primary")}>
        <MediaArt />
      </span>
      <p className="text-xl">{t("dragHere")}</p>
      <div className="mt-2 flex flex-wrap items-center justify-center gap-2">
        <Button size="sm" onClick={() => document.getElementById(inputId)?.click()}>
          {t("selectFromComputer")}
        </Button>
        <Button size="sm" variant="secondary" onClick={() => setShowDrafts(true)}>
          {t("drafts")}
        </Button>
      </div>
      <input
        id={inputId}
        type="file"
        multiple
        accept={ACCEPT}
        className="hidden"
        onChange={(event) => {
          onFiles([...(event.target.files ?? [])]);
          event.target.value = "";
        }}
      />
    </div>
  );
}
