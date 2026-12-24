"use client";

import { useEffect } from "react";
import { usePostStore } from "@/entities/post";
import { PostDetailView } from "./PostDetailView";

export function PostDetailModal() {
  const selectedPostId = usePostStore((s) => s.selectedPostId);
  const closePostDetail = usePostStore((s) => s.closePostDetail);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") closePostDetail();
    };
    if (selectedPostId) {
      window.addEventListener("keydown", handleKeyDown);
      document.body.style.overflow = "hidden";
    }
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = "";
    };
  }, [selectedPostId, closePostDetail]);

  if (!selectedPostId) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-xs p-4 animate-fade-in"
      onClick={closePostDetail}
    >
      <div onClick={(e) => e.stopPropagation()} className="w-full max-w-5xl flex justify-center">
        <PostDetailView
          postId={selectedPostId}
          onClose={closePostDetail}
          asModal
        />
      </div>
    </div>
  );
}
