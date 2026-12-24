"use client";

import Link from "next/link";
import { useState } from "react";
import { profileRoute } from "@/shared/config";
import { useTranslations } from "@/shared/i18n";
import { cn } from "@/shared/lib";
import { Avatar, Button, Spinner } from "@/shared/ui";
import {
  useBlockedUsers,
  useMutedUsers,
  useRestrictedUsers,
  useUnblockUser,
  useUnmuteUser,
  useUnrestrictUser,
} from "@/entities/setting";

type ListTab = "blocked" | "restricted" | "muted";

export function ListsSection() {
  const t = useTranslations("settings.lists");
  const [tab, setTab] = useState<ListTab>("blocked");

  const blocked = useBlockedUsers();
  const restricted = useRestrictedUsers();
  const muted = useMutedUsers();

  const unblock = useUnblockUser();
  const unrestrict = useUnrestrictUser();
  const unmute = useUnmuteUser();

  const activeQuery = tab === "blocked" ? blocked : tab === "restricted" ? restricted : muted;
  const items = activeQuery.data?.pages.flatMap((p) => p.items) ?? [];

  const actionLabel = tab === "blocked" ? t("unblock") : tab === "restricted" ? t("unrestrict") : t("unmute");
  const emptyLabel =
    tab === "blocked" ? t("emptyBlocked") : tab === "restricted" ? t("emptyRestricted") : t("emptyMuted");

  const handleAction = (userId: string) => {
    if (tab === "blocked") unblock.mutate(userId);
    else if (tab === "restricted") unrestrict.mutate(userId);
    else unmute.mutate(userId);
  };

  return (
    <section className="flex flex-col gap-5">
      <div className="flex gap-2 border-b border-separator pb-2">
        {(["blocked", "restricted", "muted"] as const).map((item) => (
          <button
            key={item}
            type="button"
            onClick={() => setTab(item)}
            className={cn(
              "rounded-lg px-3 py-1.5 text-sm font-medium transition-colors",
              tab === item ? "bg-control text-foreground" : "text-muted hover:text-foreground"
            )}
          >
            {t(item)}
          </button>
        ))}
      </div>

      {activeQuery.isPending ? (
        <div className="flex justify-center py-10">
          <Spinner className="size-6 text-muted" />
        </div>
      ) : items.length === 0 ? (
        <p className="py-8 text-center text-sm text-muted">{emptyLabel}</p>
      ) : (
        <div className="flex flex-col divide-y divide-separator rounded-xl border border-separator">
          {items.map((user) => (
            <div key={user.id} className="flex items-center justify-between gap-3 p-3">
              <Link href={profileRoute(user.username)} className="flex min-w-0 items-center gap-3">
                <Avatar src={user.avatar} alt={user.username} size="sm" />
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold">{user.username}</p>
                  <p className="truncate text-xs text-muted">{user.fullName}</p>
                </div>
              </Link>
              <Button size="sm" variant="secondary" onClick={() => handleAction(user.id)}>
                {actionLabel}
              </Button>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
