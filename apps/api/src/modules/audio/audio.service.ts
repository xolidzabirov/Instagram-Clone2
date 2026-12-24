import { Injectable, NotFoundException } from "@nestjs/common";
import type {
  AudioDetail,
  AudioPostsQuery,
  AudioSearchQuery,
  AudioSummary,
  Paginated,
  PostPreview,
} from "@ig/shared";
import type { Prisma } from "../../generated/prisma/client";
import { PrismaService } from "../../infra/prisma/prisma.service";
import { PostPresenter, postPreviewInclude } from "../posts/post.presenter";
import { AudioPresenter, audioInclude } from "./audio.presenter";

@Injectable()
export class AudioService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly presenter: AudioPresenter,
    private readonly posts: PostPresenter
  ) {}

  async getById(id: string): Promise<AudioDetail> {
    const audio = await this.prisma.audio.findUnique({
      where: { id },
      include: audioInclude,
    });

    if (!audio) {
      throw new NotFoundException("Audio not found");
    }

    return this.presenter.presentDetail(audio);
  }

  async search(query: AudioSearchQuery): Promise<AudioSummary[]> {
    const q = query.q.trim();
    if (!q) return [];

    const limit = query.limit ?? 20;

    const rows = await this.prisma.audio.findMany({
      where: {
        OR: [
          { title: { contains: q, mode: "insensitive" } },
          { artist: { contains: q, mode: "insensitive" } },
        ],
      },
      include: audioInclude,
      orderBy: { usesCount: "desc" },
      take: limit,
    });

    return rows.map((r) => this.presenter.present(r));
  }

  async getPosts(
    audioId: string,
    viewerId: string | null,
    query: AudioPostsQuery
  ): Promise<Paginated<PostPreview>> {
    const audio = await this.prisma.audio.findUnique({
      where: { id: audioId },
    });

    if (!audio) {
      throw new NotFoundException("Audio not found");
    }

    const limit = query.limit ?? 24;
    const where: Prisma.PostWhereInput = {
      audioId,
      isArchived: false,
      deletedAt: null,
      author: {
        status: "ACTIVE",
        deletedAt: null,
      },
    };

    if (viewerId) {
      where.author!.blocking = { none: { blockedId: viewerId } };
      where.author!.blockedBy = { none: { blockerId: viewerId } };
    }

    if (query.cursor) {
      const cursorPost = await this.prisma.post.findUnique({
        where: { id: query.cursor },
        select: { createdAt: true },
      });
      if (cursorPost) {
        where.createdAt = { lt: cursorPost.createdAt };
      }
    }

    const rows = await this.prisma.post.findMany({
      where,
      orderBy: [{ viewsCount: "desc" }, { createdAt: "desc" }],
      take: limit + 1,
      include: postPreviewInclude,
    });

    const hasNext = rows.length > limit;
    const items = hasNext ? rows.slice(0, limit) : rows;
    const nextCursor = hasNext ? items[items.length - 1].id : null;

    return {
      items: items.map((p) => this.posts.toPreview(p, viewerId)),
      nextCursor,
    };
  }
}
