import { Injectable } from "@nestjs/common";
import type { Notification, NotificationType } from "@ig/shared";
import type { Prisma } from "../../generated/prisma/client";
import { MediaUrlService } from "../../infra/storage/media-url.service";
import { UserPresenter, userPreviewSelect } from "../users/user.presenter";

export const notificationInclude = {
  actor: { select: userPreviewSelect },
  post: {
    select: {
      id: true,
      media: {
        orderBy: { position: "asc" },
        take: 1,
        include: {
          media: { select: { variants: true } },
        },
      },
    },
  },
  comment: {
    select: { id: true, text: true },
  },
} satisfies Prisma.NotificationInclude;

export type NotificationRow = Prisma.NotificationGetPayload<{ include: typeof notificationInclude }>;

const THUMBNAIL_SIZES = ["320", "poster320", "640", "poster640"];

@Injectable()
export class NotificationPresenter {
  constructor(
    private readonly users: UserPresenter,
    private readonly urls: MediaUrlService
  ) {}

  present(row: NotificationRow, otherActorsCount = 0): Notification {
    const firstMedia = row.post?.media[0]?.media;
    const postThumbnail = firstMedia ? this.urls.pick(firstMedia.variants, THUMBNAIL_SIZES) : null;

    return {
      id: row.id,
      type: row.type as NotificationType,
      actor: this.users.toPreview(row.actor),
      otherActorsCount: otherActorsCount > 0 ? otherActorsCount : undefined,
      groupKey: row.groupKey,
      postId: row.postId ?? undefined,
      postThumbnail,
      commentId: row.commentId ?? undefined,
      commentText: row.comment?.text ?? null,
      storyId: row.storyId ?? undefined,
      isRead: row.readAt !== null,
      createdAt: row.createdAt.toISOString(),
    };
  }
}
