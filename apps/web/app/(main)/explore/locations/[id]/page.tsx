import { Suspense } from "react";
import { LocationPage } from "@/pages/location";

export default function Page() {
  return (
    <Suspense fallback={<div className="w-full max-w-[935px] py-8 px-4" />}>
      <LocationPage />
    </Suspense>
  );
}
