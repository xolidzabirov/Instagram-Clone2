import { Suspense } from "react";
import type { Metadata } from "next";
import { DirectPage } from "@/pages/direct";

export const metadata: Metadata = { title: "Сообщения" };

export default function Page() {
  return (
    <Suspense fallback={<div className="flex-1 h-dvh bg-background" />}>
      <DirectPage />
    </Suspense>
  );
}
