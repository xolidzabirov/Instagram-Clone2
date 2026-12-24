"use client";

import { useState, type FormEvent } from "react";
import { ApiError } from "@/shared/api";
import { useTranslations } from "@/shared/i18n";
import { Button, PasswordInput, Spinner, toast } from "@/shared/ui";
import { useChangePassword, useRevokeSession, useSessions } from "@/entities/setting";

export function SecuritySection() {
  const t = useTranslations("settings.security");
  const authT = useTranslations("auth");
  const common = useTranslations("common");

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const changePassword = useChangePassword();
  const sessionsQuery = useSessions();
  const revokeSession = useRevokeSession();

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (newPassword !== confirmPassword) {
      toast.error(t("passwordMismatch"));
      return;
    }
    changePassword.mutate(
      { currentPassword, newPassword },
      {
        onSuccess: () => {
          toast(t("passwordChanged"));
          setCurrentPassword("");
          setNewPassword("");
          setConfirmPassword("");
        },
        onError: (err) => {
          toast.error(err instanceof ApiError ? err.message : common("errorTitle"));
        },
      }
    );
  };

  return (
    <section className="flex flex-col gap-8">
      <h2 className="text-lg font-bold text-foreground">{t("heading")}</h2>

      <form onSubmit={handleSubmit} className="flex flex-col gap-3 rounded-xl border border-separator p-4">
        <h3 className="text-sm font-semibold text-foreground">{t("changePassword")}</h3>
        <PasswordInput
          label={t("currentPassword")}
          value={currentPassword}
          onChange={(e) => setCurrentPassword(e.target.value)}
          showLabel={common("showPassword")}
          hideLabel={common("hidePassword")}
          required
        />
        <PasswordInput
          label={t("newPassword")}
          value={newPassword}
          onChange={(e) => setNewPassword(e.target.value)}
          showLabel={common("showPassword")}
          hideLabel={common("hidePassword")}
          minLength={8}
          required
        />
        <PasswordInput
          label={t("confirmPassword")}
          value={confirmPassword}
          onChange={(e) => setConfirmPassword(e.target.value)}
          showLabel={common("showPassword")}
          hideLabel={common("hidePassword")}
          minLength={8}
          required
        />
        <div className="pt-1">
          <Button type="submit" loading={changePassword.isPending}>
            {t("changePassword")}
          </Button>
        </div>
      </form>

      <div className="flex flex-col gap-3">
        <h3 className="text-sm font-semibold text-foreground">{t("sessionsHeading")}</h3>
        {sessionsQuery.isPending ? (
          <div className="flex justify-center py-6">
            <Spinner className="size-6 text-muted" />
          </div>
        ) : (
          <div className="flex flex-col divide-y divide-separator rounded-xl border border-separator">
            {(sessionsQuery.data ?? []).map((session) => (
              <div key={session.id} className="flex items-center justify-between gap-3 p-4">
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-foreground">
                    {session.deviceName || session.userAgent || "Web Browser"}
                    {session.isCurrent && (
                      <span className="ml-2 rounded bg-primary/15 px-2 py-0.5 text-xs font-medium text-primary">
                        {t("currentDevice")}
                      </span>
                    )}
                  </p>
                  <p className="mt-0.5 text-xs text-muted">
                    {session.ip || authT("loginTitle")} ·{" "}
                    {new Date(session.lastUsedAt).toLocaleDateString()}
                  </p>
                </div>
                {!session.isCurrent && (
                  <Button
                    size="sm"
                    variant="secondary"
                    loading={revokeSession.isPending}
                    onClick={() =>
                      revokeSession.mutate(session.id, {
                        onSuccess: () => toast(t("revoked")),
                      })
                    }
                  >
                    {t("revoke")}
                  </Button>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
