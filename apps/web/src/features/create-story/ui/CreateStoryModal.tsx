"use client";

import { useRef, useState, type ChangeEvent } from "react";
import Image from "next/image";
import { useQueryClient } from "@tanstack/react-query";
import type { StoryAudience } from "@ig/shared";
import { storyApi, storyKeys } from "@/entities/story";
import { uploadMedia } from "@/shared/api";
import { Button, Modal, Spinner } from "@/shared/ui";
import { MediaIcon } from "@/shared/ui/icons";
import { useCreateStoryModal } from "../model/useCreateStoryModal";

export function CreateStoryModal() {
  const { isOpen, close } = useCreateStoryModal();
  const queryClient = useQueryClient();

  const fileInputRef = useRef<HTMLInputElement>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [audience, setAudience] = useState<StoryAudience>("ALL");
  const [isUploading, setIsUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);

  const reset = () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setSelectedFile(null);
    setPreviewUrl(null);
    setAudience("ALL");
    setIsUploading(false);
    setProgress(0);
    setError(null);
  };

  const handleClose = () => {
    if (isUploading) return;
    reset();
    close();
  };

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith("image/") && !file.type.startsWith("video/")) {
      setError("Поддерживаются только изображения и видео");
      return;
    }

    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setSelectedFile(file);
    setPreviewUrl(URL.createObjectURL(file));
    setError(null);
  };

  const handlePublish = async () => {
    if (!selectedFile) return;

    try {
      setIsUploading(true);
      setError(null);

      // Upload media
      const media = await uploadMedia(selectedFile, "STORY", (p) => setProgress(p));

      // Create story
      await storyApi.create({
        mediaId: media.id,
        audience,
        stickers: [],
      });

      // Invalidate tray so new story immediately appears
      await queryClient.invalidateQueries({ queryKey: storyKeys.all });

      handleClose();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Не удалось опубликовать историю";
      setError(msg);
      setIsUploading(false);
    }
  };

  const isVideo = selectedFile?.type.startsWith("video/");

  return (
    <Modal
      open={isOpen}
      onClose={handleClose}
      title="Создать историю"
      size="sm"
      closeLabel="Закрыть"
      closeOnBackdrop={!isUploading}
    >
      <div className="p-4 flex flex-col items-center gap-4">
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*,video/*"
          className="hidden"
          onChange={handleFileChange}
        />

        {!previewUrl ? (
          <div
            onClick={() => fileInputRef.current?.click()}
            className="w-full aspect-[9/16] max-h-[360px] border-2 border-dashed border-separator rounded-2xl flex flex-col items-center justify-center gap-3 cursor-pointer hover:border-primary/50 transition-colors bg-secondary/20"
          >
            <div className="size-14 rounded-full bg-secondary flex items-center justify-center">
              <MediaIcon className="size-8 text-muted-foreground" />
            </div>
            <p className="text-sm font-medium text-foreground text-center px-4">
              Выберите фото или видео для истории
            </p>
            <Button size="sm" variant="secondary" type="button">
              Выбрать с устройства
            </Button>
          </div>
        ) : (
          <div className="w-full flex flex-col items-center gap-3">
            <div className="relative w-full aspect-[9/16] max-h-[360px] rounded-2xl overflow-hidden bg-black shadow-inner">
              {isVideo ? (
                <video src={previewUrl} className="size-full object-contain" autoPlay muted loop playsInline />
              ) : (
                <Image src={previewUrl} alt="Preview" fill className="object-contain" unoptimized />
              )}
            </div>

            {/* Audience selection */}
            <div className="w-full flex flex-col gap-1.5">
              <label className="text-xs font-semibold text-muted-foreground">Аудитория</label>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setAudience("ALL")}
                  className={`flex-1 py-2 px-3 rounded-lg text-xs font-medium border transition-colors ${
                    audience === "ALL"
                      ? "border-primary bg-primary/10 text-primary"
                      : "border-separator hover:bg-hover text-foreground"
                  }`}
                >
                  Все
                </button>
                <button
                  type="button"
                  onClick={() => setAudience("CLOSE_FRIENDS")}
                  className={`flex-1 py-2 px-3 rounded-lg text-xs font-medium border transition-colors ${
                    audience === "CLOSE_FRIENDS"
                      ? "border-success bg-success/10 text-success"
                      : "border-separator hover:bg-hover text-foreground"
                  }`}
                >
                  Близкие друзья
                </button>
              </div>
            </div>

            {error && <p className="text-xs text-danger text-center">{error}</p>}

            {/* Progress bar if uploading */}
            {isUploading && (
              <div className="w-full flex flex-col gap-1 items-center">
                <div className="w-full h-1.5 bg-separator rounded-full overflow-hidden">
                  <div
                    className="h-full bg-primary transition-all duration-150"
                    style={{ width: `${Math.round(progress * 100)}%` }}
                  />
                </div>
                <span className="text-[11px] text-muted-foreground">
                  Загрузка... {Math.round(progress * 100)}%
                </span>
              </div>
            )}

            {/* Actions */}
            <div className="w-full flex gap-2 pt-1">
              <Button
                variant="secondary"
                className="flex-1"
                disabled={isUploading}
                onClick={() => fileInputRef.current?.click()}
              >
                Изменить
              </Button>
              <Button
                className="flex-1"
                disabled={isUploading}
                onClick={handlePublish}
              >
                {isUploading ? <Spinner className="size-4" /> : "Поделиться"}
              </Button>
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
}
