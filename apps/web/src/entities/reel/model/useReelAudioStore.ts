"use client";

import { create } from "zustand";

interface ReelAudioState {
  isMuted: boolean;
  toggleMuted: () => void;
  setMuted: (muted: boolean) => void;
}

/** Global mute setting shared across all Reels in the feed */
export const useReelAudioStore = create<ReelAudioState>((set) => ({
  isMuted: true,
  toggleMuted: () => set((s) => ({ isMuted: !s.isMuted })),
  setMuted: (isMuted) => set({ isMuted }),
}));
