"use client";

import type { InteractionAudience, PrivacySettings } from "@ig/shared";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { useTranslations } from "@/shared/i18n";
import { Button, Input, Spinner, toast } from "@/shared/ui";
import { useSession, useSessionStore } from "@/entities/session";
import { usePrivacySettings, useUpdatePrivacySettings } from "@/entities/setting";
import { userApi, userKeys } from "@/entities/user";

const AUDIENCES: InteractionAudience[] = ["EVERYONE", "FOLLOWING", "FOLLOWERS", "OFF"];

function PrivacyForm({
  initial,
  initialIsPrivate,
}: {
  initial: PrivacySettings;
  initialIsPrivate: boolean;
}) {
  const t = useTranslations("settings.privacy");
  const common = useTranslations("common");
  const queryClient = useQueryClient();
  const setUser = useSessionStore((s) => s.setUser);
  const updatePrivacy = useUpdatePrivacySettings();

  const [isPrivate, setIsPrivate] = useState(initialIsPrivate);
  const [hideLikeCounts, setHideLikeCounts] = useState(initial.hideLikeCounts);
  const [allowComments, setAllowComments] = useState<InteractionAudience>(initial.allowComments);
  const [allowMentions, setAllowMentions] = useState<InteractionAudience>(initial.allowMentions);
  const [allowMessages, setAllowMessages] = useState<InteractionAudience>(initial.allowMessages);
  const [hiddenWords, setHiddenWords] = useState<string[]>(initial.hiddenWords);
  const [newWord, setNewWord] = useState("");

  const togglePrivate = useMutation({
    mutationFn: (next: boolean) => userApi.updateMe({ isPrivate: next }),
    onSuccess: (updatedUser) => {
      setUser(updatedUser);
      void queryClient.invalidateQueries({ queryKey: userKeys.profile(updatedUser.username) });
    },
  });

  const handleAddWord = () => {
    const trimmed = newWord.trim();
    if (!trimmed) return;
    if (!hiddenWords.some((w) => w.toLowerCase() === trimmed.toLowerCase())) {
      setHiddenWords((prev) => [...prev, trimmed]);
    }
    setNewWord("");
  };

  const handleSave = async () => {
    try {
      const promises: Promise<unknown>[] = [
        updatePrivacy.mutateAsync({
          allowComments,
          allowMentions,
          allowMessages,
          hiddenWords,
          hideLikeCounts,
        }),
      ];
      if (isPrivate !== initialIsPrivate) {
        promises.push(togglePrivate.mutateAsync(isPrivate));
      }
      await Promise.all(promises);
      toast(t("saved"));
    } catch {
      toast.error(common("errorTitle"));
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-start justify-between gap-4 rounded-xl border border-separator p-4">
        <div>
          <p className="text-sm font-semibold text-foreground">{t("privateAccount")}</p>
          <p className="mt-1 text-xs text-muted">{t("privateAccountHint")}</p>
        </div>
        <input
          type="checkbox"
          checked={isPrivate}
          onChange={(e) => setIsPrivate(e.target.checked)}
          aria-label={t("privateAccount")}
          className="mt-1 size-4 accent-primary"
        />
      </div>

      <div className="flex items-start justify-between gap-4 rounded-xl border border-separator p-4">
        <div>
          <p className="text-sm font-semibold text-foreground">{t("hideLikeCounts")}</p>
          <p className="mt-1 text-xs text-muted">{t("hideLikeCountsHint")}</p>
        </div>
        <input
          type="checkbox"
          checked={hideLikeCounts}
          onChange={(e) => setHideLikeCounts(e.target.checked)}
          aria-label={t("hideLikeCounts")}
          className="mt-1 size-4 accent-primary"
        />
      </div>

      <div className="grid gap-4 rounded-xl border border-separator p-4">
        {(
          [
            { key: "allowComments", value: allowComments, set: setAllowComments },
            { key: "allowMentions", value: allowMentions, set: setAllowMentions },
            { key: "allowMessages", value: allowMessages, set: setAllowMessages },
          ] as const
        ).map((field) => (
          <label key={field.key} className="flex flex-col gap-1.5">
            <span className="text-sm font-semibold text-foreground">{t(field.key)}</span>
            <select
              value={field.value}
              onChange={(e) => field.set(e.target.value as InteractionAudience)}
              className="h-10 rounded-lg border border-separator bg-background px-3 text-sm text-foreground focus:outline-2 focus:outline-primary"
            >
              {AUDIENCES.map((aud) => (
                <option key={aud} value={aud}>
                  {t(`audience.${aud}`)}
                </option>
              ))}
            </select>
          </label>
        ))}
      </div>

      <div className="flex flex-col gap-3 rounded-xl border border-separator p-4">
        <div>
          <p className="text-sm font-semibold text-foreground">{t("hiddenWords")}</p>
          <p className="mt-1 text-xs text-muted">{t("hiddenWordsHint")}</p>
        </div>
        <div className="flex gap-2">
          <div className="flex-1">
            <Input
              label={t("hiddenWordsPlaceholder")}
              value={newWord}
              onChange={(e) => setNewWord(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  handleAddWord();
                }
              }}
            />
          </div>
          <Button type="button" variant="secondary" onClick={handleAddWord}>
            {t("addWord")}
          </Button>
        </div>
        {hiddenWords.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {hiddenWords.map((word) => (
              <span
                key={word}
                className="inline-flex items-center gap-1.5 rounded-full bg-control px-3 py-1 text-xs font-medium text-foreground"
              >
                {word}
                <button
                  type="button"
                  onClick={() => setHiddenWords((prev) => prev.filter((w) => w !== word))}
                  aria-label={`Remove ${word}`}
                  className="text-muted hover:text-foreground"
                >
                  ×
                </button>
              </span>
            ))}
          </div>
        )}
      </div>

      <div>
        <Button
          onClick={handleSave}
          loading={updatePrivacy.isPending || togglePrivate.isPending}
        >
          {t("save")}
        </Button>
      </div>
    </div>
  );
}

export function PrivacySection() {
  const t = useTranslations("settings.privacy");
  const user = useSession();
  const query = usePrivacySettings();

  return (
    <section className="flex flex-col gap-5">
      <h2 className="text-lg font-bold text-foreground">{t("heading")}</h2>
      {query.isPending || !query.data ? (
        <div className="flex justify-center py-12">
          <Spinner className="size-6 text-muted" />
        </div>
      ) : (
        <PrivacyForm
          key={`${query.data.allowComments}:${user?.isPrivate ?? false}`}
          initial={query.data}
          initialIsPrivate={Boolean(user?.isPrivate)}
        />
      )}
    </section>
  );
}
