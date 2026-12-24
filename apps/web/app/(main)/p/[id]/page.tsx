import type { Metadata } from "next";
import { Suspense } from "react";
import { PostCardSkeleton } from "@/entities/post";
import { PostPage } from "@/pages/post";

const API_URL = process.env.API_INTERNAL_URL ?? "http://localhost:3003";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const fallback: Metadata = {
    title: "Публикация",
    openGraph: { title: "Публикация • Instagram", type: "article" },
  };

  try {
    const res = await fetch(`${API_URL}/api/v1/posts/${encodeURIComponent(id)}`, {
      next: { revalidate: 60 },
      signal: AbortSignal.timeout(1500),
    });
    if (!res.ok) return fallback;
    const post = (await res.json()) as {
      author: { username: string };
      caption: string;
      media: Array<{ urls: Record<string, string> }>;
    };
    const title = `${post.author.username} в Instagram`;
    const image = post.media[0]?.urls["1080"] ?? post.media[0]?.urls["poster"];
    return {
      title,
      description: post.caption ? post.caption.slice(0, 160) : title,
      openGraph: {
        title,
        description: post.caption ? post.caption.slice(0, 160) : undefined,
        type: "article",
        images: image ? [{ url: image }] : undefined,
      },
    };
  } catch {
    return fallback;
  }
}

// The post id is only known at request time: the skeleton is the prerendered shell
export default function Page() {
  return (
    <Suspense
      fallback={
        <div className="w-full max-w-[470px] md:pt-8">
          <PostCardSkeleton />
        </div>
      }
    >
      <PostPage />
    </Suspense>
  );
}
