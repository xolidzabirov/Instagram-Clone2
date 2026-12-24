"use client";

import Link from "next/link";
import { useState } from "react";
import { profileRoute } from "@/shared/config";
import { useTranslations } from "@/shared/i18n";
import { useDebouncedValue } from "@/shared/lib";
import { Avatar, Button, Input, Spinner, VerifiedBadge } from "@/shared/ui";
import {
  useAddCloseFriend,
  useCloseFriends,
  useRemoveCloseFriend,
} from "@/entities/setting";
import { useSearch } from "@/features/search";

export function CloseFriendsSection() {
  const t = useTranslations("settings.closeFriends");
  const common = useTranslations("common");
  const [query, setQuery] = useState("");
  const debounced = useDebouncedValue(query.trim(), 250);

  const listQuery = useCloseFriends();
  const searchQuery = useSearch({ q: debounced, type: "users" });
  const addFriend = useAddCloseFriend();
  const removeFriend = useRemoveCloseFriend();

  const friends = listQuery.data?.pages.flatMap((p) => p.items) ?? [];
  const friendIds = new Set(friends.map((f) => f.id));
  const candidates = (searchQuery.data?.users ?? []).filter((u) => !friendIds.has(u.id));

  return (
    <section className="flex flex-col gap-5">
      <div>
        <h2 className="text-lg font-bold text-foreground">{t("heading")}</h2>
        <p className="mt-1 text-xs text-muted">{t("hint")}</p>
      </div>

      <Input
        label={t("searchPlaceholder")}
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />

      {debounced.length > 0 && candidates.length > 0 && (
        <div className="flex flex-col gap-2 rounded-xl border border-separator p-3">
          {candidates.map((user) => (
            <div key={user.id} className="flex items-center justify-between gap-3 py-1">
              <Link href={profileRoute(user.username)} className="flex min-w-0 items-center gap-3">
                <Avatar src={user.avatar} alt={user.username} size="sm" />
                <div className="min-w-0">
                  <p className="flex items-center gap-1 truncate text-sm font-semibold">
                    {user.username}
                    {user.isVerified && <VerifiedBadge label={common("verified")} />}
                  </p>
                  <p className="truncate text-xs text-muted">{user.fullName}</p>
                </div>
              </Link>
              <Button
                size="sm"
                loading={addFriend.isPending}
                onClick={() => addFriend.mutate(user.id)}
              >
                {t("add")}
              </Button>
            </div>
          ))}
        </div>
      )}

      {listQuery.isPending ? (
        <div className="flex justify-center py-10">
          <Spinner className="size-6 text-muted" />
        </div>
      ) : friends.length === 0 ? (
        <p className="py-8 text-center text-sm text-muted">{t("empty")}</p>
      ) : (
        <div className="flex flex-col divide-y divide-separator rounded-xl border border-separator">
          {friends.map((user) => (
            <div key={user.id} className="flex items-center justify-between gap-3 p-3">
              <Link href={profileRoute(user.username)} className="flex min-w-0 items-center gap-3">
                <Avatar src={user.avatar} alt={user.username} size="sm" />
                <div className="min-w-0">
                  <p className="flex items-center gap-1 truncate text-sm font-semibold">
                    {user.username}
                    {user.isVerified && <VerifiedBadge label={common("verified")} />}
                  </p>
                  <p className="truncate text-xs text-muted">{user.fullName}</p>
                </div>
              </Link>
              <Button
                size="sm"
                variant="secondary"
                loading={removeFriend.isPending}
                onClick={() => removeFriend.mutate(user.id)}
              >
                {t("remove")}
              </Button>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
