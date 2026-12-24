"use client";

import Image from "next/image";
import Link from "next/link";
import type { Notification } from "@ig/shared";
import { Avatar } from "@/shared/ui";
import { profileRoute } from "@/shared/config";
import { HeartIcon, CommentFilledIcon, AddUserIcon } from "@/shared/ui/icons";

interface NotificationItemProps {
  notification: Notification;
  onClick?: () => void;
  onOpenPost?: (postId: string) => void;
}

export function NotificationItem({ notification, onClick, onOpenPost }: NotificationItemProps) {
  const actor = notification.actor;

  const handleClickItem = () => {
    onClick?.();
    if (notification.postId) {
      onOpenPost?.(notification.postId);
    }
  };

  const getActionText = () => {
    const others = notification.otherActorsCount;
    const othersText = others && others > 0 ? ` и ещё ${others}` : "";

    switch (notification.type) {
      case "LIKE":
      case "like":
        return `нравится ваша публикация${othersText}.`;
      case "COMMENT":
      case "comment":
        return `прокомментировал(а): "${notification.commentText ?? ""}"${othersText}.`;
      case "COMMENT_REPLY":
        return `ответил(а) на ваш комментарий: "${notification.commentText ?? ""}"${othersText}.`;
      case "COMMENT_LIKE":
      case "comment_like":
        return `нравится ваш комментарий${othersText}.`;
      case "FOLLOW":
      case "follow":
        return "подписался(лась) на ваши обновления.";
      case "FOLLOW_REQUEST":
      case "follow_request":
        return "запросил(а) подписку на ваш аккаунт.";
      case "FOLLOW_ACCEPTED":
        return "принял(а) ваш запрос на подписку.";
      case "MENTION":
      case "mention":
        return "упомянул(а) вас.";
      case "TAG":
        return "отметил(а) вас на публикации.";
      case "REPOST":
        return "поделился(лась) вашей публикацией.";
      default:
        return "взаимодействовал(а) с вами.";
    }
  };

  const getBadgeIcon = () => {
    switch (notification.type) {
      case "LIKE":
      case "like":
      case "COMMENT_LIKE":
      case "comment_like":
        return <HeartIcon filled className="size-3 text-red-500" />;
      case "COMMENT":
      case "comment":
      case "COMMENT_REPLY":
        return <CommentFilledIcon className="size-3 text-blue-500" />;
      case "FOLLOW":
      case "follow":
      case "FOLLOW_REQUEST":
      case "FOLLOW_ACCEPTED":
        return <AddUserIcon className="size-3 text-green-500" />;
      default:
        return null;
    }
  };

  return (
    <div
      onClick={handleClickItem}
      className={`flex items-center justify-between gap-3 px-6 py-3 hover:bg-hover transition-colors cursor-pointer select-none ${
        !notification.isRead ? "bg-primary/5" : ""
      }`}
    >
      <div className="flex items-center gap-3 min-w-0 flex-1">
        <Link
          href={profileRoute(actor.username)}
          onClick={(e) => e.stopPropagation()}
          className="relative shrink-0"
        >
          <Avatar src={actor.avatar} alt={actor.username} size="md" />
          <div className="absolute -bottom-1 -right-1 p-0.5 rounded-full bg-background border border-separator">
            {getBadgeIcon()}
          </div>
        </Link>

        <div className="text-xs min-w-0 leading-tight">
          <Link
            href={profileRoute(actor.username)}
            onClick={(e) => e.stopPropagation()}
            className="font-semibold text-foreground hover:underline mr-1"
          >
            {actor.username}
          </Link>
          <span className="text-foreground/85">{getActionText()}</span>
        </div>
      </div>

      {notification.postThumbnail && (
        <div className="relative size-11 shrink-0 rounded overflow-hidden bg-secondary">
          <Image
            src={notification.postThumbnail}
            alt="Post preview"
            fill
            className="object-cover"
          />
        </div>
      )}
    </div>
  );
}
