"use client";

import type { Post } from "@ig/shared";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState, type MouseEvent } from "react";
import { FiMusic, FiPlay, FiVolume2, FiVolumeX } from "react-icons/fi";
import { profileRoute } from "@/shared/config";
import { useFormatCount, useTranslations } from "@/shared/i18n";
import { cn } from "@/shared/lib";
import {
  Avatar,
  CommentIcon,
  Dropdown,
  DropdownItem,
  DropdownLink,
  HeartIcon,
  MoreIcon,
  RichText,
  ShareIcon,
  VerifiedBadge,
  toast,
  useHeartBurst,
} from "@/shared/ui";
import { useReelAudioStore, useRecordReelView } from "@/entities/reel";
import { useSessionStore } from "@/entities/session";
import { useProfile } from "@/entities/user";
import { FollowButton } from "@/features/follow-user";
import { useLikePost } from "@/features/like-post";
import { ReportModal } from "@/features/report-content";
import { SaveButton } from "@/features/save-post";

interface ReelCardProps {
  reel: Post;
  isActive: boolean;
  onBecomeActive: (id: string) => void;
  onOpenComments: (reel: Post) => void;
  registerNode: (id: string, node: HTMLDivElement | null) => void;
}

export function ReelCard({
  reel,
  isActive,
  onBecomeActive,
  onOpenComments,
  registerNode,
}: ReelCardProps) {
  const t = useTranslations("reels");
  const tPost = useTranslations("post");
  const formatCount = useFormatCount();

  const cardRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const viewedRef = useRef(false);

  const isMuted = useReelAudioStore((s) => s.isMuted);
  const toggleMuted = useReelAudioStore((s) => s.toggleMuted);
  const viewerId = useSessionStore((s) => s.user?.id);

  const [isPaused, setIsPaused] = useState(false);
  const [captionExpanded, setCaptionExpanded] = useState(false);
  const [reporting, setReporting] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);

  const { trigger, burst } = useHeartBurst();
  const { like, toggle } = useLikePost(reel);
  const { mutate: recordView } = useRecordReelView();

  // Fetch author relationship lazily only when this reel becomes active (or cached)
  const profileQuery = useProfile(reel.author.username);
  const relationship = profileQuery.data?.relationship;
  const isOwn = viewerId === reel.author.id;

  const mediaItem = reel.media[0];
  const videoSrc = mediaItem?.urls["mp4"];
  const posterSrc =
    mediaItem?.urls["poster"] ??
    mediaItem?.urls["1080"] ??
    mediaItem?.urls["640"] ??
    null;

  // Observe card visibility to elect single active reel
  useEffect(() => {
    const node = cardRef.current;
    if (!node) return;
    registerNode(reel.id, node);

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) {
          onBecomeActive(reel.id);
        }
      },
      { threshold: 0.65 }
    );
    observer.observe(node);
    return () => {
      observer.disconnect();
      registerNode(reel.id, null);
    };
  }, [reel.id, onBecomeActive, registerNode]);

  // Play only when active and not manually paused
  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    if (isActive && !isPaused) {
      void video.play().catch(() => {});
    } else {
      video.pause();
      if (!isActive) {
        video.currentTime = 0;
      }
    }
  }, [isActive, isPaused]);

  // Record view once after 1s of active playback
  useEffect(() => {
    if (!isActive || viewedRef.current) return;
    const timer = setTimeout(() => {
      if (!viewedRef.current) {
        viewedRef.current = true;
        recordView(reel.id);
      }
    }, 1000);
    return () => clearTimeout(timer);
  }, [isActive, reel.id, recordView]);

  const handleSingleTap = (event: MouseEvent) => {
    if ((event.target as HTMLElement).closest("a, button")) return;
    if (!videoSrc) return;
    setIsPaused((prev) => !prev);
  };

  const handleDoubleTap = (event: MouseEvent) => {
    if ((event.target as HTMLElement).closest("a, button")) return;
    trigger();
    like();
  };

  const handleShare = () => {
    const url = `${window.location.origin}/reels/${reel.id}`;
    void navigator.clipboard.writeText(url).then(
      () => toast(t("shareCopied")),
      () => toast.error(tPost("error"))
    );
  };

  const audioTitle = reel.audio
    ? `${reel.audio.title} · ${reel.audio.artist}`
    : t("originalAudio", { username: reel.author.username });

  const audioCover = reel.audio?.coverUrl ?? reel.author.avatar;

  return (
    <div
      ref={cardRef}
      data-reel-id={reel.id}
      className="snap-start snap-always flex w-full items-end justify-center gap-3 py-3 min-h-[calc(100dvh-7.5rem)] md:min-h-[calc(100dvh-2rem)]"
    >
      {/* Main 9:16 Video Card */}
      <div
        onClick={handleSingleTap}
        onDoubleClick={handleDoubleTap}
        className="relative flex h-[calc(100dvh-8.5rem)] md:h-[min(86dvh,780px)] w-full max-w-[420px] aspect-[9/16] items-center justify-center overflow-hidden rounded-2xl bg-black shadow-2xl select-none cursor-pointer"
      >
        {videoSrc ? (
          <video
            ref={videoRef}
            src={videoSrc}
            poster={posterSrc ?? undefined}
            muted={isMuted}
            loop
            playsInline
            preload="metadata"
            onLoadedMetadata={(e) => setDuration(e.currentTarget.duration || 0)}
            onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
            aria-label={mediaItem?.altText ?? reel.caption}
            className="size-full object-cover"
          />
        ) : posterSrc ? (
          <Image
            src={posterSrc}
            alt={mediaItem?.altText ?? reel.caption}
            fill
            sizes="420px"
            className="object-cover"
          />
        ) : null}

        {/* Paused Center Badge */}
        {videoSrc && isPaused && (
          <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center bg-black/20">
            <div className="flex size-16 items-center justify-center rounded-full bg-black/55 text-white backdrop-blur-xs">
              <FiPlay className="ml-1 size-7 fill-white" />
            </div>
          </div>
        )}

        {/* Double-tap heart burst */}
        {burst}

        {/* Top right mute button */}
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            toggleMuted();
          }}
          aria-label={isMuted ? tPost("unmute") : tPost("mute")}
          className="absolute right-4 top-4 z-20 flex size-9 items-center justify-center rounded-full bg-black/45 text-white backdrop-blur-xs transition-colors hover:bg-black/65"
        >
          {isMuted ? <FiVolumeX className="size-4" /> : <FiVolume2 className="size-4" />}
        </button>

        {/* Bottom gradient */}
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-60 bg-gradient-to-t from-black/85 via-black/40 to-transparent" />

        {/* Bottom Metadata Overlay */}
        <div className="absolute inset-x-0 bottom-2 z-10 flex flex-col gap-2.5 p-4 text-white">
          <div className="flex items-center gap-2.5">
            <Link
              href={profileRoute(reel.author.username)}
              onClick={(e) => e.stopPropagation()}
              className="flex items-center gap-2 hover:opacity-85"
            >
              <Avatar src={reel.author.avatar} alt={reel.author.username} size="sm" />
              <span className="text-sm font-semibold">{reel.author.username}</span>
              {reel.author.isVerified && <VerifiedBadge label="Verified" />}
            </Link>

            {!isOwn && relationship && (
              <div onClick={(e) => e.stopPropagation()}>
                <FollowButton
                  target={{
                    id: reel.author.id,
                    username: reel.author.username,
                    avatar: reel.author.avatar,
                  }}
                  following={relationship.following}
                  followRequested={relationship.followRequested}
                  followedBy={relationship.followedBy}
                  variant="list"
                  className={cn(
                    "h-7 rounded-lg px-3 text-xs font-semibold",
                    relationship.following || relationship.followRequested
                      ? "border border-white/40 bg-white/15 text-white hover:bg-white/25"
                      : "border border-white bg-transparent text-white hover:bg-white/20"
                  )}
                />
              </div>
            )}
          </div>

          {reel.caption && (
            <div
              onClick={(e) => {
                e.stopPropagation();
                setCaptionExpanded((prev) => !prev);
              }}
              className={cn(
                "text-xs leading-relaxed text-white/95 cursor-pointer",
                !captionExpanded && "line-clamp-2"
              )}
            >
              <RichText text={reel.caption} />
            </div>
          )}

          {/* Audio link */}
          {reel.audio ? (
            <Link
              href={`/reels/audio/${reel.audio.id}`}
              onClick={(e) => e.stopPropagation()}
              className="inline-flex max-w-full items-center gap-2 text-xs text-white/90 hover:underline"
            >
              <FiMusic className="size-3.5 shrink-0" />
              <span className="truncate">{audioTitle}</span>
            </Link>
          ) : (
            <div className="inline-flex max-w-full items-center gap-2 text-xs text-white/85">
              <FiMusic className="size-3.5 shrink-0" />
              <span className="truncate">{audioTitle}</span>
            </div>
          )}
        </div>

        {/* Interactive Video Seek Bar */}
        {videoSrc && duration > 0 && (
          <div
            onClick={(e) => e.stopPropagation()}
            onDoubleClick={(e) => e.stopPropagation()}
            className="group/seek absolute inset-x-0 bottom-0 z-30 flex h-4 items-end px-2 pb-1 cursor-pointer"
          >
            <input
              type="range"
              min={0}
              max={duration}
              step={0.05}
              value={Math.min(currentTime, duration)}
              onChange={(e) => {
                const next = Number(e.target.value);
                setCurrentTime(next);
                if (videoRef.current) videoRef.current.currentTime = next;
              }}
              aria-label="Seek video"
              className="h-1 w-full cursor-pointer appearance-none rounded-full bg-white/30 accent-white transition-all group-hover/seek:h-1.5"
            />
          </div>
        )}
      </div>

      {/* Right Side Action Bar */}
      <div className="flex flex-col items-center gap-4 pb-2 shrink-0">
        {/* Like */}
        <button
          type="button"
          onClick={toggle}
          aria-label={reel.isLiked ? tPost("unlike") : tPost("like")}
          className="flex flex-col items-center gap-1 group"
        >
          <span className="flex size-10 items-center justify-center rounded-full transition-colors group-hover:bg-hover">
            <HeartIcon
              filled={reel.isLiked}
              className={cn(
                "size-6 transition-transform group-active:scale-125",
                reel.isLiked ? "text-danger" : "text-foreground"
              )}
            />
          </span>
          {reel.likesCount !== null && (
            <span className="text-xs font-medium text-foreground">
              {formatCount(reel.likesCount)}
            </span>
          )}
        </button>

        {/* Comment */}
        <button
          type="button"
          onClick={() => onOpenComments(reel)}
          aria-label={tPost("comment")}
          className="flex flex-col items-center gap-1 group"
        >
          <span className="flex size-10 items-center justify-center rounded-full transition-colors group-hover:bg-hover">
            <CommentIcon className="size-6 text-foreground transition-transform group-active:scale-125" />
          </span>
          <span className="text-xs font-medium text-foreground">
            {formatCount(reel.commentsCount)}
          </span>
        </button>

        {/* Share */}
        <button
          type="button"
          onClick={handleShare}
          aria-label={tPost("share")}
          className="flex flex-col items-center gap-1 group"
        >
          <span className="flex size-10 items-center justify-center rounded-full transition-colors group-hover:bg-hover">
            <ShareIcon className="size-6 text-foreground transition-transform group-active:scale-125" />
          </span>
        </button>

        {/* Save */}
        <div className="flex flex-col items-center">
          <SaveButton post={reel} />
        </div>

        {/* More Options */}
        <Dropdown
          align="end"
          side="top"
          trigger={(triggerProps) => (
            <button
              type="button"
              {...triggerProps}
              aria-label={tPost("options")}
              className="flex size-10 items-center justify-center rounded-full text-foreground transition-colors hover:bg-hover"
            >
              <MoreIcon className="size-5" />
            </button>
          )}
        >
          <DropdownLink href={`/p/${reel.id}`}>{tPost("goToPost")}</DropdownLink>
          <DropdownItem onClick={handleShare}>{tPost("copyLink")}</DropdownItem>
          {reel.audio && (
            <DropdownLink href={`/reels/audio/${reel.audio.id}`}>
              {t("audioTitle")}
            </DropdownLink>
          )}
          {!isOwn && (
            <DropdownItem onClick={() => setReporting(true)}>
              {tPost("report")}
            </DropdownItem>
          )}
        </Dropdown>
        {reporting && (
          <ReportModal
            open
            onClose={() => setReporting(false)}
            targetType="POST"
            targetId={reel.id}
          />
        )}

        {/* Audio Cover Disc */}
        {reel.audio ? (
          <Link
            href={`/reels/audio/${reel.audio.id}`}
            aria-label={audioTitle}
            className="mt-1 block size-7 overflow-hidden rounded-md border-2 border-foreground shadow"
          >
            {audioCover ? (
              <Image
                src={audioCover}
                alt={audioTitle}
                width={28}
                height={28}
                className="size-full object-cover animate-spin [animation-duration:5s]"
              />
            ) : (
              <span className="flex size-full items-center justify-center bg-control">
                <FiMusic className="size-3.5" />
              </span>
            )}
          </Link>
        ) : (
          <div className="mt-1 size-7 overflow-hidden rounded-md border-2 border-foreground shadow">
            {audioCover ? (
              <Image
                src={audioCover}
                alt={audioTitle}
                width={28}
                height={28}
                className="size-full object-cover animate-spin [animation-duration:5s]"
              />
            ) : (
              <span className="flex size-full items-center justify-center bg-control">
                <FiMusic className="size-3.5" />
              </span>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
