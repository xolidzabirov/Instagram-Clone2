"use client";

import { create } from "zustand";

interface CreateStoryModalState {
  isOpen: boolean;
  open: () => void;
  close: () => void;
}

export const useCreateStoryModal = create<CreateStoryModalState>((set) => ({
  isOpen: false,
  open: () => set({ isOpen: true }),
  close: () => set({ isOpen: false }),
}));
