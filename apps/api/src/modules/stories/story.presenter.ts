import { Injectable } from "@nestjs/common";
import type { Story, StoryMediaItem, StorySticker } from "@ig/shared";
import type { Prisma } from "../../generated/prisma/client";
import { PrismaService } from "../../infra/prisma/prisma.service";
import { MediaUrlService } from "../../infra/storage/media-url.service";
import { UserPresenter, userPreviewSelect } from "../users/user.presenter";

export const storyInclude = {
  author: { select: userPreviewSelect },
  media: {
    select: { id: true, type: true, width: true, height: true, durationMs: true, blurhash: true, variants: true },
  },
} satisfies Prisma.StoryInclude;

export type StoryRow = Prisma.StoryGetPayload<{ include: typeof storyInclude }>;

@Injectable()
export class StoryPresenter {
  constructor(
    private readonly prisma: PrismaService,
    private readonly users: UserPresenter,
    private readonly urls: MediaUrlService
  ) {}

  async present(stories: StoryRow[], viewerId: string | null): Promise<Story[]> {
    const ids = stories.map((s) => s.id);
    const views =
      viewerId && ids.length > 0
        ? new Map(
            (
              await this.prisma.storyView.findMany({
                where: { viewerId, storyId: { in: ids } },
                select: { storyId: true, reaction: true },
              })
            ).map((v) => [v.storyId, v.reaction])
          )
        : new Map<string, string | null>();

    return stories.map((s) => {
      const isAuthor = viewerId === s.authorId;
      const view = views.get(s.id);
      const variants = (s.media.variants ?? {}) as Record<string, string>;
      const urls: Record<string, string> = {};
      for (const [k, v] of Object.entries(variants)) {
        urls[k] = this.urls.resolve(v);
      }

      const media: StoryMediaItem = {
        id: s.media.id,
        type: s.media.type as "IMAGE" | "VIDEO",
        width: s.media.width,
        height: s.media.height,
        durationMs: s.media.durationMs,
        blurhash: s.media.blurhash,
        urls,
      };

      return {
        id: s.id,
        authorId: s.authorId,
        author: this.users.toPreview(s.author),
        media,
        audience: s.audience as "ALL" | "CLOSE_FRIENDS",
        stickers: ((s.stickers as unknown) ?? []) as StorySticker[],
        durationMs: s.durationMs,
        viewsCount: s.viewsCount,
        isViewed: views.has(s.id),
        reaction: view ?? null,
        isCloseFriends: s.audience === "CLOSE_FRIENDS",
        canDelete: isAuthor,
        createdAt: s.createdAt.toISOString(),
        expiresAt: s.expiresAt.toISOString(),
      };
    });
  }
}
