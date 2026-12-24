import { Suspense } from "react";
import type { Metadata } from "next";
import { AudioPage } from "@/pages/audio";

export const metadata: Metadata = { title: "Аудио" };

export default function Page() {
  return (
    <Suspense fallback={<div className="w-full max-w-[935px] px-4 py-8" />}>
      <AudioPage />
    </Suspense>
  );
}
