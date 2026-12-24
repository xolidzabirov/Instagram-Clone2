"use client";

import type { ConversationPreview } from "@ig/shared";
import { Avatar } from "@/shared/ui";
import { formatTimeAgo } from "@/shared/lib";
import { PinIcon } from "@/shared/ui/icons";

interface ConversationItemProps {
  conversation: ConversationPreview;
  isActive: boolean;
  currentUserId?: string | null;
  onClick: () => void;
}

export function ConversationItem({
  conversation,
  isActive,
  currentUserId,
  onClick,
}: ConversationItemProps) {
  const other = conversation.otherParticipant;
  const isDirect = conversation.type === "DIRECT";

  const displayName =
    conversation.title ||
    other?.fullName ||
    other?.username ||
    "Диалог";

  const avatar = conversation.avatarUrl || other?.avatar || null;
  const isOnline = isDirect && Boolean(conversation.isOnline);

  const lastMsg = conversation.lastMessage;
  let lastSnippet = "Нет сообщений";

  if (lastMsg) {
    if (lastMsg.deletedAt) {
      lastSnippet = "Сообщение отозвано";
    } else if (lastMsg.type === "TEXT" && lastMsg.text) {
      lastSnippet =
        lastMsg.senderId === currentUserId ? `Вы: ${lastMsg.text}` : lastMsg.text;
    } else if (lastMsg.type === "MEDIA") {
      lastSnippet = lastMsg.senderId === currentUserId ? "Вы: Фото" : "Фото";
    } else if (lastMsg.type === "POST_SHARE") {
      lastSnippet = lastMsg.senderId === currentUserId ? "Вы: Публикация" : "Публикация";
    } else if (lastMsg.type === "STORY_REPLY" || lastMsg.type === "STORY_REACTION") {
      lastSnippet = lastMsg.senderId === currentUserId ? "Вы: Ответ на историю" : "Ответ на историю";
    }
  }

  const timeAgo = conversation.lastMessageAt
    ? formatTimeAgo(conversation.lastMessageAt)
    : "";

  return (
    <button
      onClick={onClick}
      className={`w-full flex items-center gap-3 px-4 py-3 text-left transition-colors ${
        isActive
          ? "bg-secondary"
          : "hover:bg-secondary/50"
      }`}
    >
      {/* Avatar with optional online dot */}
      <div className="relative shrink-0">
        <Avatar src={avatar} alt={displayName} size="md" />
        {isOnline && (
          <span className="absolute bottom-0 right-0 size-3.5 rounded-full bg-emerald-500 border-2 border-background" />
        )}
      </div>

      {/* Text Info */}
      <div className="flex-1 min-w-0">
        <div className="flex items-center justify-between gap-1">
          <span className="text-sm font-semibold text-foreground truncate">
            {displayName}
          </span>
          {conversation.isPinned && (
            <PinIcon className="size-3 text-muted-foreground shrink-0" />
          )}
        </div>

        <div className="flex items-center gap-1.5 text-xs text-muted-foreground mt-0.5">
          <span
            className={`truncate max-w-[170px] ${
              conversation.unreadCount > 0 ? "font-semibold text-foreground" : ""
            }`}
          >
            {lastSnippet}
          </span>
          {timeAgo && (
            <>
              <span>•</span>
              <span className="shrink-0">{timeAgo}</span>
            </>
          )}
        </div>
      </div>

      {/* Unread badge */}
      {conversation.unreadCount > 0 && (
        <span className="size-2 rounded-full bg-blue-500 shrink-0" />
      )}
    </button>
  );
}
