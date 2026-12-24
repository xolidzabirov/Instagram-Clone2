import { Injectable, NotFoundException } from "@nestjs/common";
import type { CreateNoteInput, NoteItem } from "@ig/shared";
import { PrismaService } from "../../infra/prisma/prisma.service";
import { UserPresenter, userPreviewSelect } from "../users/user.presenter";

@Injectable()
export class NotesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly users: UserPresenter
  ) {}

  async getNotes(viewerId: string): Promise<NoteItem[]> {
    const now = new Date();

    // 1. Get IDs of users the viewer follows
    const following = await this.prisma.follow.findMany({
      where: { followerId: viewerId },
      select: { followingId: true },
    });
    const followingIds = following.map((f) => f.followingId);

    // 2. Mutual followers: users who follow viewer back
    const mutuals = await this.prisma.follow.findMany({
      where: {
        followerId: { in: followingIds },
        followingId: viewerId,
      },
      select: { followerId: true },
    });
    const mutualIds = new Set(mutuals.map((m) => m.followerId));

    // 3. Close friends list: who has viewer in their close friends
    const closeFriendsOf = await this.prisma.closeFriend.findMany({
      where: { friendId: viewerId },
      select: { ownerId: true },
    });
    const closeFriendAuthors = new Set(closeFriendsOf.map((cf) => cf.ownerId));

    // 4. Query all non-expired notes from viewer or followed users
    const notes = await this.prisma.note.findMany({
      where: {
        expiresAt: { gt: now },
        OR: [
          { authorId: viewerId },
          { authorId: { in: followingIds } },
        ],
      },
      include: {
        author: { select: userPreviewSelect },
      },
      orderBy: { createdAt: "desc" },
    });

    // 5. Filter by audience
    const visibleNotes = notes.filter((n) => {
      if (n.authorId === viewerId) return true;
      if (n.audience === "MUTUAL_FOLLOWERS") {
        return mutualIds.has(n.authorId);
      }
      if (n.audience === "CLOSE_FRIENDS") {
        return closeFriendAuthors.has(n.authorId);
      }
      return false;
    });

    return visibleNotes.map((n) => ({
      id: n.id,
      authorId: n.authorId,
      author: this.users.toPreview(n.author),
      text: n.text,
      audience: n.audience as "MUTUAL_FOLLOWERS" | "CLOSE_FRIENDS",
      expiresAt: n.expiresAt.toISOString(),
      createdAt: n.createdAt.toISOString(),
    }));
  }

  async createNote(authorId: string, input: CreateNoteInput): Promise<NoteItem> {
    const now = new Date();
    const expiresAt = new Date(now.getTime() + 24 * 60 * 60 * 1000);

    // Remove existing notes for this user
    await this.prisma.note.deleteMany({
      where: { authorId },
    });

    const note = await this.prisma.note.create({
      data: {
        authorId,
        text: input.text,
        audience: input.audience ?? "MUTUAL_FOLLOWERS",
        expiresAt,
      },
      include: {
        author: { select: userPreviewSelect },
      },
    });

    return {
      id: note.id,
      authorId: note.authorId,
      author: this.users.toPreview(note.author),
      text: note.text,
      audience: note.audience as "MUTUAL_FOLLOWERS" | "CLOSE_FRIENDS",
      expiresAt: note.expiresAt.toISOString(),
      createdAt: note.createdAt.toISOString(),
    };
  }

  async deleteNote(authorId: string, noteId?: string): Promise<void> {
    if (noteId) {
      const note = await this.prisma.note.findUnique({
        where: { id: noteId },
      });
      if (!note || note.authorId !== authorId) {
        throw new NotFoundException("Note not found");
      }
      await this.prisma.note.delete({ where: { id: noteId } });
    } else {
      await this.prisma.note.deleteMany({
        where: { authorId },
      });
    }
  }
}
