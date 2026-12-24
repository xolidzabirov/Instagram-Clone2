import { Injectable } from "@nestjs/common";
import type { AudioDetail, AudioSummary } from "@ig/shared";
import type { Prisma } from "../../generated/prisma/client";
import { MediaUrlService } from "../../infra/storage/media-url.service";

export const audioInclude = {
  media: { select: { variants: true, durationMs: true } },
} satisfies Prisma.AudioInclude;

export type AudioRow = Prisma.AudioGetPayload<{ include: typeof audioInclude }>;

@Injectable()
export class AudioPresenter {
  constructor(private readonly urls: MediaUrlService) {}

  present(audio: AudioRow): AudioSummary {
    const variants = (audio.media.variants ?? {}) as Record<string, string>;
    return {
      id: audio.id,
      title: audio.title,
      artist: audio.artist,
      audioUrl: this.urls.pick(variants, ["audio", "mp4", "original"]),
      coverUrl: this.urls.pick(variants, ["320", "poster", "original"]),
      durationMs: audio.media.durationMs,
      usesCount: audio.usesCount,
      originalPostId: audio.originalPostId,
    };
  }

  presentDetail(audio: AudioRow): AudioDetail {
    const summary = this.present(audio);
    return {
      ...summary,
      createdAt: audio.createdAt.toISOString(),
    };
  }
}
