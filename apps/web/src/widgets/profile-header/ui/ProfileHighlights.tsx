"use client";

import { useState } from "react";
import Image from "next/image";
import type { Highlight, UserProfile } from "@ig/shared";
import {
  storyApi,
  useStoryViewerStore,
  useUserHighlights,
} from "@/entities/story";
import { DEFAULT_AVATAR } from "@/shared/config";
import { PiPlus } from "react-icons/pi";
import { Modal, Spinner, Button, Input } from "@/shared/ui";
import { useQueryClient } from "@tanstack/react-query";

interface ProfileHighlightsProps {
  profile: UserProfile;
}

export function ProfileHighlights({ profile }: ProfileHighlightsProps) {
  const { data: highlights = [], isLoading } = useUserHighlights(profile.id);
  const openHighlight = useStoryViewerStore((s) => s.openHighlight);
  const [loadingHighlightId, setLoadingHighlightId] = useState<string | null>(null);
  const [createOpen, setCreateOpen] = useState(false);

  const handleOpenHighlight = async (h: Highlight) => {
    try {
      setLoadingHighlightId(h.id);
      const detail = await storyApi.highlightDetail(h.id);
      if (detail.stories.length > 0) {
        openHighlight(detail);
      }
    } finally {
      setLoadingHighlightId(null);
    }
  };

  if (isLoading) return null;
  if (highlights.length === 0 && !profile.isMe) return null;

  return (
    <div className="w-full mt-4 md:mt-6 overflow-x-auto no-scrollbar">
      <div className="flex items-center gap-6 px-1 py-1">
        {/* Add Highlight button for profile owner */}
        {profile.isMe && (
          <button
            type="button"
            onClick={() => setCreateOpen(true)}
            className="flex flex-col items-center gap-1.5 shrink-0 group"
          >
            <div className="size-16 md:size-19 rounded-full border border-separator flex items-center justify-center p-1 group-hover:border-primary/50 transition-colors">
              <div className="size-full rounded-full bg-secondary flex items-center justify-center text-foreground">
                <PiPlus className="size-6" />
              </div>
            </div>
            <span className="text-xs font-medium text-foreground truncate max-w-[76px]">
              Новое
            </span>
          </button>
        )}

        {/* Existing highlights */}
        {highlights.map((h) => (
          <button
            key={h.id}
            type="button"
            onClick={() => handleOpenHighlight(h)}
            disabled={loadingHighlightId === h.id}
            className="flex flex-col items-center gap-1.5 shrink-0 group select-none"
          >
            <div className="size-16 md:size-19 rounded-full border border-separator flex items-center justify-center p-1 group-hover:border-foreground/40 transition-colors">
              <div className="relative size-full rounded-full overflow-hidden bg-control">
                <Image
                  src={h.coverUrl ?? DEFAULT_AVATAR}
                  alt={h.title}
                  fill
                  className="object-cover"
                  unoptimized={!h.coverUrl}
                />
                {loadingHighlightId === h.id && (
                  <div className="absolute inset-0 bg-black/40 flex items-center justify-center">
                    <Spinner className="size-4 text-white" />
                  </div>
                )}
              </div>
            </div>
            <span className="text-xs font-medium text-foreground truncate max-w-[76px]">
              {h.title}
            </span>
          </button>
        ))}
      </div>

      {createOpen && (
        <CreateHighlightDialog
          open={createOpen}
          onClose={() => setCreateOpen(false)}
          ownerId={profile.id}
        />
      )}
    </div>
  );
}

function CreateHighlightDialog({
  open,
  onClose,
  ownerId,
}: {
  open: boolean;
  onClose: () => void;
  ownerId: string;
}) {
  const [title, setTitle] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const queryClient = useQueryClient();

  const handleCreate = async () => {
    if (!title.trim()) return;
    try {
      setLoading(true);
      setError(null);
      // Fetch user's active/archived stories to link at least one story
      const stories = await storyApi.userStories(ownerId);
      if (stories.length === 0) {
        setError("Сначала опубликуйте хотя бы одну историю");
        return;
      }
      await storyApi.createHighlight({
        title: title.trim(),
        storyIds: [stories[0].id],
      });
      await queryClient.invalidateQueries({ queryKey: ["highlights"] });
      onClose();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Ошибка при создании актуального");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Новое актуальное"
      size="sm"
      closeLabel="Отмена"
    >
      <div className="p-4 flex flex-col gap-4">
        <Input
          label="Название актуального"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          maxLength={30}
          autoFocus
        />
        {error && <p className="text-xs text-danger">{error}</p>}
        <Button onClick={handleCreate} disabled={!title.trim() || loading} className="w-full">
          {loading ? <Spinner className="size-4" /> : "Создать"}
        </Button>
      </div>
    </Modal>
  );
}
