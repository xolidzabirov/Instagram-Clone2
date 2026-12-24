"use client";

import { create } from "zustand";
import type { Comment, UserPreview } from "@ig/shared";
import { mockCommentsByPost } from "./mocks";

interface CommentState {
  commentsByPost: Record<string, Comment[]>;
  addComment: (postId: string, text: string, author: UserPreview, parentId?: string | null) => void;
  toggleCommentLike: (commentId: string, postId: string) => void;
}

export const useCommentStore = create<CommentState>((set) => ({
  commentsByPost: mockCommentsByPost,

  addComment: (postId, text, author, parentId = null) => {
    const newComment: Comment = {
      id: `comment_${Date.now()}`,
      postId,
      parentId,
      author,
      text: text.trim(),
      likesCount: 0,
      isLiked: false,
      repliesCount: 0,
      isPinned: false,
      isHidden: false,
      canDelete: true,
      canPin: false,
      createdAt: new Date().toISOString(),
    };

    set((state) => ({
      commentsByPost: {
        ...state.commentsByPost,
        [postId]: [...(state.commentsByPost[postId] || []), newComment],
      },
    }));
  },

  toggleCommentLike: (commentId, postId) => {
    set((state) => ({
      commentsByPost: {
        ...state.commentsByPost,
        [postId]: (state.commentsByPost[postId] || []).map((c) =>
          c.id === commentId
            ? {
                ...c,
                isLiked: !c.isLiked,
                likesCount: c.isLiked ? c.likesCount - 1 : c.likesCount + 1,
              }
            : c
        ),
      },
    }));
  },
}));
