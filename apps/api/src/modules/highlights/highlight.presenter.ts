import { Injectable } from "@nestjs/common";
import type { Highlight, HighlightDetail } from "@ig/shared";
import type { Prisma } from "../../generated/prisma/client";
import { MediaUrlService } from "../../infra/storage/media-url.service";
import { StoryPresenter, storyInclude, type StoryRow } from "../stories/story.presenter";

export const highlightInclude = {
  coverMedia: { select: { id: true, variants: true } },
  _count: { select: { items: true } },
} satisfies Prisma.HighlightInclude;

export type HighlightRow = Prisma.HighlightGetPayload<{ include: typeof highlightInclude }>;

export const highlightDetailInclude = {
  coverMedia: { select: { id: true, variants: true } },
  _count: { select: { items: true } },
  items: {
    orderBy: { position: "asc" },
    include: {
      story: {
        include: storyInclude,
      },
    },
  },
} satisfies Prisma.HighlightInclude;

export type HighlightDetailRow = Prisma.HighlightGetPayload<{ include: typeof highlightDetailInclude }>;

@Injectable()
export class HighlightPresenter {
  constructor(
    private readonly urls: MediaUrlService,
    private readonly stories: StoryPresenter
  ) {}

  toHighlight(row: HighlightRow): Highlight {
    return {
      id: row.id,
      ownerId: row.ownerId,
      title: row.title,
      coverUrl: row.coverMedia ? this.urls.pick(row.coverMedia.variants, ["640", "320", "1080"]) : null,
      storiesCount: row._count.items,
      createdAt: row.createdAt.toISOString(),
    };
  }

  async toDetail(row: HighlightDetailRow, viewerId: string | null): Promise<HighlightDetail> {
    const stories = await this.stories.present(
      row.items.map((item) => item.story as StoryRow),
      viewerId
    );

    const fallbackCover = stories[0]?.media?.urls["640"] ?? stories[0]?.media?.urls["320"] ?? null;

    return {
      id: row.id,
      ownerId: row.ownerId,
      title: row.title,
      coverUrl: row.coverMedia ? this.urls.pick(row.coverMedia.variants, ["640", "320", "1080"]) : fallbackCover,
      storiesCount: stories.length,
      createdAt: row.createdAt.toISOString(),
      stories,
    };
  }
}
