"use client";

import { useEffect } from "react";
import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
  type InfiniteData,
} from "@tanstack/react-query";
import type {
  AddConversationMembersInput,
  ConversationDetail,
  ConversationPreview,
  CreateConversationInput,
  CreateNoteInput,
  EditMessageInput,
  MessageItem,
  NoteItem,
  Paginated,
  SendMessageInput,
  UpdateConversationInput,
} from "@ig/shared";
import { connectSocket, getAccessToken } from "@/shared/api";
import { directApi } from "./directApi";
import { notesApi } from "./notesApi";
import { useDirectStore } from "../model/useDirectStore";

export const directKeys = {
  all: ["direct"] as const,
  conversations: (folder = "primary") => [...directKeys.all, "conversations", folder] as const,
  detail: (id: string) => [...directKeys.all, "detail", id] as const,
  messages: (id: string) => [...directKeys.all, "messages", id] as const,
  notes: () => [...directKeys.all, "notes"] as const,
};

export function useConversations(folder: "primary" | "general" | "requests" = "primary") {
  return useInfiniteQuery<Paginated<ConversationPreview>>({
    queryKey: directKeys.conversations(folder),
    queryFn: ({ pageParam }) =>
      directApi.list({
        folder,
        cursor: pageParam as string | undefined,
        limit: 20,
      }),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
    staleTime: 30 * 1000,
  });
}

export function useConversation(id: string | null) {
  return useQuery<ConversationDetail>({
    queryKey: directKeys.detail(id ?? ""),
    queryFn: () => directApi.get(id!),
    enabled: Boolean(id),
    staleTime: 60 * 1000,
  });
}

export function useMessages(conversationId: string | null) {
  return useInfiniteQuery<Paginated<MessageItem>>({
    queryKey: directKeys.messages(conversationId ?? ""),
    queryFn: ({ pageParam }) =>
      directApi.messages(conversationId!, {
        cursor: pageParam as string | undefined,
        limit: 30,
      }),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
    enabled: Boolean(conversationId),
    staleTime: 10 * 1000,
  });
}

export function useSendMessage() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ conversationId, body }: { conversationId: string; body: SendMessageInput }) =>
      directApi.send(conversationId, body),
    onSuccess: (sentMessage, variables) => {
      // Invalidate or prepend to messages list
      queryClient.setQueryData<InfiniteData<Paginated<MessageItem>>>(
        directKeys.messages(variables.conversationId),
        (old) => {
          if (!old) return old;
          const firstPage = old.pages[0];
          if (!firstPage) return old;

          // Check if already in list
          if (firstPage.items.some((m) => m.id === sentMessage.id || m.clientId === sentMessage.clientId)) {
            return old;
          }

          return {
            ...old,
            pages: [
              {
                ...firstPage,
                items: [sentMessage, ...firstPage.items],
              },
              ...old.pages.slice(1),
            ],
          };
        }
      );

      // Invalidate conversations list to update lastMessage snippet (keep optimistic scheduled messages in cache)
      const isFutureScheduled =
        Boolean(sentMessage.scheduledAt) && new Date(sentMessage.scheduledAt!).getTime() > Date.now();
      if (!isFutureScheduled) {
        void queryClient.invalidateQueries({ queryKey: ["direct", "conversations"] });
      }
    },
  });
}

export function useCreateConversation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: CreateConversationInput) => directApi.create(body),
    onSuccess: (newConv) => {
      void queryClient.invalidateQueries({ queryKey: directKeys.all });
      return newConv;
    },
  });
}

export function useUpdateConversation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, body }: { id: string; body: UpdateConversationInput }) =>
      directApi.update(id, body),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: directKeys.all });
    },
  });
}

export function useAddConversationMembers() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, body }: { id: string; body: AddConversationMembersInput }) =>
      directApi.addMembers(id, body),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: directKeys.all });
    },
  });
}

export function useLeaveConversation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => directApi.leave(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: directKeys.all });
    },
  });
}

export function useAcceptConversationRequest() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => directApi.accept(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: directKeys.all });
    },
  });
}

export function useEditMessage() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, body }: { id: string; body: EditMessageInput }) =>
      directApi.edit(id, body),
    onSuccess: (updated) => {
      queryClient.setQueryData<InfiniteData<Paginated<MessageItem>>>(
        directKeys.messages(updated.conversationId),
        (old) => {
          if (!old) return old;
          return {
            ...old,
            pages: old.pages.map((page) => ({
              ...page,
              items: page.items.map((m) => (m.id === updated.id ? updated : m)),
            })),
          };
        }
      );
    },
  });
}

export function useDeleteMessage() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => directApi.delete(id),
    onSuccess: (deleted) => {
      queryClient.setQueryData<InfiniteData<Paginated<MessageItem>>>(
        directKeys.messages(deleted.conversationId),
        (old) => {
          if (!old) return old;
          return {
            ...old,
            pages: old.pages.map((page) => ({
              ...page,
              items: page.items.map((m) => (m.id === deleted.id ? deleted : m)),
            })),
          };
        }
      );
    },
  });
}

export function useReactMessage() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, emoji }: { id: string; emoji: string }) =>
      directApi.react(id, emoji),
    onSuccess: (updated) => {
      queryClient.setQueryData<InfiniteData<Paginated<MessageItem>>>(
        directKeys.messages(updated.conversationId),
        (old) => {
          if (!old) return old;
          return {
            ...old,
            pages: old.pages.map((page) => ({
              ...page,
              items: page.items.map((m) => (m.id === updated.id ? updated : m)),
            })),
          };
        }
      );
    },
  });
}

export function useRemoveReaction() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => directApi.removeReaction(id),
    onSuccess: (updated) => {
      queryClient.setQueryData<InfiniteData<Paginated<MessageItem>>>(
        directKeys.messages(updated.conversationId),
        (old) => {
          if (!old) return old;
          return {
            ...old,
            pages: old.pages.map((page) => ({
              ...page,
              items: page.items.map((m) => (m.id === updated.id ? updated : m)),
            })),
          };
        }
      );
    },
  });
}

export function useMarkRead() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ conversationId, messageId }: { conversationId: string; messageId: string }) =>
      directApi.markRead(conversationId, messageId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: directKeys.conversations() });
    },
  });
}

export function useNotes() {
  return useQuery<NoteItem[]>({
    queryKey: directKeys.notes(),
    queryFn: notesApi.list,
    staleTime: 60 * 1000,
  });
}

export function useCreateNote() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: CreateNoteInput) => notesApi.create(body),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: directKeys.notes() });
    },
  });
}

export function useDeleteNote() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id?: string) => notesApi.delete(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: directKeys.notes() });
    },
  });
}

export function useTranslateMessage() {
  return useMutation({
    mutationFn: ({ id, targetLang }: { id: string; targetLang: "ru" | "en" }) =>
      directApi.translate(id, targetLang),
  });
}

export function useRealtimeDirect(activeConversationId: string | null) {
  const queryClient = useQueryClient();
  const setTyping = useDirectStore((s) => s.setTyping);
  const setUserOnline = useDirectStore((s) => s.setUserOnline);

  useEffect(() => {
    const token = getAccessToken();
    if (!token) return;

    const socket = connectSocket();

    if (activeConversationId) {
      socket.emit("conversation:join", { conversationId: activeConversationId });
    }

    const handleNewMessage = (msg: MessageItem) => {
      // Prepend to messages cache
      queryClient.setQueryData<InfiniteData<Paginated<MessageItem>>>(
        directKeys.messages(msg.conversationId),
        (old) => {
          if (!old) return old;
          const firstPage = old.pages[0];
          if (!firstPage) return old;

          if (firstPage.items.some((m) => m.id === msg.id || m.clientId === msg.clientId)) {
            return old;
          }

          return {
            ...old,
            pages: [
              {
                ...firstPage,
                items: [msg, ...firstPage.items],
              },
              ...old.pages.slice(1),
            ],
          };
        }
      );

      // Invalidate conversations list so lastMessage and order updates
      void queryClient.invalidateQueries({ queryKey: directKeys.conversations() });
    };

    const handleMessageUpdated = (msg: MessageItem) => {
      queryClient.setQueryData<InfiniteData<Paginated<MessageItem>>>(
        directKeys.messages(msg.conversationId),
        (old) => {
          if (!old) return old;
          return {
            ...old,
            pages: old.pages.map((page) => ({
              ...page,
              items: page.items.map((m) => (m.id === msg.id ? msg : m)),
            })),
          };
        }
      );
    };

    const handleConversationRead = (payload: { conversationId: string; userId: string; messageId: string }) => {
      void queryClient.invalidateQueries({ queryKey: directKeys.detail(payload.conversationId) });
      void queryClient.invalidateQueries({ queryKey: directKeys.conversations() });
    };

    const handleTyping = (payload: { conversationId: string; userId: string; isTyping: boolean }) => {
      setTyping(payload.conversationId, payload.userId, payload.isTyping);
    };

    const handlePresence = (payload: { userId: string; online: boolean }) => {
      setUserOnline(payload.userId, payload.online);
    };

    socket.on("message:new", handleNewMessage);
    socket.on("message:updated", handleMessageUpdated);
    socket.on("conversation:read", handleConversationRead);
    socket.on("typing", handleTyping);
    socket.on("presence", handlePresence);

    return () => {
      if (activeConversationId) {
        socket.emit("conversation:leave", { conversationId: activeConversationId });
      }
      socket.off("message:new", handleNewMessage);
      socket.off("message:updated", handleMessageUpdated);
      socket.off("conversation:read", handleConversationRead);
      socket.off("typing", handleTyping);
      socket.off("presence", handlePresence);
    };
  }, [activeConversationId, queryClient, setTyping, setUserOnline]);
}
