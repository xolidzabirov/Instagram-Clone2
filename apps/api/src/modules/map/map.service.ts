import { Injectable } from "@nestjs/common";
import type { MapPostMarker, MapPostsQuery } from "@ig/shared";
import { PrismaService } from "../../infra/prisma/prisma.service";
import { MediaUrlService } from "../../infra/storage/media-url.service";
import { publishedPostWhere, visibleAuthorWhere } from "../posts/post-visibility";
import { UserPresenter, userPreviewSelect } from "../users/user.presenter";

@Injectable()
export class MapService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly users: UserPresenter,
    private readonly urls: MediaUrlService
  ) {}

  async getPosts(viewerId: string | null, query: MapPostsQuery): Promise<MapPostMarker[]> {
    const rows = await this.prisma.post.findMany({
      where: {
        ...publishedPostWhere,
        author: visibleAuthorWhere(viewerId),
        location: {
          lat: { gte: query.swLat, lte: query.neLat },
          lng: { gte: query.swLng, lte: query.neLng },
        },
      },
      orderBy: { createdAt: "desc" },
      take: query.limit,
      select: {
        id: true,
        type: true,
        caption: true,
        createdAt: true,
        author: { select: userPreviewSelect },
        location: {
          select: { id: true, name: true, city: true, country: true, lat: true, lng: true },
        },
        media: {
          orderBy: { position: "asc" },
          take: 1,
          include: { media: { select: { variants: true } } },
        },
      },
    });

    return rows.flatMap((row) => {
      if (!row.location) return [];
      const variants = row.media[0]?.media.variants;
      return [
        {
          id: row.id,
          type: row.type,
          thumbnail: variants ? this.urls.pick(variants, ["640", "poster640", "320", "1080", "poster"]) : null,
          caption: row.caption,
          author: this.users.toPreview(row.author),
          location: row.location,
          createdAt: row.createdAt.toISOString(),
        },
      ];
    });
  }
}
