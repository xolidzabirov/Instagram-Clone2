import { HttpStatus, Injectable } from "@nestjs/common";
import type {
  CreateLocationInput,
  LocationDetail,
  LocationPostsQuery,
  LocationSearchQuery,
  LocationSummary,
  Paginated,
  PostPreview,
} from "@ig/shared";
import type { Prisma } from "../../generated/prisma/client";
import { v7 as uuidv7 } from "uuid";
import { AppError } from "../../common/errors/app-error";
import { decodeCursor, encodeCursor } from "../../common/pagination/cursor";
import { PrismaService } from "../../infra/prisma/prisma.service";
import { PostPresenter, postPreviewInclude } from "../posts/post.presenter";
import { publishedPostWhere, visibleAuthorWhere } from "../posts/post-visibility";

@Injectable()
export class LocationsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly presenter: PostPresenter
  ) {}

  async search(query: LocationSearchQuery): Promise<LocationSummary[]> {
    const q = query.q.trim();

    return this.prisma.location.findMany({
      where: q
        ? {
            OR: [
              { name: { contains: q, mode: "insensitive" } },
              { city: { contains: q, mode: "insensitive" } },
              { address: { contains: q, mode: "insensitive" } },
            ],
          }
        : undefined,
      orderBy: { postsCount: "desc" },
      take: query.limit ?? 10,
      select: { id: true, name: true, city: true, country: true, lat: true, lng: true },
    });
  }

  async create(input: CreateLocationInput): Promise<LocationSummary> {
    const existing = await this.prisma.location.findFirst({
      where: { name: { equals: input.name, mode: "insensitive" } },
      select: { id: true, name: true, city: true, country: true, lat: true, lng: true },
    });
    if (existing) return existing;

    return this.prisma.location.create({
      data: {
        id: uuidv7(),
        name: input.name,
        city: input.city ?? null,
        country: input.country ?? null,
        lat: input.lat,
        lng: input.lng,
      },
      select: { id: true, name: true, city: true, country: true, lat: true, lng: true },
    });
  }

  async getById(id: string): Promise<LocationDetail> {
    const location = await this.prisma.location.findUnique({
      where: { id },
    });

    if (!location) {
      throw new AppError("LOCATION_NOT_FOUND", "Location not found", HttpStatus.NOT_FOUND);
    }

    return {
      id: location.id,
      name: location.name,
      address: location.address,
      city: location.city,
      country: location.country,
      lat: location.lat,
      lng: location.lng,
      postsCount: location.postsCount,
    };
  }

  async getPosts(
    locationId: string,
    viewerId: string | null,
    query: LocationPostsQuery
  ): Promise<Paginated<PostPreview>> {
    await this.getById(locationId);

    const limit = query.limit ?? 24;
    const cursor = decodeCursor(query.cursor);

    const where: Prisma.PostWhereInput = {
      ...publishedPostWhere,
      author: visibleAuthorWhere(viewerId),
      locationId,
    };

    if (cursor) {
      where.OR = [
        { createdAt: { lt: cursor.createdAt } },
        { createdAt: cursor.createdAt, id: { lt: cursor.id } },
      ];
    }

    const orderBy: Prisma.PostOrderByWithRelationInput[] =
      query.sort === "top"
        ? [{ score: "desc" }, { createdAt: "desc" }, { id: "desc" }]
        : [{ createdAt: "desc" }, { id: "desc" }];

    const rows = await this.prisma.post.findMany({
      where,
      include: postPreviewInclude,
      orderBy,
      take: limit + 1,
    });

    const hasNext = rows.length > limit;
    const slice = hasNext ? rows.slice(0, limit) : rows;
    const items = slice.map((p) => this.presenter.toPreview(p, viewerId));
    const nextCursor = hasNext && slice.length > 0 ? encodeCursor(slice[slice.length - 1]) : null;

    return { items, nextCursor };
  }
}
