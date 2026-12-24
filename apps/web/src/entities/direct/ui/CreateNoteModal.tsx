"use client";

import { useState } from "react";
import type { NoteAudience, NoteItem } from "@ig/shared";
import { Modal } from "@/shared/ui";
import { useCreateNote, useDeleteNote } from "../api/queries";

interface CreateNoteModalProps {
  isOpen: boolean;
  existingNote?: NoteItem | null;
  onClose: () => void;
}

export function CreateNoteModal({ isOpen, existingNote, onClose }: CreateNoteModalProps) {
  const [text, setText] = useState(existingNote?.text ?? "");
  const [audience, setAudience] = useState<NoteAudience>(
    existingNote?.audience ?? "MUTUAL_FOLLOWERS"
  );

  const createMutation = useCreateNote();
  const deleteMutation = useDeleteNote();

  const handleShare = () => {
    if (!text.trim()) return;
    createMutation.mutate(
      { text: text.trim(), audience },
      { onSuccess: onClose }
    );
  };

  const handleDelete = () => {
    deleteMutation.mutate(existingNote?.id, { onSuccess: onClose });
  };

  return (
    <Modal open={isOpen} onClose={onClose} title="Новая заметка">
      <div className="p-4 flex flex-col gap-4">
        {/* Note input card */}
        <div className="relative bg-secondary/50 rounded-2xl p-4 flex flex-col items-center justify-center">
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value.slice(0, 60))}
            placeholder="Поделитесь мыслями..."
            rows={2}
            className="w-full bg-transparent text-center text-foreground placeholder:text-muted-foreground resize-none outline-none font-medium text-base"
            autoFocus
          />
          <span className="text-[11px] text-muted-foreground mt-1">
            {60 - text.length} символов осталось
          </span>
        </div>

        {/* Audience Selector */}
        <div className="flex flex-col gap-2">
          <span className="text-xs font-semibold text-muted-foreground">
            Поделиться с
          </span>
          <div className="flex flex-col gap-1.5 text-sm">
            <label className="flex items-center gap-2 cursor-pointer p-2 rounded-lg hover:bg-secondary/60 transition-colors">
              <input
                type="radio"
                name="audience"
                checked={audience === "MUTUAL_FOLLOWERS"}
                onChange={() => setAudience("MUTUAL_FOLLOWERS")}
                className="accent-primary"
              />
              <span>Подписчики, на которых вы подписаны</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer p-2 rounded-lg hover:bg-secondary/60 transition-colors">
              <input
                type="radio"
                name="audience"
                checked={audience === "CLOSE_FRIENDS"}
                onChange={() => setAudience("CLOSE_FRIENDS")}
                className="accent-emerald-500"
              />
              <span className="flex items-center gap-1">
                <span>Близкие друзья</span>
                <span className="text-xs bg-emerald-500/20 text-emerald-500 px-1.5 py-0.2 rounded font-semibold">
                  ★
                </span>
              </span>
            </label>
          </div>
        </div>

        {/* Buttons */}
        <div className="flex items-center justify-between pt-2 border-t border-separator">
          {existingNote ? (
            <button
              onClick={handleDelete}
              disabled={deleteMutation.isPending}
              className="text-xs font-semibold text-destructive hover:underline"
            >
              Удалить заметку
            </button>
          ) : (
            <div />
          )}

          <div className="flex items-center gap-2">
            <button
              onClick={onClose}
              className="px-3 py-1.5 text-xs font-medium rounded-lg hover:bg-secondary"
            >
              Отмена
            </button>
            <button
              onClick={handleShare}
              disabled={!text.trim() || createMutation.isPending}
              className="px-4 py-1.5 text-xs font-semibold rounded-lg bg-primary text-primary-foreground disabled:opacity-50 transition-opacity"
            >
              Поделиться
            </button>
          </div>
        </div>
      </div>
    </Modal>
  );
}
