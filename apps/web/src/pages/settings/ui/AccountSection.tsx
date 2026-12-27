"use client";

import { useState } from "react";
import { ApiError } from "@/shared/api";
import { ROUTES } from "@/shared/config";
import { useTranslations } from "@/shared/i18n";
import { Button, ButtonLink, Modal, PasswordInput, toast } from "@/shared/ui";
import { useDeactivateAccount, useDeleteAccount } from "@/entities/setting";
import { useSession, useSessionStore } from "@/entities/session";
import { LanguageSwitcher } from "@/features/change-language";
import { ThemeSwitcher } from "@/features/toggle-theme";

export function AccountSection() {
  const t = useTranslations("settings.account");
  const common = useTranslations("common");
  const user = useSession();
  const clearSession = useSessionStore((s) => s.clear);

  const [action, setAction] = useState<"deactivate" | "delete" | null>(null);
  const [password, setPassword] = useState("");

  const deactivate = useDeactivateAccount();
  const remove = useDeleteAccount();

  const handleConfirm = () => {
    if (!action || !password) return;
    const mutation = action === "deactivate" ? deactivate : remove;
    mutation.mutate(password, {
      onSuccess: () => {
        clearSession();
        window.location.href = ROUTES.login;
      },
      onError: (err) => {
        toast.error(err instanceof ApiError ? err.message : common("errorTitle"));
      },
    });
  };

  return (
    <section className="flex flex-col gap-6">
      <h2 className="text-lg font-bold text-foreground">{t("heading")}</h2>

      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-separator p-4">
        <ThemeSwitcher />
        <LanguageSwitcher />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-separator p-4">
        <div>
          <p className="text-sm font-semibold text-foreground">{t("emailStatus")}</p>
          <p className="text-xs text-muted">
            {user?.email} ·{" "}
            <span className={user?.emailVerified ? "text-primary font-medium" : "text-danger font-medium"}>
              {user?.emailVerified ? t("emailVerifiedBadge") : t("emailUnverifiedBadge")}
            </span>
          </p>
        </div>
        {!user?.emailVerified && (
          <ButtonLink href={ROUTES.verifyEmail} variant="primary" size="sm">
            {t("verifyEmailBtn")}
          </ButtonLink>
        )}
      </div>

      <div>
        <ButtonLink href={ROUTES.editProfile} variant="secondary">
          {t("editProfileLink")}
        </ButtonLink>
      </div>

      <div className="flex flex-col gap-4 rounded-xl border border-danger/40 p-4">
        <h3 className="text-sm font-semibold text-danger">{t("dangerZone")}</h3>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-sm font-semibold text-foreground">{t("deactivate")}</p>
            <p className="text-xs text-muted">{t("deactivateHint")}</p>
          </div>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => {
              setPassword("");
              setAction("deactivate");
            }}
          >
            {t("deactivate")}
          </Button>
        </div>

        <div className="h-px bg-separator" />

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-sm font-semibold text-foreground">{t("delete")}</p>
            <p className="text-xs text-muted">{t("deleteHint")}</p>
          </div>
          <Button
            variant="danger"
            size="sm"
            onClick={() => {
              setPassword("");
              setAction("delete");
            }}
          >
            {t("delete")}
          </Button>
        </div>
      </div>

      {action && (
        <Modal open onClose={() => setAction(null)} size="sm" title={t("confirmTitle")}>
          <div className="flex flex-col gap-4 p-5">
            <PasswordInput
              label={t("passwordLabel")}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              showLabel={common("showPassword")}
              hideLabel={common("hidePassword")}
            />
            <div className="flex justify-end gap-2">
              <Button variant="ghost" onClick={() => setAction(null)}>
                {common("cancel")}
              </Button>
              <Button
                variant="danger"
                loading={deactivate.isPending || remove.isPending}
                onClick={handleConfirm}
              >
                {t("confirmBtn")}
              </Button>
            </div>
          </div>
        </Modal>
      )}
    </section>
  );
}
