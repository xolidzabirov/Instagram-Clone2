import { HttpStatus, Injectable } from "@nestjs/common";
import type { HashtagPostsQuery, HashtagSummary, Paginated, PostPreview } from "@ig/shared";
import type { Prisma } from "../../generated/prisma/client";
import { AppError } from "../../common/errors/app-error";
import { decodeCursor, encodeCursor } from "../../common/pagination/cursor";
import { PrismaService } from "../../infra/prisma/prisma.service";
import { PostPresenter, postPreviewInclude } from "../posts/post.presenter";
import { publishedPostWhere, visibleAuthorWhere } from "../posts/post-visibility";

@Injectable()
export class HashtagsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly presenter: PostPresenter
  ) {}

  clean(raw: string): string {
    return raw.trim().replace(/^#+/, "").toLowerCase();
  }

  async getByName(rawName: string): Promise<HashtagSummary> {
    const name = this.clean(rawName);
    const hashtag = await this.prisma.hashtag.findUnique({
      where: { name },
      select: { id: true, name: true, postsCount: true },
    });

    if (!hashtag) {
      throw new AppError("HASHTAG_NOT_FOUND", `Hashtag #${name} not found`, HttpStatus.NOT_FOUND);
    }

    return hashtag;
  }

  async getPosts(
    rawName: string,
    viewerId: string | null,
    query: HashtagPostsQuery
  ): Promise<Paginated<PostPreview>> {
    const name = this.clean(rawName);
    const limit = query.limit ?? 24;
    const cursor = decodeCursor(query.cursor);

    const where: Prisma.PostWhereInput = {
      ...publishedPostWhere,
      author: visibleAuthorWhere(viewerId),
      hashtags: {
        some: {
          hashtag: { name },
        },
      },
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
