"use client";

import { create } from "zustand";
import type { HighlightDetail, Story, UserPreview } from "@ig/shared";

export interface StoryViewerContext {
  mode: "user" | "highlight";
  /** In user mode: list of users in the tray order to navigate between users */
  userQueue: { user: UserPreview; hasUnseen: boolean }[];
  currentUserIndex: number;
  /** Stories for the current active user or highlight */
  currentStories: Story[];
  currentStoryIndex: number;
  /** In highlight mode: details of the highlight */
  highlight?: HighlightDetail | null;
}

interface StoryViewerState {
  isOpen: boolean;
  context: StoryViewerContext | null;
  isPaused: boolean;
  viewersModalOpen: boolean;

  openUserStories: (
    userQueue: { user: UserPreview; hasUnseen: boolean }[],
    initialUserIndex: number,
    stories: Story[],
    initialStoryIndex?: number
  ) => void;
  openHighlight: (highlight: HighlightDetail, initialStoryIndex?: number) => void;
  setCurrentStories: (stories: Story[]) => void;
  closeViewer: () => void;
  setPaused: (isPaused: boolean) => void;
  setViewersModalOpen: (open: boolean) => void;
  nextSlide: () => { movedUser: boolean; ended: boolean };
  prevSlide: () => { movedUser: boolean; ended: boolean };
  removeCurrentStory: (storyId: string) => void;
}

export const useStoryViewerStore = create<StoryViewerState>((set, get) => ({
  isOpen: false,
  context: null,
  isPaused: false,
  viewersModalOpen: false,

  openUserStories: (userQueue, initialUserIndex, stories, initialStoryIndex = 0) => {
    // Find first unseen story if not explicitly set to a specific index
    let startIndex = initialStoryIndex;
    if (startIndex === 0) {
      const firstUnseen = stories.findIndex((s) => !s.isViewed);
      if (firstUnseen > 0) startIndex = firstUnseen;
    }

    set({
      isOpen: true,
      isPaused: false,
      viewersModalOpen: false,
      context: {
        mode: "user",
        userQueue,
        currentUserIndex: initialUserIndex,
        currentStories: stories,
        currentStoryIndex: startIndex,
      },
    });
  },

  openHighlight: (highlight, initialStoryIndex = 0) => {
    set({
      isOpen: true,
      isPaused: false,
      viewersModalOpen: false,
      context: {
        mode: "highlight",
        userQueue: [],
        currentUserIndex: 0,
        currentStories: highlight.stories,
        currentStoryIndex: initialStoryIndex,
        highlight,
      },
    });
  },

  setCurrentStories: (stories) => {
    set((state) => {
      if (!state.context) return state;
      return {
        context: {
          ...state.context,
          currentStories: stories,
          currentStoryIndex: 0,
        },
      };
    });
  },

  closeViewer: () => {
    set({
      isOpen: false,
      isPaused: false,
      viewersModalOpen: false,
      context: null,
    });
  },

  setPaused: (isPaused) => set({ isPaused }),

  setViewersModalOpen: (open) => set({ viewersModalOpen: open, isPaused: open }),

  nextSlide: () => {
    const { context } = get();
    if (!context) return { movedUser: false, ended: true };

    const { currentStories, currentStoryIndex, mode, userQueue, currentUserIndex } = context;

    // If there is another story in current set
    if (currentStoryIndex < currentStories.length - 1) {
      set({
        context: {
          ...context,
          currentStoryIndex: currentStoryIndex + 1,
        },
      });
      return { movedUser: false, ended: false };
    }

    // In user mode: advance to next user in queue if available
    if (mode === "user" && currentUserIndex < userQueue.length - 1) {
      set({
        context: {
          ...context,
          currentUserIndex: currentUserIndex + 1,
          currentStories: [], // Will be loaded by player
          currentStoryIndex: 0,
        },
      });
      return { movedUser: true, ended: false };
    }

    // End of playlist
    set({ isOpen: false, context: null });
    return { movedUser: false, ended: true };
  },

  prevSlide: () => {
    const { context } = get();
    if (!context) return { movedUser: false, ended: true };

    const { currentStoryIndex, mode, currentUserIndex } = context;

    if (currentStoryIndex > 0) {
      set({
        context: {
          ...context,
          currentStoryIndex: currentStoryIndex - 1,
        },
      });
      return { movedUser: false, ended: false };
    }

    // In user mode: go back to previous user if available
    if (mode === "user" && currentUserIndex > 0) {
      set({
        context: {
          ...context,
          currentUserIndex: currentUserIndex - 1,
          currentStories: [],
          currentStoryIndex: 0,
        },
      });
      return { movedUser: true, ended: false };
    }

    return { movedUser: false, ended: false };
  },

  removeCurrentStory: (storyId) => {
    const { context, nextSlide, closeViewer } = get();
    if (!context) return;

    const remaining = context.currentStories.filter((s) => s.id !== storyId);
    if (remaining.length === 0) {
      // No more stories for this user/highlight
      if (context.mode === "user" && context.currentUserIndex < context.userQueue.length - 1) {
        nextSlide();
      } else {
        closeViewer();
      }
    } else {
      const newIndex = Math.min(context.currentStoryIndex, remaining.length - 1);
      set({
        context: {
          ...context,
          currentStories: remaining,
          currentStoryIndex: newIndex,
        },
      });
    }
  },
}));
