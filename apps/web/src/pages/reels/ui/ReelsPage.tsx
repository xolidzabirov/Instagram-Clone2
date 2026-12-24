"use client";

import type { Post } from "@ig/shared";
import { useParams } from "next/navigation";
import { useState } from "react";
import { CommentsSheet } from "@/widgets/comments-sheet";
import { ReelsFeed } from "@/widgets/reels-feed";

export function ReelsPage() {
  const params = useParams<{ id?: string }>();
  const reelId = typeof params?.id === "string" ? params.id : undefined;
  const [commentsReel, setCommentsReel] = useState<Post | null>(null);

  return (
    <>
      <ReelsFeed
        initialReelId={reelId}
        onOpenComments={(reel) => setCommentsReel(reel)}
      />
      {commentsReel && (
        <CommentsSheet
          open={Boolean(commentsReel)}
          postId={commentsReel.id}
          commentsDisabled={commentsReel.commentsDisabled}
          onClose={() => setCommentsReel(null)}
        />
      )}
    </>
  );
}
