"use client";

import { Suspense } from "react";
import { useParams, useRouter } from "next/navigation";
import { PostDetailView } from "@/widgets/post-detail";

function ModalContent() {
  const params = useParams<{ id: string }>();
  const id = params?.id ?? "";
  const router = useRouter();

  if (!id) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-xs p-4 animate-fade-in"
      onClick={() => router.back()}
    >
      <div onClick={(e) => e.stopPropagation()} className="w-full max-w-5xl flex justify-center">
        <PostDetailView postId={id} onClose={() => router.back()} asModal />
      </div>
    </div>
  );
}

export default function PostModal() {
  return (
    <Suspense fallback={null}>
      <ModalContent />
    </Suspense>
  );
}
