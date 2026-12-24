import type { Metadata } from "next";
import { Suspense } from "react";
import { ProfileFallback, ProfilePage } from "@/pages/profile";

const API_URL = process.env.API_INTERNAL_URL ?? "http://localhost:3003";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ username: string }>;
}): Promise<Metadata> {
  const { username } = await params;
  const fallback: Metadata = {
    title: `@${username}`,
    openGraph: { title: `@${username} • Instagram`, type: "profile" },
  };

  try {
    const res = await fetch(`${API_URL}/api/v1/users/${encodeURIComponent(username)}`, {
      next: { revalidate: 60 },
      signal: AbortSignal.timeout(1500),
    });
    if (!res.ok) return fallback;
    const profile = (await res.json()) as {
      username: string;
      fullName: string;
      bio: string;
      avatar: string | null;
    };
    const title = profile.fullName
      ? `${profile.fullName} (@${profile.username})`
      : `@${profile.username}`;
    return {
      title,
      description: profile.bio || `@${profile.username} в Instagram`,
      openGraph: {
        title,
        description: profile.bio || undefined,
        type: "profile",
        images: profile.avatar ? [{ url: profile.avatar }] : undefined,
      },
    };
  } catch {
    return fallback;
  }
}

// The username is only known at request time: the fallback is the prerendered shell
export default function Page() {
  return (
    <Suspense fallback={<ProfileFallback />}>
      <ProfilePage tab="posts" />
    </Suspense>
  );
}
