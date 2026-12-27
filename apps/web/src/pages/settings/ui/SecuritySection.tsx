"use client";

import { useState, type FormEvent } from "react";
import { ApiError } from "@/shared/api";
import { useTranslations } from "@/shared/i18n";
import { Button, Input, PasswordInput, Spinner, toast } from "@/shared/ui";
import { useSession, useSessionStore } from "@/entities/session";
import {
  useChangePassword,
  useDisable2fa,
  useEnable2fa,
  useRevokeSession,
  useSessions,
  useSetup2fa,
} from "@/entities/setting";

export function SecuritySection() {
  const t = useTranslations("settings.security");
  const authT = useTranslations("auth");
  const common = useTranslations("common");
  const user = useSession();

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const [setupData, setSetupData] = useState<{ secret: string; otpauthUrl: string } | null>(null);
  const [totpCode, setTotpCode] = useState("");

  const changePassword = useChangePassword();
  const setup2fa = useSetup2fa();
  const enable2fa = useEnable2fa();
  const disable2fa = useDisable2fa();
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

      {/* Two-Factor Authentication (2FA / TOTP) */}
      <div className="flex flex-col gap-3 rounded-xl border border-separator p-4">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-foreground">{t("twoFactorHeading")}</h3>
            <p className="mt-0.5 text-xs text-muted">{t("twoFactorHint")}</p>
          </div>
          <span
            className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
              user?.totpEnabled ? "bg-emerald-500/15 text-emerald-500" : "bg-control text-muted"
            }`}
          >
            {user?.totpEnabled ? t("twoFactorEnabled") : t("twoFactorDisabled")}
          </span>
        </div>

        {user?.totpEnabled ? (
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <Input
              label={t("twoFactorCodeLabel")}
              inputMode="numeric"
              maxLength={6}
              value={totpCode}
              onChange={(e) => setTotpCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
              className="max-w-[220px]"
            />
            <Button
              size="sm"
              variant="danger"
              disabled={totpCode.length !== 6}
              loading={disable2fa.isPending}
              onClick={() =>
                disable2fa.mutate(totpCode, {
                  onSuccess: (updatedUser) => {
                    useSessionStore.getState().setUser(updatedUser);
                    setTotpCode("");
                    toast(t("twoFactorDisabledToast"));
                  },
                  onError: (err) => toast.error(err instanceof ApiError ? err.message : common("errorTitle")),
                })
              }
            >
              {t("twoFactorDisable")}
            </Button>
          </div>
        ) : setupData ? (
          <div className="flex flex-col gap-3 rounded-lg bg-secondary/40 p-3 text-xs">
            <p className="font-medium text-foreground">{t("twoFactorSecret")}</p>
            <code className="select-all break-all rounded border border-separator bg-background px-2.5 py-1.5 font-mono text-sm font-semibold">
              {setupData.secret}
            </code>
            <div className="flex flex-wrap items-center gap-2">
              <Input
                label={t("twoFactorCodeLabel")}
                inputMode="numeric"
                maxLength={6}
                value={totpCode}
                onChange={(e) => setTotpCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                className="max-w-[220px]"
              />
              <Button
                size="sm"
                disabled={totpCode.length !== 6}
                loading={enable2fa.isPending}
                onClick={() =>
                  enable2fa.mutate(totpCode, {
                    onSuccess: (updatedUser) => {
                      useSessionStore.getState().setUser(updatedUser);
                      setSetupData(null);
                      setTotpCode("");
                      toast(t("twoFactorEnabledToast"));
                    },
                    onError: (err) => toast.error(err instanceof ApiError ? err.message : common("errorTitle")),
                  })
                }
              >
                {t("twoFactorEnable")}
              </Button>
            </div>
          </div>
        ) : (
          <div>
            <Button
              size="sm"
              variant="secondary"
              loading={setup2fa.isPending}
              onClick={() =>
                setup2fa.mutate(undefined, {
                  onSuccess: (data) => setSetupData(data),
                  onError: (err) => toast.error(err instanceof ApiError ? err.message : common("errorTitle")),
                })
              }
            >
              {t("twoFactorSetup")}
            </Button>
          </div>
        )}
      </div>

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
