"use client";

import type { UserPreview } from "@ig/shared";
import { Avatar, type AvatarRing, type AvatarSize } from "@/shared/ui";
import { cn } from "@/shared/lib";
import { PiPlusBold } from "react-icons/pi";

interface StoryRingProps {
  user: UserPreview;
  hasUnseen?: boolean;
  hasCloseFriends?: boolean;
  size?: AvatarSize;
  showUsername?: boolean;
  isMe?: boolean;
  hasStory?: boolean;
  onClick?: () => void;
  onAddClick?: () => void;
  className?: string;
}

export function StoryRing({
  user,
  hasUnseen = false,
  hasCloseFriends = false,
  size = "lg",
  showUsername = true,
  isMe = false,
  hasStory = true,
  onClick,
  onAddClick,
  className,
}: StoryRingProps) {
  let ring: AvatarRing = "none";
  if (hasStory) {
    if (hasUnseen) {
      ring = hasCloseFriends ? "close-friends" : "unseen";
    } else {
      ring = "seen";
    }
  }

  return (
    <div className={cn("flex flex-col items-center gap-1.5 w-[72px] shrink-0 select-none", className)}>
      <div className="relative group">
        <button
          type="button"
          onClick={onClick}
          className="rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary transition-transform active:scale-95"
          aria-label={hasStory ? `История ${user.username}` : `Добавить историю`}
        >
          <Avatar
            src={user.avatar}
            alt={user.username}
            size={size}
            ring={ring}
          />
        </button>

        {isMe && onAddClick && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onAddClick();
            }}
            aria-label="Добавить историю"
            className="absolute bottom-0 right-0 size-5.5 rounded-full bg-blue-500 text-white border-2 border-background flex items-center justify-center hover:bg-blue-600 transition-colors shadow-sm"
          >
            <PiPlusBold className="size-3" />
          </button>
        )}
      </div>

      {showUsername && (
        <span className="text-xs text-foreground truncate w-full text-center tracking-tight">
          {isMe ? "Ваша история" : user.username}
        </span>
      )}
    </div>
  );
}
