"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import Image from "next/image";
import { useQueryClient } from "@tanstack/react-query";
import type { Story, UserPreview } from "@ig/shared";
import {
  storyApi,
  storyKeys,
  useStoryViewerStore,
} from "@/entities/story";
import { useSessionStore } from "@/entities/session";
import { DEFAULT_AVATAR } from "@/shared/config";
import {
  CloseIcon,
  EyeIcon,
  HeartIcon,
  ShareIcon,
} from "@/shared/ui/icons";
import { Spinner } from "@/shared/ui";
import { FaHeart } from "react-icons/fa";
import { FiPause, FiPlay, FiStar, FiTrash2 } from "react-icons/fi";
import { StoryViewersModal } from "./StoryViewersModal";

const EMOJI_REACTIONS = ["❤️", "😂", "😮", "😢", "👏", "🔥"];

export function StoryViewerModal() {
  const isOpen = useStoryViewerStore((s) => s.isOpen);
  const context = useStoryViewerStore((s) => s.context);
  const nextSlide = useStoryViewerStore((s) => s.nextSlide);
  const setCurrentStories = useStoryViewerStore((s) => s.setCurrentStories);
  const closeViewer = useStoryViewerStore((s) => s.closeViewer);

  // If in user mode and currentStories is empty (navigated to another user), fetch them
  useEffect(() => {
    if (!isOpen || !context || context.mode !== "user") return;
    if (context.currentStories.length > 0) return;

    const targetUser = context.userQueue[context.currentUserIndex]?.user;
    if (!targetUser) return;

    let active = true;
    storyApi
      .userStories(targetUser.id)
      .then((stories) => {
        if (!active) return;
        if (stories.length === 0) {
          nextSlide();
        } else {
          setCurrentStories(stories);
        }
      })
      .catch(() => {
        if (active) nextSlide();
      });

    return () => {
      active = false;
    };
  }, [isOpen, context, nextSlide, setCurrentStories]);

  if (!isOpen || !context) return null;

  const currentUser: UserPreview | null =
    context.mode === "user"
      ? context.userQueue[context.currentUserIndex]?.user ?? null
      : context.highlight
      ? {
          id: context.highlight.ownerId,
          username: context.highlight.title,
          fullName: "",
          avatar: context.highlight.coverUrl,
          isVerified: false,
        }
      : null;

  const currentStories = context.currentStories;
  const currentStoryIndex = context.currentStoryIndex;
  const currentStory = currentStories[currentStoryIndex];

  if (!currentUser) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/95 backdrop-blur-md select-none">
      {/* Top Close Button */}
      <button
        type="button"
        onClick={closeViewer}
        className="absolute top-4 right-5 text-white/80 hover:text-white p-2 z-50 transition-colors"
        aria-label="Закрыть"
      >
        <CloseIcon className="size-7" />
      </button>

      {/* Main Container */}
      <div className="relative w-full max-w-[420px] h-[92vh] max-h-[820px] bg-zinc-950 rounded-2xl overflow-hidden shadow-2xl flex flex-col justify-between border border-zinc-800">
        {!currentStory ? (
          <div className="flex-1 flex items-center justify-center">
            <Spinner className="size-8 text-white" />
          </div>
        ) : (
          <StoryPlayerContent
            key={currentStory.id}
            currentUser={currentUser}
            currentStory={currentStory}
            currentStories={currentStories}
            currentStoryIndex={currentStoryIndex}
          />
        )}
      </div>
    </div>
  );
}

interface StoryPlayerContentProps {
  currentUser: UserPreview;
  currentStory: Story;
  currentStories: Story[];
  currentStoryIndex: number;
}

function StoryPlayerContent({
  currentUser,
  currentStory,
  currentStories,
  currentStoryIndex,
}: StoryPlayerContentProps) {
  const queryClient = useQueryClient();
  const sessionUser = useSessionStore((s) => s.user);

  const {
    isPaused,
    viewersModalOpen,
    setPaused,
    setViewersModalOpen,
    closeViewer,
    nextSlide,
    prevSlide,
    removeCurrentStory,
  } = useStoryViewerStore();

  const [progress, setProgress] = useState(0);
  const [replyText, setReplyText] = useState("");
  const [showHeartBurst, setShowHeartBurst] = useState(false);
  const [isReplying, setIsReplying] = useState(false);
  const [activeReaction, setActiveReaction] = useState<string | null>(currentStory.reaction);

  const videoRef = useRef<HTMLVideoElement>(null);

  // Mark story as viewed on display
  useEffect(() => {
    if (currentStory.isViewed) return;
    storyApi
      .view(currentStory.id)
      .then(() => {
        void queryClient.invalidateQueries({ queryKey: storyKeys.tray() });
      })
      .catch(() => {});
  }, [currentStory.id, currentStory.isViewed, queryClient]);

  // Auto-progress timer
  useEffect(() => {
    if (isPaused || viewersModalOpen || isReplying) return;

    const duration = currentStory.durationMs || 5000;
    const intervalMs = 50;
    const increment = (intervalMs / duration) * 100;

    const timer = setInterval(() => {
      setProgress((prev) => {
        const next = prev + increment;
        if (next >= 100) {
          clearInterval(timer);
          setTimeout(() => nextSlide(), 0);
          return 100;
        }
        return next;
      });
    }, intervalMs);

    return () => clearInterval(timer);
  }, [
    currentStory.durationMs,
    isPaused,
    viewersModalOpen,
    isReplying,
    nextSlide,
  ]);

  // Keyboard navigation
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (viewersModalOpen || isReplying) return;

      if (e.key === "Escape") closeViewer();
      if (e.key === "ArrowRight") nextSlide();
      if (e.key === "ArrowLeft") prevSlide();
      if (e.key === " ") {
        e.preventDefault();
        setPaused(!isPaused);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [closeViewer, nextSlide, prevSlide, isPaused, setPaused, viewersModalOpen, isReplying]);

  const isMe = Boolean(sessionUser && sessionUser.id === currentStory.authorId);

  const handleSendReaction = async (emoji: string) => {
    setActiveReaction(emoji);
    setShowHeartBurst(true);
    setTimeout(() => setShowHeartBurst(false), 800);

    try {
      await storyApi.react(currentStory.id, { emoji });
    } catch {}
  };

  const handleSendReply = async (e: FormEvent) => {
    e.preventDefault();
    if (!replyText.trim()) return;

    const text = replyText.trim();
    setReplyText("");
    setIsReplying(false);
    setShowHeartBurst(true);
    setTimeout(() => setShowHeartBurst(false), 800);

    try {
      await storyApi.reply(currentStory.id, { text });
    } catch {}
  };

  const handleDeleteStory = async () => {
    if (!confirm("Удалить эту историю?")) return;

    try {
      await storyApi.remove(currentStory.id);
      removeCurrentStory(currentStory.id);
      void queryClient.invalidateQueries({ queryKey: storyKeys.all });
    } catch {}
  };

  const mediaUrl =
    currentStory.media?.urls?.["1080"] ??
    currentStory.media?.urls?.["640"] ??
    currentStory.media?.urls?.["mp4"] ??
    "";
  const isVideo = currentStory.media?.type === "VIDEO";

  return (
    <>
      {/* Top Progress Bars */}
      <div className="absolute top-2.5 left-3 right-3 z-30 flex items-center gap-1.5">
        {currentStories.map((item, idx) => {
          let widthPercent = 0;
          if (idx < currentStoryIndex) widthPercent = 100;
          else if (idx === currentStoryIndex) widthPercent = progress;

          return (
            <div
              key={item.id}
              className="flex-1 h-1 bg-white/30 rounded-full overflow-hidden"
            >
              <div
                className="h-full bg-white transition-all duration-75"
                style={{ width: `${widthPercent}%` }}
              />
            </div>
          );
        })}
      </div>

      {/* Header info */}
      <div className="absolute top-6 left-3 right-3 z-30 flex items-center justify-between text-white drop-shadow-md">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="size-8 rounded-full overflow-hidden relative border border-white/40 shrink-0">
            <Image
              src={currentUser.avatar ?? DEFAULT_AVATAR}
              alt={currentUser.username}
              fill
              className="object-cover"
              unoptimized={!currentUser.avatar}
            />
          </div>
          <div className="flex items-center gap-1.5 min-w-0">
            <span className="text-sm font-semibold truncate text-white">
              {currentUser.username}
            </span>
            {currentStory.isCloseFriends && (
              <span className="flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-success text-[10px] font-bold text-white shadow">
                <FiStar className="size-2.5 fill-white" />
                Близкие друзья
              </span>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setPaused(!isPaused)}
            className="p-1 hover:opacity-80 text-white"
            aria-label={isPaused ? "Продолжить" : "Пауза"}
          >
            {isPaused ? <FiPlay className="size-5" /> : <FiPause className="size-5" />}
          </button>

          {isMe && (
            <button
              type="button"
              onClick={handleDeleteStory}
              className="p-1 hover:text-red-400 text-white transition-colors"
              title="Удалить историю"
              aria-label="Удалить историю"
            >
              <FiTrash2 className="size-4.5" />
            </button>
          )}
        </div>
      </div>

      {/* Tap zones for left/right navigation */}
      <div className="absolute inset-0 z-20 flex">
        <div
          className="w-1/3 h-full cursor-pointer"
          onClick={prevSlide}
          onMouseDown={() => setPaused(true)}
          onMouseUp={() => setPaused(false)}
          onTouchStart={() => setPaused(true)}
          onTouchEnd={() => setPaused(false)}
        />
        <div
          className="w-2/3 h-full cursor-pointer"
          onClick={nextSlide}
          onMouseDown={() => setPaused(true)}
          onMouseUp={() => setPaused(false)}
          onTouchStart={() => setPaused(true)}
          onTouchEnd={() => setPaused(false)}
        />
      </div>

      {/* Media Content */}
      <div className="relative w-full h-full flex items-center justify-center bg-black">
        {isVideo ? (
          <video
            ref={videoRef}
            src={mediaUrl}
            autoPlay
            playsInline
            className="size-full object-contain"
          />
        ) : (
          <Image
            src={mediaUrl}
            alt="Story content"
            fill
            className="object-contain"
            priority
          />
        )}

        {/* Stickers overlay */}
        {currentStory.stickers?.map((sticker, i) => (
          <div
            key={i}
            className="absolute z-25 bg-black/60 backdrop-blur-sm text-white px-2.5 py-1 rounded-full text-xs font-semibold shadow pointer-events-none"
            style={{
              left: `${Math.min(Math.max(sticker.x * 100, 5), 85)}%`,
              top: `${Math.min(Math.max(sticker.y * 100, 10), 85)}%`,
            }}
          >
            {sticker.type === "mention" && `@${sticker.text}`}
            {sticker.type === "hashtag" && `#${sticker.text}`}
            {sticker.type === "location" && `📍 ${sticker.text}`}
            {sticker.type === "link" && `🔗 ${sticker.text || "Ссылка"}`}
          </div>
        ))}

        {/* Heart burst animation */}
        {showHeartBurst && (
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-40">
            <FaHeart className="size-24 text-red-500 animate-heart-burst drop-shadow-xl" />
          </div>
        )}
      </div>

      {/* Bottom Controls */}
      <div className="relative z-30 p-3 bg-gradient-to-t from-black/85 via-black/40 to-transparent flex flex-col gap-2">
        {/* Quick Reactions Bar (when not author) */}
        {!isMe && (
          <div className="flex items-center justify-around px-2 pb-1">
            {EMOJI_REACTIONS.map((emoji) => (
              <button
                key={emoji}
                type="button"
                onClick={() => handleSendReaction(emoji)}
                className="text-2xl hover:scale-125 active:scale-95 transition-transform"
              >
                {emoji}
              </button>
            ))}
          </div>
        )}

        <div className="flex items-center gap-3">
          {isMe ? (
            // Author view: show Viewers button
            <button
              type="button"
              onClick={() => setViewersModalOpen(true)}
              className="flex items-center gap-2 px-3 py-2 rounded-full bg-white/10 hover:bg-white/20 text-white text-xs font-semibold backdrop-blur-sm transition-colors"
            >
              <EyeIcon className="size-4" />
              <span>Просмотры: {currentStory.viewsCount}</span>
            </button>
          ) : (
            // Viewer view: reply input + heart button
            <>
              <form
                onSubmit={handleSendReply}
                className="flex-1 relative flex items-center"
              >
                <input
                  type="text"
                  value={replyText}
                  onFocus={() => setIsReplying(true)}
                  onBlur={() => setIsReplying(false)}
                  onChange={(e) => setReplyText(e.target.value)}
                  placeholder={`Ответить ${currentUser.username}...`}
                  className="w-full bg-white/10 hover:bg-white/15 focus:bg-white/20 text-white placeholder-white/70 rounded-full py-2 px-4 pr-9 text-xs border border-white/20 outline-none backdrop-blur-sm transition-all"
                />
                {replyText.trim() && (
                  <button
                    type="submit"
                    className="absolute right-3 text-white hover:text-primary transition-colors"
                  >
                    <ShareIcon className="size-4" />
                  </button>
                )}
              </form>

              <button
                type="button"
                onClick={() => handleSendReaction("❤️")}
                className="text-white hover:scale-110 active:scale-95 transition-transform p-1"
                aria-label="Понравилось"
              >
                {activeReaction === "❤️" ? (
                  <FaHeart className="size-6 text-red-500" />
                ) : (
                  <HeartIcon className="size-6" />
                )}
              </button>
            </>
          )}
        </div>
      </div>

      {/* Viewers modal */}
      <StoryViewersModal
        storyId={currentStory.id}
        open={viewersModalOpen}
        onClose={() => setViewersModalOpen(false)}
      />
    </>
  );
}
