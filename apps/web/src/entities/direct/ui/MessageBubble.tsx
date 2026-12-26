"use client";

import { useState } from "react";
import Image from "next/image";
import type { MessageItem, UserPreview } from "@ig/shared";
import { formatTimeAgo, useClientNow } from "@/shared/lib";
import { Avatar } from "@/shared/ui";
import {
  useDeleteMessage,
  useEditMessage,
  useReactMessage,
  useRemoveReaction,
  useTranslateMessage,
} from "../api/queries";
import { useDirectStore } from "../model/useDirectStore";

interface MessageBubbleProps {
  message: MessageItem;
  currentUserId?: string | null;
  seenBy?: UserPreview[];
  onOpenPost?: (postId: string) => void;
}

const QUICK_EMOJIS = ["❤️", "😂", "😮", "😢", "👏", "🔥"];

export function MessageBubble({ message, currentUserId, seenBy, onOpenPost }: MessageBubbleProps) {
  const isMe = message.senderId === currentUserId;
  const setReplyingTo = useDirectStore((s) => s.setReplyingTo);

  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [editText, setEditText] = useState(message.text ?? "");
  const [translation, setTranslation] = useState<{ text: string; lang: "ru" | "en" } | null>(null);
  const mountedAt = useClientNow();

  const editMutation = useEditMessage();
  const deleteMutation = useDeleteMessage();
  const reactMutation = useReactMessage();
  const removeReactionMutation = useRemoveReaction();
  const translateMutation = useTranslateMessage();

  const isDeleted = Boolean(message.deletedAt);
  const isWithinFifteenMinutes =
    mountedAt !== null && mountedAt - new Date(message.createdAt).getTime() < 15 * 60 * 1000;

  const handleToggleReaction = (emoji: string) => {
    const existing = message.reactions.find((r) => r.userId === currentUserId);
    if (existing?.emoji === emoji) {
      removeReactionMutation.mutate(message.id);
    } else {
      reactMutation.mutate({ id: message.id, emoji });
    }
    setShowEmojiPicker(false);
  };

  const handleSaveEdit = () => {
    if (!editText.trim()) return;
    editMutation.mutate(
      { id: message.id, body: { text: editText.trim() } },
      { onSuccess: () => setIsEditing(false) }
    );
  };

  const handleUnsend = () => {
    if (confirm("Отменить отправку сообщения?")) {
      deleteMutation.mutate(message.id);
    }
  };

  return (
    <div
      className={`group relative flex flex-col my-1 max-w-[75%] sm:max-w-[65%] ${
        isMe ? "ml-auto items-end" : "mr-auto items-start"
      }`}
    >
      {/* Replying-to Preview */}
      {message.replyTo && (
        <div
          className={`flex items-center gap-1.5 px-3 py-1 text-xs text-muted-foreground bg-secondary/60 rounded-t-xl mb-[-4px] border-b border-border/40 ${
            isMe ? "rounded-bl-xl" : "rounded-br-xl"
          }`}
        >
          <span className="font-semibold">{message.replyTo.senderUsername}:</span>
          <span className="truncate max-w-[200px]">{message.replyTo.text ?? "Сообщение"}</span>
        </div>
      )}

      {/* Main Bubble Content */}
      <div className="relative flex items-center gap-2">
        {/* Action Toolbar on hover */}
        {!isDeleted && (
          <div
            className={`opacity-0 group-hover:opacity-100 transition-opacity flex items-center gap-1 text-muted-foreground ${
              isMe ? "order-first" : "order-last"
            }`}
          >
            {/* React button */}
            <div className="relative">
              <button
                onClick={() => setShowEmojiPicker((v) => !v)}
                className="p-1 hover:text-foreground rounded-full hover:bg-secondary transition-colors text-sm"
                title="Реакция"
              >
                😀
              </button>

              {showEmojiPicker && (
                <div
                  className={`absolute bottom-full mb-1 z-30 flex items-center gap-1 p-1.5 bg-background rounded-full border border-separator shadow-lg animate-scale-in ${
                    isMe ? "right-0" : "left-0"
                  }`}
                >
                  {QUICK_EMOJIS.map((emoji) => (
                    <button
                      key={emoji}
                      onClick={() => handleToggleReaction(emoji)}
                      className="p-1 text-base hover:scale-125 transition-transform"
                    >
                      {emoji}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Reply button */}
            <button
              onClick={() => setReplyingTo(message)}
              className="p-1 hover:text-foreground rounded-full hover:bg-secondary transition-colors text-xs"
              title="Ответить"
            >
              ↩
            </button>

            {/* Edit button (if sent by me and < 15min) */}
            {isMe && isWithinFifteenMinutes && message.type === "TEXT" && (
              <button
                onClick={() => setIsEditing(true)}
                className="p-1 hover:text-foreground rounded-full hover:bg-secondary transition-colors text-xs"
                title="Редактировать"
              >
                ✎
              </button>
            )}

            {/* Translate button */}
            {message.text && (
              <button
                type="button"
                disabled={translateMutation.isPending}
                onClick={() => {
                  if (translation) {
                    setTranslation(null);
                    return;
                  }
                  const targetLang: "ru" | "en" = /[а-яё]/i.test(message.text ?? "") ? "en" : "ru";
                  translateMutation.mutate(
                    { id: message.id, targetLang },
                    {
                      onSuccess: (res) => setTranslation({ text: res.translatedText, lang: res.targetLang }),
                    }
                  );
                }}
                className="p-1 hover:text-foreground rounded-full hover:bg-secondary transition-colors text-xs"
                title={translation ? "Скрыть перевод" : "Перевести"}
              >
                🌐
              </button>
            )}

            {/* Unsend button */}
            {isMe && (
              <button
                onClick={handleUnsend}
                className="p-1 hover:text-destructive rounded-full hover:bg-secondary transition-colors text-xs"
                title="Отозвать"
              >
                ✕
              </button>
            )}
          </div>
        )}

        {/* Message Bubble Card */}
        <div
          className={`rounded-2xl px-4 py-2.5 text-sm transition-colors ${
            isDeleted
              ? "border border-border text-muted-foreground italic bg-background"
              : isMe
              ? "bg-primary text-primary-foreground rounded-br-sm"
              : "bg-secondary text-foreground rounded-bl-sm"
          }`}
        >
          {isDeleted ? (
            <span>Сообщение отозвано</span>
          ) : isEditing ? (
            <div className="flex flex-col gap-2 min-w-[200px]">
              <input
                type="text"
                value={editText}
                onChange={(e) => setEditText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") handleSaveEdit();
                  if (e.key === "Escape") setIsEditing(false);
                }}
                className="w-full bg-background text-foreground px-2 py-1 rounded text-sm outline-none"
                autoFocus
              />
              <div className="flex justify-end gap-1.5 text-xs">
                <button
                  onClick={() => setIsEditing(false)}
                  className="px-2 py-0.5 rounded hover:bg-background/20"
                >
                  Отмена
                </button>
                <button
                  onClick={handleSaveEdit}
                  className="px-2 py-0.5 font-semibold rounded bg-background text-foreground"
                >
                  Сохранить
                </button>
              </div>
            </div>
          ) : (
            <>
              {/* Story reply or reaction context */}
              {(message.type === "STORY_REPLY" || message.type === "STORY_REACTION") && (
                <div className="mb-1 text-xs opacity-75 flex items-center gap-1 border-b border-current/20 pb-1">
                  <span>📸</span>
                  <span>{message.type === "STORY_REPLY" ? "Ответ на историю" : "Реакция на историю"}</span>
                </div>
              )}

              {/* Shared Post Card */}
              {message.sharedPost && (
                <div
                  onClick={() => message.sharedPostId && onOpenPost?.(message.sharedPostId)}
                  className="cursor-pointer mb-2 rounded-lg overflow-hidden border border-current/20 max-w-[240px] hover:opacity-90 transition-opacity"
                >
                  {message.sharedPost.thumbnail && (
                    <div className="relative aspect-square w-full bg-muted">
                      <Image
                        src={message.sharedPost.thumbnail}
                        alt="Shared post"
                        fill
                        className="object-cover"
                      />
                    </div>
                  )}
                  <div className="p-2 text-xs flex items-center justify-between">
                    <span>Посмотреть публикацию</span>
                    <span>→</span>
                  </div>
                </div>
              )}

              {/* Media image / video / audio */}
              {message.media && (
                <div className="relative rounded-lg overflow-hidden max-w-[260px] aspect-auto mb-1">
                  {message.media.type === "AUDIO" ? (
                    <div className="flex flex-col gap-1 py-1">
                      <span className="text-[11px] opacity-80">🎤 Голосовое сообщение</span>
                      <audio
                        controls
                        preload="metadata"
                        src={message.media.urls["audio"] || message.media.urls["original"]}
                        className="h-9 max-w-[230px]"
                      />
                    </div>
                  ) : message.media.type === "VIDEO" ? (
                    <video
                      controls
                      playsInline
                      preload="metadata"
                      poster={message.media.urls["poster"]}
                      src={message.media.urls["mp4"] || message.media.urls["original"]}
                      className="max-h-[280px] max-w-[260px] rounded-lg object-cover"
                    />
                  ) : message.media.urls["640"] || message.media.urls["1080"] || message.media.urls["original"] ? (
                    <Image
                      src={message.media.urls["640"] || message.media.urls["1080"] || message.media.urls["original"]}
                      alt="Media attachment"
                      width={message.media.width || 300}
                      height={message.media.height || 300}
                      className="rounded-lg object-cover"
                    />
                  ) : null}
                </div>
              )}

              {/* Text content */}
              {message.text && (
                <p className="whitespace-pre-wrap break-words leading-relaxed select-text">
                  {message.text}
                </p>
              )}

              {translation && (
                <div className="mt-1.5 border-t border-current/20 pt-1 text-xs opacity-90">
                  <span className="font-semibold uppercase opacity-75">[{translation.lang}] </span>
                  <span>{translation.text}</span>
                </div>
              )}
            </>
          )}

          {/* Time & Edited state */}
          <div
            className={`flex items-center justify-end gap-1 text-[10px] mt-1 opacity-70 ${
              isMe ? "text-primary-foreground/80" : "text-muted-foreground"
            }`}
          >
            {message.scheduledAt && mountedAt !== null && new Date(message.scheduledAt).getTime() > mountedAt && (
              <span>🕒 Запланировано</span>
            )}
            {message.editedAt && <span>(изменено)</span>}
            <span>{formatTimeAgo(message.createdAt)}</span>
          </div>
        </div>
      </div>

      {/* Reactions Pills */}
      {message.reactions.length > 0 && !isDeleted && (
        <div
          className={`flex flex-wrap items-center gap-1 mt-0.5 ${
            isMe ? "justify-end" : "justify-start"
          }`}
        >
          {Array.from(new Set(message.reactions.map((r) => r.emoji))).map((emoji) => {
            const count = message.reactions.filter((r) => r.emoji === emoji).length;
            const reactedByMe = message.reactions.some(
              (r) => r.emoji === emoji && r.userId === currentUserId
            );
            return (
              <button
                key={emoji}
                onClick={() => handleToggleReaction(emoji)}
                className={`flex items-center gap-1 px-1.5 py-0.5 rounded-full text-xs border shadow-sm transition-transform active:scale-95 ${
                  reactedByMe
                    ? "bg-primary/20 border-primary text-foreground"
                    : "bg-secondary border-border/60 text-foreground"
                }`}
              >
                <span>{emoji}</span>
                {count > 1 && <span className="text-[10px]">{count}</span>}
              </button>
            );
          })}
        </div>
      )}

      {/* Read receipt ("Просмотрено") */}
      {seenBy && seenBy.length > 0 && (
        <div className="mt-1 flex items-center justify-end gap-1 text-[10px] text-muted-foreground">
          <span>Просмотрено</span>
          <div className="flex -space-x-1">
            {seenBy.slice(0, 4).map((viewer) => (
              <Avatar key={viewer.id} src={viewer.avatar} alt={viewer.username} size="xs" className="!size-3.5" />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
