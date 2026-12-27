"use client";

import type { NotificationLevel } from "@ig/shared";
import { http } from "@/shared/api";
import { useTranslations } from "@/shared/i18n";
import { Spinner, toast } from "@/shared/ui";
import {
  useNotificationSettings,
  useUpdateNotificationSettings,
} from "@/entities/notification";

const LEVELS: NotificationLevel[] = ["EVERYONE", "FOLLOWING", "OFF"];

async function syncBrowserPushSubscription(enabled: boolean) {
  if (typeof window === "undefined" || !("serviceWorker" in navigator) || !("PushManager" in window)) {
    return;
  }
  try {
    const reg = await navigator.serviceWorker.register("/sw.js");
    const existing = await reg.pushManager.getSubscription();
    if (!enabled) {
      if (existing) {
        await http.delete("/push/subscriptions", { data: { endpoint: existing.endpoint } }).catch(() => undefined);
        await existing.unsubscribe().catch(() => undefined);
      }
      return;
    }

    if (typeof Notification !== "undefined" && Notification.permission === "default") {
      await Notification.requestPermission();
    }
    const { data } = await http.get<{ publicKey: string | null }>("/push/vapid-key");
    if (!data.publicKey || (typeof Notification !== "undefined" && Notification.permission !== "granted")) {
      return;
    }

    const sub =
      existing ??
      (await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: data.publicKey,
      }));
    const json = sub.toJSON();
    await http.post("/push/subscriptions", {
      platform: "WEB",
      endpoint: sub.endpoint,
      p256dh: json.keys?.p256dh,
      auth: json.keys?.auth,
    });
  } catch {
    // Graceful no-op when VAPID keys are absent or browser blocks permissions
  }
}

export function NotificationsSection() {
  const t = useTranslations("settings.notifications");
  const common = useTranslations("common");
  const query = useNotificationSettings();
  const update = useUpdateNotificationSettings();

  if (query.isPending || !query.data) {
    return (
      <div className="flex justify-center py-12">
        <Spinner className="size-6 text-muted" />
      </div>
    );
  }

  const settings = query.data;

  const patch = (next: Partial<typeof settings>) => {
    update.mutate(next, {
      onSuccess: () => toast(t("saved")),
      onError: () => toast.error(common("errorTitle")),
    });
  };

  return (
    <section className="flex flex-col gap-5">
      <h2 className="text-lg font-bold text-foreground">{t("heading")}</h2>

      <div className="flex items-center justify-between rounded-xl border border-separator p-4">
        <span className="text-sm font-semibold text-foreground">{t("pushEnabled")}</span>
        <input
          type="checkbox"
          checked={settings.pushEnabled}
          onChange={(e) => {
            const next = e.target.checked;
            patch({ pushEnabled: next });
            void syncBrowserPushSubscription(next);
          }}
          aria-label={t("pushEnabled")}
          className="size-4 accent-primary"
        />
      </div>

      <div className="grid gap-4 rounded-xl border border-separator p-4">
        {(["likes", "comments", "follows", "mentions", "messages"] as const).map((field) => (
          <label key={field} className="flex flex-col gap-1.5">
            <span className="text-sm font-semibold text-foreground">{t(field)}</span>
            <select
              value={settings[field]}
              onChange={(e) => patch({ [field]: e.target.value as NotificationLevel })}
              className="h-10 rounded-lg border border-separator bg-background px-3 text-sm text-foreground focus:outline-2 focus:outline-primary"
            >
              {LEVELS.map((level) => (
                <option key={level} value={level}>
                  {t(`levels.${level}`)}
                </option>
              ))}
            </select>
          </label>
        ))}
      </div>
    </section>
  );
}
