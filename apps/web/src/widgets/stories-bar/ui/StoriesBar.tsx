"use client";

import { useMemo } from "react";
import type { StoryTrayItem } from "@ig/shared";
import { StoryRing, storyApi, useStoryTray, useStoryViewerStore } from "@/entities/story";
import { useSessionStore } from "@/entities/session";
import { useCreateStoryModal } from "@/features/create-story";
import { Skeleton } from "@/shared/ui";

export function StoriesBar() {
  const { data: tray = [], isLoading } = useStoryTray();
  const sessionUser = useSessionStore((s) => s.user);
  const openCreateModal = useCreateStoryModal((s) => s.open);
  const openUserStories = useStoryViewerStore((s) => s.openUserStories);

  // Separate current user's tray item from other users
  const { myTrayItem, followingTray } = useMemo(() => {
    let myItem: StoryTrayItem | undefined;
    const others: StoryTrayItem[] = [];

    for (const item of tray) {
      if (sessionUser && item.user.id === sessionUser.id) {
        myItem = item;
      } else {
        others.push(item);
      }
    }

    return { myTrayItem: myItem, followingTray: others };
  }, [tray, sessionUser]);

  const handleOpenUserStories = async (targetIndex: number) => {
    const queue = followingTray.map((item) => ({
      user: item.user,
      hasUnseen: item.hasUnseen,
    }));
    const targetItem = followingTray[targetIndex];
    if (!targetItem) return;

    const stories = await storyApi.userStories(targetItem.user.id);
    if (stories.length > 0) {
      openUserStories(queue, targetIndex, stories);
    }
  };

  const handleOpenMyStories = async () => {
    if (!myTrayItem || !sessionUser) {
      openCreateModal();
      return;
    }

    const stories = await storyApi.userStories(sessionUser.id);
    if (stories.length > 0) {
      openUserStories(
        [{ user: myTrayItem.user, hasUnseen: myTrayItem.hasUnseen }],
        0,
        stories
      );
    } else {
      openCreateModal();
    }
  };

  if (isLoading) {
    return (
      <div className="no-scrollbar flex items-center gap-4 overflow-x-auto px-4 py-4 border-b border-separator/40">
        {Array.from({ length: 7 }).map((_, i) => (
          <div key={i} className="flex flex-col items-center gap-1.5 w-[72px] shrink-0">
            <Skeleton className="size-[66px] rounded-full" />
            <Skeleton className="h-3 w-12 rounded" />
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="no-scrollbar flex items-center gap-3 overflow-x-auto px-4 py-4 border-b border-separator/40 select-none">
      {/* Current User Ring (always first) */}
      {sessionUser && (
        <StoryRing
          user={sessionUser}
          isMe
          hasStory={Boolean(myTrayItem)}
          hasUnseen={myTrayItem?.hasUnseen ?? false}
          hasCloseFriends={myTrayItem?.hasCloseFriends ?? false}
          onClick={handleOpenMyStories}
          onAddClick={openCreateModal}
        />
      )}

      {/* Following Users Stories */}
      {followingTray.map((item, index) => (
        <StoryRing
          key={item.user.id}
          user={item.user}
          hasStory
          hasUnseen={item.hasUnseen}
          hasCloseFriends={item.hasCloseFriends}
          onClick={() => handleOpenUserStories(index)}
        />
      ))}
    </div>
  );
}
