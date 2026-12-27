import { Suspense } from "react";
import { ProfileFallback, ProfilePage } from "@/pages/profile";

export default function Page() {
  return (
    <Suspense fallback={<ProfileFallback />}>
      <ProfilePage tab="reposts" />
    </Suspense>
  );
}
