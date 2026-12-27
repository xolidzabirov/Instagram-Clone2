"use client";

import { create } from "zustand";

interface PostModalState {
  selectedPostId: string | null;
  openPostDetail: (postId: string) => void;
  closePostDetail: () => void;
}

/** UI modal state for opening a post detail dialog anywhere outside intercepting routes. */
export const usePostStore = create<PostModalState>((set) => ({
  selectedPostId: null,
  openPostDetail: (postId) => set({ selectedPostId: postId }),
  closePostDetail: () => set({ selectedPostId: null }),
}));
