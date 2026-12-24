"use client";

import { useLocale, useTranslations } from "@/shared/i18n";
import { Button, Spinner, toast } from "@/shared/ui";
import {
  useAllTopics,
  useMyTopics,
  useResetTopic,
  useSetTopicWeight,
} from "@/entities/setting";

export function AlgorithmSection() {
  const t = useTranslations("settings.algorithm");
  const common = useTranslations("common");
  const locale = useLocale();

  const allQuery = useAllTopics();
  const mineQuery = useMyTopics();
  const setWeight = useSetTopicWeight();
  const resetTopic = useResetTopic();

  if (allQuery.isPending || mineQuery.isPending) {
    return (
      <div className="flex justify-center py-12">
        <Spinner className="size-6 text-muted" />
      </div>
    );
  }

  const allTopics = allQuery.data ?? [];
  const myById = new Map((mineQuery.data ?? []).map((item) => [item.topic.id, item.weight]));

  const adjust = (topicId: string, weight: number) => {
    setWeight.mutate(
      { topicId, weight },
      {
        onSuccess: () => toast(t("updated")),
        onError: () => toast.error(common("errorTitle")),
      }
    );
  };

  const reset = (topicId: string) => {
    resetTopic.mutate(topicId, {
      onSuccess: () => toast(t("updated")),
      onError: () => toast.error(common("errorTitle")),
    });
  };

  return (
    <section className="flex flex-col gap-5">
      <div>
        <h2 className="text-lg font-bold text-foreground">{t("heading")}</h2>
        <p className="mt-1 text-xs text-muted">{t("hint")}</p>
      </div>

      <div className="flex flex-col divide-y divide-separator rounded-xl border border-separator">
        {allTopics.map((topic) => {
          const weight = myById.get(topic.id) ?? 0;
          const label = locale === "en" ? topic.nameEn : topic.nameRu;
          return (
            <div key={topic.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
              <div>
                <p className="text-sm font-semibold text-foreground">{label}</p>
                <p className="text-xs text-muted">
                  {t("weightLabel", { weight: weight.toFixed(1) })}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  size="sm"
                  variant={weight > 0 ? "primary" : "secondary"}
                  onClick={() => adjust(topic.id, Math.min(1, Number((weight + 0.5).toFixed(1))))}
                >
                  {t("more")}
                </Button>
                <Button
                  size="sm"
                  variant={weight < 0 ? "danger" : "secondary"}
                  onClick={() => adjust(topic.id, Math.max(-1, Number((weight - 0.5).toFixed(1))))}
                >
                  {t("less")}
                </Button>
                {weight !== 0 && (
                  <Button size="sm" variant="ghost" onClick={() => reset(topic.id)}>
                    {t("reset")}
                  </Button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
