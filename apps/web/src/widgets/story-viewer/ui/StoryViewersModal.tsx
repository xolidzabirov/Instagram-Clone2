"use client";

import Image from "next/image";
import { useStoryViewers } from "@/entities/story";
import { DEFAULT_AVATAR } from "@/shared/config";
import { Modal, Spinner } from "@/shared/ui";

interface StoryViewersModalProps {
  storyId: string;
  open: boolean;
  onClose: () => void;
}

export function StoryViewersModal({ storyId, open, onClose }: StoryViewersModalProps) {
  const { data: viewers = [], isLoading } = useStoryViewers(open ? storyId : null);

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Просмотры истории"
      size="sm"
      closeLabel="Закрыть"
    >
      <div className="p-4 max-h-[380px] overflow-y-auto">
        {isLoading ? (
          <div className="flex justify-center py-8">
            <Spinner className="size-6 text-muted-foreground" />
          </div>
        ) : viewers.length === 0 ? (
          <p className="text-center text-sm text-muted-foreground py-8">
            Пока никто не посмотрел эту историю
          </p>
        ) : (
          <div className="flex flex-col gap-3">
            {viewers.map((viewer) => (
              <div key={viewer.user.id} className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="relative size-10 rounded-full overflow-hidden bg-control">
                    <Image
                      src={viewer.user.avatar ?? DEFAULT_AVATAR}
                      alt={viewer.user.username}
                      fill
                      className="object-cover"
                      unoptimized={!viewer.user.avatar}
                    />
                  </div>
                  <div className="flex flex-col">
                    <span className="text-sm font-semibold text-foreground">
                      {viewer.user.username}
                    </span>
                    {viewer.user.fullName && (
                      <span className="text-xs text-muted-foreground">
                        {viewer.user.fullName}
                      </span>
                    )}
                  </div>
                </div>

                {viewer.reaction && (
                  <span className="text-lg select-none" title="Реакция">
                    {viewer.reaction}
                  </span>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </Modal>
  );
}
