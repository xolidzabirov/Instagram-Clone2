import type { PrismaService } from "../../infra/prisma/prisma.service";

/** Counts total unread direct messages across all ACTIVE conversations for a user. */
export async function countUnreadMessagesForUser(prisma: PrismaService, userId: string): Promise<number> {
  const members = await prisma.conversationMember.findMany({
    where: { userId, status: "ACTIVE" },
    include: {
      lastReadMessage: { select: { createdAt: true } },
    },
  });

  if (members.length === 0) return 0;

  const counts = await Promise.all(
    members.map((m) =>
      prisma.message.count({
        where: {
          conversationId: m.conversationId,
          senderId: { not: userId },
          createdAt: { gt: m.lastReadMessage?.createdAt ?? m.joinedAt },
          deletedAt: null,
        },
      })
    )
  );

  return counts.reduce((sum, n) => sum + n, 0);
}
