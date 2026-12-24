import type { Comment } from "@ig/shared";

export const mockCommentsByPost: Record<string, Comment[]> = {
  p1: [
    {
      id: "c1",
      postId: "p1",
      parentId: null,
      author: {
        id: "u2",
        username: "travel_world",
        fullName: "Travel World",
        avatar: "https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?w=100",
        isVerified: true,
      },
      text: "Отличная работа! Архитектура FSD просто огонь 🔥",
      likesCount: 12,
      isLiked: false,
      repliesCount: 0,
      isPinned: false,
      isHidden: false,
      canDelete: false,
      canPin: false,
      createdAt: new Date(Date.now() - 1000 * 60 * 30).toISOString(),
    },
    {
      id: "c2",
      postId: "p1",
      parentId: null,
      author: {
        id: "u3",
        username: "sarah_design",
        fullName: "Sarah Designer",
        avatar: "https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=100",
        isVerified: false,
      },
      text: "Интерфейс выглядит очень чисто и быстро работает! 👏",
      likesCount: 5,
      isLiked: true,
      repliesCount: 0,
      isPinned: false,
      isHidden: false,
      canDelete: false,
      canPin: false,
      createdAt: new Date(Date.now() - 1000 * 60 * 20).toISOString(),
    },
  ],
};
