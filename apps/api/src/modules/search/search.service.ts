import { Injectable } from "@nestjs/common";
import type {
  CreateSearchHistoryInput,
  HashtagSummary,
  LocationSummary,
  SearchHistoryItem,
  SearchQuery,
  SearchResult,
  UserPreview,
} from "@ig/shared";
import type { Prisma } from "../../generated/prisma/client";
import { PrismaService } from "../../infra/prisma/prisma.service";
import { UserPresenter, userPreviewSelect } from "../users/user.presenter";

@Injectable()
export class SearchService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly users: UserPresenter
  ) {}

  async search(viewerId: string | null, query: SearchQuery): Promise<SearchResult> {
    const q = query.q.trim();
    if (!q) {
      return { users: [], hashtags: [], locations: [] };
    }

    const type = query.type;
    const limit = query.limit ?? 20;

    const [users, hashtags, locations] = await Promise.all([
      type === "all" || type === "users" ? this.searchUsers(viewerId, q, limit) : Promise.resolve([]),
      type === "all" || type === "hashtags" ? this.searchHashtags(q, limit) : Promise.resolve([]),
      type === "all" || type === "locations" ? this.searchLocations(q, limit) : Promise.resolve([]),
    ]);

    return { users, hashtags, locations };
  }

  private async searchUsers(viewerId: string | null, rawQ: string, limit: number): Promise<UserPreview[]> {
    const q = rawQ.startsWith("@") ? rawQ.slice(1) : rawQ;
    if (!q) return [];

    const where: Prisma.UserWhereInput = {
      status: "ACTIVE",
      deletedAt: null,
      OR: [
        { username: { contains: q, mode: "insensitive" } },
        { fullName: { contains: q, mode: "insensitive" } },
      ],
    };

    if (viewerId) {
      where.blocking = { none: { blockedId: viewerId } };
      where.blockedBy = { none: { blockerId: viewerId } };
    }

    const rows = await this.prisma.user.findMany({
      where,
      select: {
        ...userPreviewSelect,
        followersCount: true,
      },
      take: 40,
    });

    const userIds = rows.map((r) => r.id);
    let followedIds = new Set<string>();
    if (viewerId && userIds.length > 0) {
      const follows = await this.prisma.follow.findMany({
        where: { followerId: viewerId, followingId: { in: userIds }, status: "ACCEPTED" },
        select: { followingId: true },
      });
      followedIds = new Set(follows.map((f) => f.followingId));
    }

    // Rank: followed users first, then exact matches, then verified, then by followers count
    const qLower = q.toLowerCase();
    const ranked = rows.sort((a, b) => {
      const aFollowed = followedIds.has(a.id) ? 1 : 0;
      const bFollowed = followedIds.has(b.id) ? 1 : 0;
      if (aFollowed !== bFollowed) return bFollowed - aFollowed;

      const aExact = a.username.toLowerCase() === qLower ? 1 : 0;
      const bExact = b.username.toLowerCase() === qLower ? 1 : 0;
      if (aExact !== bExact) return bExact - aExact;

      const aStarts = a.username.toLowerCase().startsWith(qLower) ? 1 : 0;
      const bStarts = b.username.toLowerCase().startsWith(qLower) ? 1 : 0;
      if (aStarts !== bStarts) return bStarts - aStarts;

      if (a.isVerified !== b.isVerified) return a.isVerified ? -1 : 1;
      return b.followersCount - a.followersCount;
    });

    return ranked.slice(0, limit).map((u) => this.users.toPreview(u));
  }

  private async searchHashtags(rawQ: string, limit: number): Promise<HashtagSummary[]> {
    const q = rawQ.startsWith("#") ? rawQ.slice(1).toLowerCase() : rawQ.toLowerCase();
    if (!q) return [];

    const rows = await this.prisma.hashtag.findMany({
      where: {
        name: { contains: q, mode: "insensitive" },
      },
      orderBy: { postsCount: "desc" },
      take: limit,
      select: { id: true, name: true, postsCount: true },
    });

    return rows;
  }

  private async searchLocations(q: string, limit: number): Promise<LocationSummary[]> {
    if (!q) return [];

    const rows = await this.prisma.location.findMany({
      where: {
        OR: [
          { name: { contains: q, mode: "insensitive" } },
          { city: { contains: q, mode: "insensitive" } },
          { address: { contains: q, mode: "insensitive" } },
        ],
      },
      orderBy: { postsCount: "desc" },
      take: limit,
      select: { id: true, name: true, city: true, country: true },
    });

    return rows;
  }

  async getHistory(userId: string): Promise<SearchHistoryItem[]> {
    const entries = await this.prisma.searchHistory.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
      take: 20,
    });

    if (entries.length === 0) return [];

    const userIds = entries.filter((e) => e.type === "USER" && e.targetId).map((e) => e.targetId!);
    const hashtagIds = entries.filter((e) => e.type === "HASHTAG" && e.targetId).map((e) => e.targetId!);
    const locationIds = entries.filter((e) => e.type === "LOCATION" && e.targetId).map((e) => e.targetId!);

    const [users, hashtags, locations] = await Promise.all([
      userIds.length > 0
        ? this.prisma.user.findMany({ where: { id: { in: userIds } }, select: userPreviewSelect })
        : [],
      hashtagIds.length > 0
        ? this.prisma.hashtag.findMany({ where: { id: { in: hashtagIds } }, select: { id: true, name: true, postsCount: true } })
        : [],
      locationIds.length > 0
        ? this.prisma.location.findMany({ where: { id: { in: locationIds } }, select: { id: true, name: true, city: true, country: true } })
        : [],
    ]);

    const userMap = new Map(users.map((u) => [u.id, this.users.toPreview(u)]));
    const hashtagMap = new Map(hashtags.map((h) => [h.id, h]));
    const locationMap = new Map(locations.map((l) => [l.id, l]));

    return entries.map((e) => ({
      id: e.id,
      type: e.type,
      query: e.query,
      targetUser: e.targetId ? userMap.get(e.targetId) ?? null : null,
      targetHashtag: e.targetId ? hashtagMap.get(e.targetId) ?? null : null,
      targetLocation: e.targetId ? locationMap.get(e.targetId) ?? null : null,
      createdAt: e.createdAt.toISOString(),
    }));
  }

  async addHistory(userId: string, body: CreateSearchHistoryInput): Promise<SearchHistoryItem> {
    const existing = await this.prisma.searchHistory.findFirst({
      where: {
        userId,
        type: body.type,
        targetId: body.targetId ?? null,
        query: body.query ?? null,
      },
    });

    let entry;
    if (existing) {
      entry = await this.prisma.searchHistory.update({
        where: { id: existing.id },
        data: { createdAt: new Date() },
      });
    } else {
      entry = await this.prisma.searchHistory.create({
        data: {
          userId,
          type: body.type,
          targetId: body.targetId ?? null,
          query: body.query ?? null,
        },
      });
    }

    let targetUser = null;
    let targetHashtag = null;
    let targetLocation = null;

    if (entry.targetId) {
      if (entry.type === "USER") {
        const u = await this.prisma.user.findUnique({ where: { id: entry.targetId }, select: userPreviewSelect });
        if (u) targetUser = this.users.toPreview(u);
      } else if (entry.type === "HASHTAG") {
        targetHashtag = await this.prisma.hashtag.findUnique({
          where: { id: entry.targetId },
          select: { id: true, name: true, postsCount: true },
        });
      } else if (entry.type === "LOCATION") {
        targetLocation = await this.prisma.location.findUnique({
          where: { id: entry.targetId },
          select: { id: true, name: true, city: true, country: true },
        });
      }
    }

    return {
      id: entry.id,
      type: entry.type,
      query: entry.query,
      targetUser,
      targetHashtag,
      targetLocation,
      createdAt: entry.createdAt.toISOString(),
    };
  }

  async removeHistory(userId: string, id: string): Promise<void> {
    await this.prisma.searchHistory.deleteMany({
      where: { id, userId },
    });
  }

  async clearHistory(userId: string): Promise<void> {
    await this.prisma.searchHistory.deleteMany({
      where: { userId },
    });
  }
}
