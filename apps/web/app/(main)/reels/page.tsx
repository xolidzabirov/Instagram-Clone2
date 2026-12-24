import { Suspense } from "react";
import type { Metadata } from "next";
import { ReelsPage } from "@/pages/reels";

export const metadata: Metadata = { title: "Reels" };

export default function Page() {
  return (
    <Suspense fallback={<div className="flex h-dvh w-full items-center justify-center" />}>
      <ReelsPage />
    </Suspense>
  );
}
