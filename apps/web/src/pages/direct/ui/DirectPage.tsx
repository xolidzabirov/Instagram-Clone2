"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import type { ConversationPreview, UserPreview } from "@ig/shared";
import { useSessionStore } from "@/entities/session";
import { usePostStore } from "@/entities/post";
import {
  ConversationItem,
  MessageBubble,
  NotesBar,
  useAcceptConversationRequest,
  useConversation,
  useConversations,
  useCreateConversation,
  useDirectStore,
  useMarkRead,
  useMessages,
  useRealtimeDirect,
  useSendMessage,
} from "@/entities/direct";
import { useSearch } from "@/features/search";
import { Avatar, Modal, Spinner, toast } from "@/shared/ui";
import { connectSocket } from "@/shared/api";
import {
  ChevronLeftIcon,
  CloseIcon,
  CreateIcon,
  HeartIcon,
  InfoIcon,
  SearchIcon,
  ShareIcon,
} from "@/shared/ui/icons";

export function DirectPage() {
  const router = useRouter();
  const params = useParams();
  const sessionUser = useSessionStore((s) => s.user);
  const openPostDetail = usePostStore((s) => s.openPostDetail);

  const activeIdFromParams = typeof params?.id === "string" ? params.id : null;
  const storeActiveId = useDirectStore((s) => s.activeConversationId);
  const setActiveConversationId = useDirectStore((s) => s.setActiveConversationId);
  const replyingTo = useDirectStore((s) => s.replyingTo);
  const setReplyingTo = useDirectStore((s) => s.setReplyingTo);
  const typingMap = useDirectStore((s) => s.typingMap);

  const activeId = activeIdFromParams || storeActiveId;

  // Realtime listener for direct messages
  useRealtimeDirect(activeId);

  // Folder tabs: "primary" | "requests"
  const [folder, setFolder] = useState<"primary" | "requests">("primary");
  const [filterQuery, setFilterQuery] = useState("");
  const [isNewChatModalOpen, setIsNewChatModalOpen] = useState(false);

  // Conversations list
  const {
    data: convsData,
    isLoading: isLoadingConvs,
    hasNextPage: hasNextConvs,
    fetchNextPage: fetchNextConvs,
    isFetchingNextPage: isFetchingNextConvs,
  } = useConversations(folder);

  const allConversations = useMemo(
    () => convsData?.pages.flatMap((page) => page.items) ?? [],
    [convsData]
  );

  const filteredConversations = useMemo(() => {
    if (!filterQuery.trim()) return allConversations;
    const q = filterQuery.toLowerCase();
    return allConversations.filter((c) => {
      const name = c.title || c.otherParticipant?.fullName || c.otherParticipant?.username || "";
      return name.toLowerCase().includes(q);
    });
  }, [allConversations, filterQuery]);

  // Active conversation detail
  const { data: activeConvDetail } = useConversation(activeId);

  // Active messages list
  const {
    data: messagesData,
    isLoading: isLoadingMessages,
    hasNextPage: hasNextMessages,
    fetchNextPage: fetchNextMessages,
    isFetchingNextPage: isFetchingNextMessages,
  } = useMessages(activeId);

  // Reverse messages for chronological view (older at top, newer at bottom)
  const messages = useMemo(() => {
    const raw = messagesData?.pages.flatMap((p) => p.items) ?? [];
    return [...raw].reverse();
  }, [messagesData]);

  // Mutations
  const sendMessageMutation = useSendMessage();
  const createConvMutation = useCreateConversation();
  const acceptRequestMutation = useAcceptConversationRequest();
  const markReadMutation = useMarkRead();

  // Scroll to bottom & auto read
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const messagesContainerRef = useRef<HTMLDivElement>(null);
  const [inputText, setInputText] = useState("");
  const [showSchedulePicker, setShowSchedulePicker] = useState(false);
  const [scheduledAt, setScheduledAt] = useState("");
  const typingTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  // Mark latest message as read when conversation is open
  useEffect(() => {
    if (!activeId || messages.length === 0) return;
    const lastMsg = messages[messages.length - 1];
    if (lastMsg && lastMsg.senderId !== sessionUser?.id) {
      markReadMutation.mutate({ conversationId: activeId, messageId: lastMsg.id });
    }
  }, [activeId, messages, sessionUser?.id, markReadMutation]);

  // Scroll to bottom on new message
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length, activeId]);

  const handleSelectConversation = (conv: ConversationPreview) => {
    setActiveConversationId(conv.id);
    router.push(`/direct/${conv.id}`);
  };

  const handleBackToList = () => {
    setActiveConversationId(null);
    router.push("/direct");
  };

  const handleInputChange = (text: string) => {
    setInputText(text);

    // Emit typing indicator to socket
    if (!activeId) return;
    const socket = connectSocket();

    socket.emit("typing", { conversationId: activeId, isTyping: true });

    if (typingTimeoutRef.current) {
      clearTimeout(typingTimeoutRef.current);
    }
    typingTimeoutRef.current = setTimeout(() => {
      socket.emit("typing", { conversationId: activeId, isTyping: false });
    }, 2000);
  };

  const handleSendMessage = () => {
    if (!activeId || (!inputText.trim() && !replyingTo)) return;

    const textToSend = inputText.trim();
    const parsedSchedule = scheduledAt ? new Date(scheduledAt) : null;
    const validFutureSchedule =
      parsedSchedule && !Number.isNaN(parsedSchedule.getTime()) && parsedSchedule.getTime() > Date.now()
        ? parsedSchedule.toISOString()
        : undefined;

    setInputText("");
    setScheduledAt("");
    setShowSchedulePicker(false);

    sendMessageMutation.mutate(
      {
        conversationId: activeId,
        body: {
          clientId: `msg_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
          type: "TEXT",
          text: textToSend,
          replyToId: replyingTo?.id,
          scheduledAt: validFutureSchedule,
        },
      },
      {
        onSuccess: () => {
          if (validFutureSchedule) {
            toast("Сообщение запланировано");
          }
        },
      }
    );

    setReplyingTo(null);

    // Stop typing indicator
    const socket = connectSocket();
    socket.emit("typing", { conversationId: activeId, isTyping: false });
  };

  const handleSendHeart = () => {
    if (!activeId) return;
    sendMessageMutation.mutate({
      conversationId: activeId,
      body: {
        clientId: `heart_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        type: "TEXT",
        text: "❤️",
      },
    });
  };

  const handleStartChat = (targetUserId: string) => {
    createConvMutation.mutate(
      { participantIds: [targetUserId] },
      {
        onSuccess: (newConv) => {
          setActiveConversationId(newConv.id);
          router.push(`/direct/${newConv.id}`);
        },
      }
    );
  };

  // Identify current conversation details
  const activeConv =
    allConversations.find((c) => c.id === activeId) || activeConvDetail;
  const otherUser = activeConv?.otherParticipant;
  const title =
    activeConv?.title || otherUser?.fullName || otherUser?.username || "Чат";
  const avatar = activeConv?.avatarUrl || otherUser?.avatar || null;
  const isOnline = Boolean(activeConv?.isOnline);

  const activeTypingUsers = activeId ? typingMap[activeId] ?? [] : [];

  return (
    <div className="flex h-[calc(100vh-60px)] md:h-screen w-full bg-background overflow-hidden">
      {/* ─── Left Column: Conversations List ─── */}
      <div
        className={`w-full md:w-[380px] lg:w-[420px] h-full flex flex-col border-r border-separator shrink-0 ${
          activeId ? "hidden md:flex" : "flex"
        }`}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-separator shrink-0">
          <div className="flex items-center gap-2">
            <span className="text-xl font-bold tracking-tight text-foreground">
              {sessionUser?.username ?? "Сообщения"}
            </span>
          </div>
          <button
            onClick={() => setIsNewChatModalOpen(true)}
            className="p-2 hover:bg-secondary rounded-full transition-colors text-foreground"
            title="Новое сообщение"
          >
            <CreateIcon className="size-6" />
          </button>
        </div>

        {/* Notes Tray */}
        <NotesBar
          currentUserId={sessionUser?.id}
          onSelectUser={(userId) => {
            handleStartChat(userId);
          }}
        />

        {/* Search input */}
        <div className="px-4 py-2 border-b border-separator shrink-0">
          <div className="relative flex items-center bg-secondary rounded-xl px-3 py-1.5">
            <SearchIcon className="size-4 text-muted-foreground mr-2 shrink-0" />
            <input
              type="text"
              value={filterQuery}
              onChange={(e) => setFilterQuery(e.target.value)}
              placeholder="Поиск сообщений..."
              className="w-full bg-transparent text-sm text-foreground placeholder:text-muted-foreground outline-none"
            />
            {filterQuery && (
              <button onClick={() => setFilterQuery("")}>
                <CloseIcon className="size-3.5 text-muted-foreground hover:text-foreground" />
              </button>
            )}
          </div>
        </div>

        {/* Folders (Основные / Запросы) */}
        <div className="flex border-b border-separator text-sm font-semibold shrink-0">
          <button
            onClick={() => setFolder("primary")}
            className={`flex-1 py-3 text-center transition-colors border-b-2 ${
              folder === "primary"
                ? "border-foreground text-foreground"
                : "border-transparent text-muted-foreground hover:text-foreground"
            }`}
          >
            Основные
          </button>
          <button
            onClick={() => setFolder("requests")}
            className={`flex-1 py-3 text-center transition-colors border-b-2 ${
              folder === "requests"
                ? "border-foreground text-foreground"
                : "border-transparent text-muted-foreground hover:text-foreground"
            }`}
          >
            Запросы
          </button>
        </div>

        {/* Conversations Scroll Area */}
        <div className="flex-1 overflow-y-auto divide-y divide-separator/40">
          {isLoadingConvs ? (
            <div className="flex justify-center py-20">
              <Spinner className="size-6 text-muted-foreground" />
            </div>
          ) : filteredConversations.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-20 text-muted-foreground text-sm px-6 text-center">
              <span>{filterQuery ? "Ничего не найдено" : "Сообщений пока нет"}</span>
              {!filterQuery && (
                <button
                  onClick={() => setIsNewChatModalOpen(true)}
                  className="mt-3 text-primary text-xs font-semibold hover:underline"
                >
                  Начать переписку
                </button>
              )}
            </div>
          ) : (
            filteredConversations.map((conv) => (
              <ConversationItem
                key={conv.id}
                conversation={conv}
                isActive={conv.id === activeId}
                currentUserId={sessionUser?.id}
                onClick={() => handleSelectConversation(conv)}
              />
            ))
          )}

          {/* Infinite scroll loader */}
          {hasNextConvs && (
            <div className="p-3 flex justify-center">
              <button
                onClick={() => void fetchNextConvs()}
                disabled={isFetchingNextConvs}
                className="text-xs text-muted-foreground hover:text-foreground font-medium"
              >
                {isFetchingNextConvs ? "Загрузка..." : "Загрузить ещё"}
              </button>
            </div>
          )}
        </div>
      </div>

      {/* ─── Right Column: Chat Thread or Empty State ─── */}
      <div
        className={`flex-1 h-full flex flex-col bg-background ${
          !activeId ? "hidden md:flex" : "flex"
        }`}
      >
        {activeId ? (
          <>
            {/* Chat Top Header */}
            <div className="h-16 px-4 md:px-6 flex items-center justify-between border-b border-separator shrink-0 bg-background/95 backdrop-blur z-10">
              <div className="flex items-center gap-3">
                {/* Mobile Back Button */}
                <button
                  onClick={handleBackToList}
                  className="p-1 hover:bg-secondary rounded-full md:hidden text-foreground"
                >
                  <ChevronLeftIcon className="size-6" />
                </button>

                <div className="relative shrink-0">
                  <Avatar src={avatar ?? null} alt={title} size="md" />
                  {isOnline && (
                    <span className="absolute bottom-0 right-0 size-3 rounded-full bg-emerald-500 border-2 border-background" />
                  )}
                </div>

                <div className="flex flex-col">
                  <span className="text-sm font-semibold text-foreground leading-tight">
                    {title}
                  </span>
                  <span className="text-xs text-muted-foreground">
                    {isOnline ? "В сети" : "Был(а) недавно"}
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={() => {
                    if (otherUser) {
                      router.push(`/${otherUser.username}`);
                    }
                  }}
                  className="p-2 hover:bg-secondary rounded-full text-muted-foreground hover:text-foreground transition-colors"
                  title="Информация"
                >
                  <InfoIcon className="size-5" />
                </button>
              </div>
            </div>

            {/* Request banner if in requests folder */}
            {folder === "requests" && (
              <div className="bg-secondary/70 p-3 flex items-center justify-between border-b border-separator text-xs">
                <span>Этот пользователь отправил вам запрос на переписку.</span>
                <button
                  onClick={() => acceptRequestMutation.mutate(activeId)}
                  className="px-3 py-1 bg-primary text-primary-foreground font-semibold rounded-lg hover:opacity-90"
                >
                  Принять
                </button>
              </div>
            )}

            {/* Messages Scroll Area */}
            <div
              ref={messagesContainerRef}
              className="flex-1 overflow-y-auto px-4 md:px-6 py-4 flex flex-col justify-start"
            >
              {/* Load older messages button / spinner */}
              {hasNextMessages && (
                <div className="w-full flex justify-center py-2 shrink-0">
                  <button
                    onClick={() => void fetchNextMessages()}
                    disabled={isFetchingNextMessages}
                    className="text-xs text-muted-foreground hover:text-foreground py-1 px-3 rounded-full bg-secondary"
                  >
                    {isFetchingNextMessages ? <Spinner className="size-4" /> : "Загрузить ранее"}
                  </button>
                </div>
              )}

              {isLoadingMessages ? (
                <div className="flex justify-center my-auto py-10">
                  <Spinner className="size-6 text-muted-foreground" />
                </div>
              ) : messages.length === 0 ? (
                <div className="flex flex-col items-center justify-center my-auto py-10 text-muted-foreground text-sm text-center">
                  <Avatar src={avatar ?? null} alt={title} size="xl" />
                  <span className="font-semibold text-base text-foreground mt-3">{title}</span>
                  <span className="text-xs mt-1">Отправьте первое сообщение</span>
                </div>
              ) : (
                messages.map((msg) => (
                  <MessageBubble
                    key={msg.id}
                    message={msg}
                    currentUserId={sessionUser?.id}
                    onOpenPost={openPostDetail}
                  />
                ))
              )}

              {/* Typing indicator */}
              {activeTypingUsers.length > 0 && (
                <div className="flex items-center gap-1.5 text-xs text-muted-foreground italic my-1 animate-pulse">
                  <span>Печатает...</span>
                </div>
              )}

              <div ref={messagesEndRef} />
            </div>

            {/* Reply Banner */}
            {replyingTo && (
              <div className="px-4 py-2 bg-secondary/80 border-t border-separator flex items-center justify-between text-xs text-foreground">
                <div className="flex items-center gap-2 truncate">
                  <span className="font-semibold text-muted-foreground">Ответ для:</span>
                  <span className="truncate max-w-[300px]">
                    {replyingTo.text ?? "Сообщение"}
                  </span>
                </div>
                <button
                  onClick={() => setReplyingTo(null)}
                  className="p-1 hover:bg-secondary rounded-full"
                >
                  <CloseIcon className="size-3.5" />
                </button>
              </div>
            )}

            {/* Input Bar */}
            <div className="p-3 md:p-4 border-t border-separator bg-background shrink-0 space-y-2">
              {showSchedulePicker && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-separator bg-secondary/40 px-3 py-2 text-xs">
                  <div className="flex items-center gap-2">
                    <span className="font-medium text-muted-foreground">Отправить позже:</span>
                    <input
                      type="datetime-local"
                      value={scheduledAt}
                      onChange={(e) => setScheduledAt(e.target.value)}
                      className="rounded border border-separator bg-background px-2 py-1 text-xs text-foreground outline-none"
                    />
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        const d = new Date(Date.now() + 5 * 60 * 1000);
                        d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
                        setScheduledAt(d.toISOString().slice(0, 16));
                      }}
                      className="rounded border border-separator px-2 py-0.5 hover:bg-secondary"
                    >
                      +5 мин
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setScheduledAt("");
                        setShowSchedulePicker(false);
                      }}
                      className="rounded px-2 py-0.5 text-muted-foreground hover:text-foreground"
                    >
                      Сбросить
                    </button>
                  </div>
                </div>
              )}

              <div className="flex items-center gap-2 bg-secondary/60 rounded-full px-4 py-2 border border-border/50 focus-within:border-foreground/40 transition-colors">
                <button
                  type="button"
                  onClick={() => setShowSchedulePicker((v) => !v)}
                  className={`p-1 rounded-full transition-colors text-sm ${
                    scheduledAt ? "text-primary font-semibold" : "text-muted-foreground hover:text-foreground"
                  }`}
                  title="Запланировать отправку"
                >
                  🕒
                </button>
                <input
                  type="text"
                  value={inputText}
                  onChange={(e) => handleInputChange(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey) {
                      e.preventDefault();
                      handleSendMessage();
                    }
                  }}
                  placeholder={scheduledAt ? "Сообщение будет отправлено по расписанию..." : "Напишите сообщение..."}
                  className="flex-1 bg-transparent text-sm text-foreground placeholder:text-muted-foreground outline-none"
                />

                {inputText.trim() ? (
                  <button
                    onClick={handleSendMessage}
                    disabled={sendMessageMutation.isPending}
                    className="text-primary font-semibold text-sm hover:opacity-80 transition-opacity p-1"
                  >
                    {scheduledAt ? "Запланировать" : "Отправить"}
                  </button>
                ) : (
                  <button
                    onClick={handleSendHeart}
                    className="p-1 text-rose-500 hover:scale-110 active:scale-90 transition-transform"
                    title="Отправить сердечко"
                  >
                    <HeartIcon filled className="size-5" />
                  </button>
                )}
              </div>
            </div>
          </>
        ) : (
          /* Empty State when no conversation selected */
          <div className="flex-1 flex flex-col items-center justify-center p-8 text-center text-foreground">
            <div className="size-24 rounded-full border-2 border-foreground flex items-center justify-center mb-4">
              <ShareIcon className="size-12 stroke-[1.5]" />
            </div>
            <h2 className="text-xl font-bold tracking-tight mb-2">Ваши сообщения</h2>
            <p className="text-sm text-muted-foreground max-w-sm mb-6">
              Отправляйте личные сообщения и фотографии друзьям или группам в безопасном зашифрованном Direct.
            </p>
            <button
              onClick={() => setIsNewChatModalOpen(true)}
              className="px-5 py-2.5 bg-primary text-primary-foreground text-sm font-semibold rounded-lg hover:opacity-90 transition-opacity"
            >
              Отправить сообщение
            </button>
          </div>
        )}
      </div>

      {/* New Chat Modal */}
      {isNewChatModalOpen && (
        <NewChatDialog
          isOpen={isNewChatModalOpen}
          onClose={() => setIsNewChatModalOpen(false)}
          onSelectUser={(user) => {
            setIsNewChatModalOpen(false);
            handleStartChat(user.id);
          }}
        />
      )}
    </div>
  );
}

interface NewChatDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectUser: (user: UserPreview) => void;
}

function NewChatDialog({ isOpen, onClose, onSelectUser }: NewChatDialogProps) {
  const [query, setQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");

  useEffect(() => {
    const t = setTimeout(() => setDebouncedQuery(query.trim()), 300);
    return () => clearTimeout(t);
  }, [query]);

  const { data: searchResults, isLoading } = useSearch({
    q: debouncedQuery,
    type: "users",
    limit: 20,
  });

  const users = searchResults?.users ?? [];

  return (
    <Modal open={isOpen} onClose={onClose} title="Новое сообщение">
      <div className="flex flex-col h-[400px]">
        {/* Search Input */}
        <div className="flex items-center gap-2 p-3 border-b border-separator">
          <span className="text-sm font-semibold text-foreground shrink-0">Кому:</span>
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Поиск..."
            className="w-full bg-transparent text-sm text-foreground outline-none"
            autoFocus
          />
        </div>

        {/* User Search Results */}
        <div className="flex-1 overflow-y-auto divide-y divide-separator/30 py-2">
          {isLoading ? (
            <div className="flex justify-center py-10">
              <Spinner className="size-6 text-muted-foreground" />
            </div>
          ) : users.length === 0 ? (
            <div className="flex justify-center py-10 text-xs text-muted-foreground">
              {query ? "Пользователи не найдены" : "Введите имя или никнейм пользователя"}
            </div>
          ) : (
            users.map((u) => (
              <button
                key={u.id}
                onClick={() => onSelectUser(u)}
                className="w-full flex items-center gap-3 px-4 py-2.5 text-left hover:bg-secondary/60 transition-colors"
              >
                <Avatar src={u.avatar ?? null} alt={u.username} size="md" />
                <div className="flex flex-col min-w-0">
                  <span className="text-sm font-semibold text-foreground truncate">
                    {u.username}
                  </span>
                  {u.fullName && (
                    <span className="text-xs text-muted-foreground truncate">
                      {u.fullName}
                    </span>
                  )}
                </div>
              </button>
            ))
          )}
        </div>
      </div>
    </Modal>
  );
}
