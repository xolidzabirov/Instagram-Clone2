"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import type { Highlight, Story, UserProfile } from "@ig/shared";
import {
  storyApi,
  useStoryViewerStore,
  useUserHighlights,
} from "@/entities/story";
import { DEFAULT_AVATAR } from "@/shared/config";
import { PiCheckBold, PiPencilSimple, PiPlus, PiTrash } from "react-icons/pi";
import { Modal, Spinner, Button, Input, toast } from "@/shared/ui";
import { useQueryClient } from "@tanstack/react-query";
import { cn } from "@/shared/lib";

interface ProfileHighlightsProps {
  profile: UserProfile;
}

export function ProfileHighlights({ profile }: ProfileHighlightsProps) {
  const { data: highlights = [], isLoading } = useUserHighlights(profile.id);
  const openHighlight = useStoryViewerStore((s) => s.openHighlight);
  const [loadingHighlightId, setLoadingHighlightId] = useState<string | null>(null);
  const [dialogMode, setDialogMode] = useState<{ mode: "create" } | { mode: "edit"; highlight: Highlight } | null>(
    null
  );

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
        {profile.isMe && (
          <button
            type="button"
            onClick={() => setDialogMode({ mode: "create" })}
            className="flex flex-col items-center gap-1.5 shrink-0 group"
          >
            <div className="size-16 md:size-19 rounded-full border border-separator flex items-center justify-center p-1 group-hover:border-primary/50 transition-colors">
              <div className="size-full rounded-full bg-secondary flex items-center justify-center text-foreground">
                <PiPlus className="size-6" />
              </div>
            </div>
            <span className="text-xs font-medium text-foreground truncate max-w-[76px]">Новое</span>
          </button>
        )}

        {highlights.map((h) => (
          <div key={h.id} className="relative flex flex-col items-center gap-1.5 shrink-0 group select-none">
            <button
              type="button"
              onClick={() => handleOpenHighlight(h)}
              disabled={loadingHighlightId === h.id}
              className="flex flex-col items-center gap-1.5"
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
              <span className="text-xs font-medium text-foreground truncate max-w-[76px]">{h.title}</span>
            </button>

            {profile.isMe && (
              <button
                type="button"
                aria-label={`Редактировать ${h.title}`}
                onClick={(e) => {
                  e.stopPropagation();
                  setDialogMode({ mode: "edit", highlight: h });
                }}
                className="absolute -top-1 -right-1 hidden group-hover:flex size-6 items-center justify-center rounded-full border border-separator bg-background text-foreground shadow-xs hover:bg-hover"
              >
                <PiPencilSimple className="size-3.5" />
              </button>
            )}
          </div>
        ))}
      </div>

      {dialogMode && (
        <HighlightDialog
          mode={dialogMode}
          onClose={() => setDialogMode(null)}
          ownerId={profile.id}
        />
      )}
    </div>
  );
}

function HighlightDialog({
  mode,
  onClose,
  ownerId,
}: {
  mode: { mode: "create" } | { mode: "edit"; highlight: Highlight };
  onClose: () => void;
  ownerId: string;
}) {
  const isEdit = mode.mode === "edit";
  const [title, setTitle] = useState(isEdit ? mode.highlight.title : "");
  const [stories, setStories] = useState<Story[]>([]);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [loadingStories, setLoadingStories] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const queryClient = useQueryClient();

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        setLoadingStories(true);
        const [activeList, archiveRes, existingDetail] = await Promise.all([
          storyApi.userStories(ownerId).catch(() => [] as Story[]),
          storyApi.archive().catch(() => ({ items: [] as Story[], nextCursor: null })),
          isEdit ? storyApi.highlightDetail(mode.highlight.id).catch(() => null) : Promise.resolve(null),
        ]);
        if (!active) return;

        const map = new Map<string, Story>();
        for (const s of [...activeList, ...archiveRes.items, ...(existingDetail?.stories ?? [])]) {
          if (!map.has(s.id)) map.set(s.id, s);
        }
        const merged = Array.from(map.values()).sort(
          (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
        );
        setStories(merged);

        if (existingDetail) {
          setSelectedIds(existingDetail.stories.map((s) => s.id));
        } else if (merged.length > 0) {
          setSelectedIds([merged[0].id]);
        }
      } finally {
        if (active) setLoadingStories(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, [ownerId, isEdit, mode]);

  const toggleStory = (storyId: string) => {
    setSelectedIds((prev) =>
      prev.includes(storyId) ? prev.filter((id) => id !== storyId) : [...prev, storyId]
    );
  };

  const handleSubmit = async () => {
    if (!title.trim() || selectedIds.length === 0) return;
    try {
      setSaving(true);
      setError(null);
      if (isEdit) {
        await storyApi.updateHighlight(mode.highlight.id, {
          title: title.trim(),
          storyIds: selectedIds,
        });
        toast("Актуальное обновлено.");
      } else {
        await storyApi.createHighlight({
          title: title.trim(),
          storyIds: selectedIds,
        });
        toast("Актуальное создано.");
      }
      await queryClient.invalidateQueries({ queryKey: ["highlights"] });
      onClose();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Ошибка при сохранении актуального");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!isEdit) return;
    try {
      setSaving(true);
      await storyApi.removeHighlight(mode.highlight.id);
      await queryClient.invalidateQueries({ queryKey: ["highlights"] });
      toast("Актуальное удалено.");
      onClose();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Не удалось удалить актуальное");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open
      onClose={onClose}
      title={isEdit ? "Редактировать актуальное" : "Новое актуальное"}
      size="md"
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

        <div>
          <p className="mb-2 text-xs font-medium text-muted">
            Выберите истории из активных и архива ({selectedIds.length} выбрано):
          </p>
          {loadingStories ? (
            <div className="flex justify-center py-8">
              <Spinner className="size-5 text-muted" />
            </div>
          ) : stories.length === 0 ? (
            <p className="py-6 text-center text-xs text-muted">
              У вас пока нет активных или архивных историй.
            </p>
          ) : (
            <div className="grid max-h-64 grid-cols-3 gap-1.5 overflow-y-auto pr-1 sm:grid-cols-4">
              {stories.map((s) => {
                const selected = selectedIds.includes(s.id);
                const thumb = s.media.urls["320"] ?? s.media.urls.original ?? DEFAULT_AVATAR;
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => toggleStory(s.id)}
                    className={cn(
                      "relative aspect-[9/16] overflow-hidden rounded-md bg-control border-2 transition-all",
                      selected ? "border-primary" : "border-transparent opacity-80 hover:opacity-100"
                    )}
                  >
                    <Image src={thumb} alt="" fill className="object-cover" unoptimized />
                    <span
                      className={cn(
                        "absolute top-1.5 right-1.5 flex size-5 items-center justify-center rounded-full border",
                        selected
                          ? "border-primary bg-primary text-white"
                          : "border-white/80 bg-black/40 text-transparent"
                      )}
                    >
                      <PiCheckBold className="size-3" />
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {error && <p className="text-xs text-danger">{error}</p>}

        <div className="flex items-center gap-2">
          {isEdit && (
            <Button
              variant="danger"
              size="sm"
              disabled={saving}
              onClick={handleDelete}
              aria-label="Удалить актуальное"
            >
              <PiTrash className="size-4" />
            </Button>
          )}
          <Button
            onClick={handleSubmit}
            disabled={!title.trim() || selectedIds.length === 0 || saving}
            className="flex-1"
          >
            {saving ? <Spinner className="size-4" /> : isEdit ? "Сохранить" : "Создать"}
          </Button>
        </div>
      </div>
    </Modal>
  );
}
