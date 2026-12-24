"use client";

import { useState } from "react";
import { Avatar } from "@/shared/ui";
import { useNotes } from "../api/queries";
import { CreateNoteModal } from "./CreateNoteModal";

interface NotesBarProps {
  currentUserId?: string | null;
  onSelectUser?: (userId: string) => void;
}

export function NotesBar({ currentUserId, onSelectUser }: NotesBarProps) {
  const { data: notes = [] } = useNotes();
  const [isModalOpen, setIsModalOpen] = useState(false);

  // Find user's own note
  const myNote = notes.find((n) => n.authorId === currentUserId);
  const friendNotes = notes.filter((n) => n.authorId !== currentUserId);

  return (
    <div className="w-full border-b border-separator py-3 px-4">
      <div className="flex items-center gap-4 overflow-x-auto scrollbar-none py-1">
        {/* User's own note / create button */}
        <button
          onClick={() => setIsModalOpen(true)}
          className="flex flex-col items-center shrink-0 group focus:outline-none"
        >
          <div className="relative mb-1">
            <Avatar src={null} alt="Ваша заметка" size="lg" />
            {myNote ? (
              <div className="absolute -top-3 left-1/2 -translate-x-1/2 bg-background border border-separator shadow-sm rounded-2xl px-2.5 py-1 text-[11px] font-medium text-foreground max-w-[85px] truncate">
                {myNote.text}
              </div>
            ) : (
              <div className="absolute -top-1 -right-1 size-5 rounded-full bg-primary text-primary-foreground flex items-center justify-center text-xs font-bold shadow">
                +
              </div>
            )}
          </div>
          <span className="text-[11px] text-muted-foreground group-hover:text-foreground transition-colors max-w-[70px] truncate text-center">
            {myNote ? "Ваша заметка" : "Заметка..."}
          </span>
        </button>

        {/* Friend Notes */}
        {friendNotes.map((note) => (
          <button
            key={note.id}
            onClick={() => onSelectUser?.(note.authorId)}
            className="flex flex-col items-center shrink-0 group focus:outline-none"
          >
            <div className="relative mb-1">
              <Avatar
                src={note.author.avatar ?? null}
                alt={note.author.username}
                size="lg"
              />
              <div className="absolute -top-3 left-1/2 -translate-x-1/2 bg-background border border-separator shadow-sm rounded-2xl px-2.5 py-1 text-[11px] font-medium text-foreground max-w-[90px] truncate">
                {note.text}
              </div>
            </div>
            <span className="text-[11px] text-muted-foreground group-hover:text-foreground transition-colors max-w-[70px] truncate text-center">
              {note.author.username}
            </span>
          </button>
        ))}
      </div>

      {isModalOpen && (
        <CreateNoteModal
          isOpen={isModalOpen}
          existingNote={myNote}
          onClose={() => setIsModalOpen(false)}
        />
      )}
    </div>
  );
}
