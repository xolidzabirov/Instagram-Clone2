"use client";

import { verifyEmailSchema } from "@ig/shared";
import { useMutation } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { toApiError } from "@/shared/api";
import { ROUTES } from "@/shared/config";
import { useTranslations } from "@/shared/i18n";
import { Button, ButtonLink, Input, toast } from "@/shared/ui";
import { useSession, useSessionStore } from "@/entities/session";
import { authApi } from "../api/authApi";
import { authErrorKey } from "../model/errors";

export function VerifyEmailForm() {
  const t = useTranslations();
  const router = useRouter();
  const user = useSession();
  const setUser = useSessionStore((s) => s.setUser);
  const [code, setCode] = useState("");

  const verify = useMutation({
    mutationFn: authApi.verifyEmail,
    onSuccess: (updated) => {
      setUser(updated);
      toast(t("auth.emailVerified"));
      router.replace(ROUTES.home);
    },
  });

  const resend = useMutation({
    mutationFn: authApi.resendVerification,
    onSuccess: () => {
      toast(t("auth.codeResent"));
    },
  });

  if (user?.emailVerified) {
    return (
      <div className="flex flex-col items-center gap-4 text-center py-6">
        <p className="text-sm font-medium text-foreground">{t("auth.alreadyVerified")}</p>
        <ButtonLink href={ROUTES.home} variant="primary" size="sm">
          {t("profile.backHome")}
        </ButtonLink>
      </div>
    );
  }

  const parsed = verifyEmailSchema.safeParse({ code });
  const err = verify.error ?? resend.error;
  const errMsg = err ? t(`auth.errors.${authErrorKey(toApiError(err))}`) : null;

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (parsed.success) verify.mutate(parsed.data);
  };

  return (
    <form onSubmit={submit} noValidate className="flex w-full flex-col gap-4">
      <div className="text-center">
        <h1 className="text-lg font-bold text-foreground">{t("auth.verifyTitle")}</h1>
        <p className="mt-1 text-sm text-muted">
          {t("auth.verifySubtitle", { email: user?.email ?? "" })}
        </p>
      </div>

      <Input
        label={t("auth.verifyCodeLabel")}
        inputMode="numeric"
        maxLength={6}
        value={code}
        onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
        error={code.length > 0 && !parsed.success ? t("auth.fieldErrors.code") : undefined}
      />

      <Button type="submit" size="sm" fullWidth disabled={!parsed.success} loading={verify.isPending}>
        {t("auth.verifyButton")}
      </Button>

      <Button
        type="button"
        variant="ghost"
        size="sm"
        loading={resend.isPending}
        onClick={() => resend.mutate()}
      >
        {t("auth.resendCode")}
      </Button>

      {errMsg && (
        <p role="alert" className="text-center text-sm text-danger">
          {errMsg}
        </p>
      )}
    </form>
  );
}
