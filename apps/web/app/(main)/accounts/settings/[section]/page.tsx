import { Suspense } from "react";
import type { Metadata } from "next";
import { SettingsPage } from "@/pages/settings";

export const metadata: Metadata = { title: "Настройки" };

export default function Page() {
  return (
    <Suspense fallback={<div className="w-full max-w-[935px] px-4 py-8" />}>
      <SettingsPage />
    </Suspense>
  );
}
