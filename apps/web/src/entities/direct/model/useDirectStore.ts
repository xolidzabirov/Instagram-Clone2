import { create } from "zustand";
import type { MessageItem } from "@ig/shared";

interface DirectState {
  activeConversationId: string | null;
  replyingTo: MessageItem | null;
  typingMap: Record<string, string[]>;
  onlineUserIds: string[];
  setActiveConversationId: (id: string | null) => void;
  setReplyingTo: (msg: MessageItem | null) => void;
  setTyping: (conversationId: string, username: string, isTyping: boolean) => void;
  setUserOnline: (userId: string, isOnline: boolean) => void;
}

export const useDirectStore = create<DirectState>((set) => ({
  activeConversationId: null,
  replyingTo: null,
  typingMap: {},
  onlineUserIds: [],

  setActiveConversationId: (id) => set({ activeConversationId: id, replyingTo: null }),
  setReplyingTo: (msg) => set({ replyingTo: msg }),

  setTyping: (conversationId, username, isTyping) =>
    set((state) => {
      const current = state.typingMap[conversationId] ?? [];
      const updated = isTyping
        ? [...new Set([...current, username])]
        : current.filter((u) => u !== username);
      return {
        typingMap: {
          ...state.typingMap,
          [conversationId]: updated,
        },
      };
    }),

  setUserOnline: (userId, isOnline) =>
    set((state) => {
      const current = state.onlineUserIds;
      const updated = isOnline
        ? [...new Set([...current, userId])]
        : current.filter((id) => id !== userId);
      return { onlineUserIds: updated };
    }),
}));
