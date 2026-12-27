"use client";

import { loginSchema } from "@ig/shared";
import { useState, type FormEvent } from "react";
import { toApiError } from "@/shared/api";
import { useTranslations } from "@/shared/i18n";
import { Button, Input, PasswordInput } from "@/shared/ui";
import { authErrorKey } from "../model/errors";
import { useLogin } from "../model/useAuthActions";

export function LoginForm() {
  const t = useTranslations();
  const login = useLogin();
  const [values, setValues] = useState({ login: "", password: "", totpCode: "" });

  const apiErr = login.error ? toApiError(login.error) : null;
  const needsTotp = apiErr?.code === "TOTP_REQUIRED" || apiErr?.code === "INVALID_TOTP" || values.totpCode.length > 0;
  // Instagram keeps the button disabled until both fields could be valid
  const canSubmit =
    values.login.trim().length > 0 &&
    values.password.length >= 6 &&
    (!needsTotp || /^\d{6}$/.test(values.totpCode));
  const error = apiErr ? t(`auth.errors.${authErrorKey(apiErr)}`) : null;

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    const payload = needsTotp
      ? values
      : { login: values.login, password: values.password };
    const parsed = loginSchema.safeParse(payload);
    if (parsed.success) login.mutate(parsed.data);
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="flex w-full flex-col gap-1.5">
      <Input
        label={t("auth.loginField")}
        name="username"
        autoComplete="username"
        autoCapitalize="off"
        autoCorrect="off"
        spellCheck={false}
        value={values.login}
        onChange={(e) => setValues((v) => ({ ...v, login: e.target.value }))}
      />
      <PasswordInput
        label={t("auth.password")}
        name="password"
        autoComplete="current-password"
        showLabel={t("common.showPassword")}
        hideLabel={t("common.hidePassword")}
        value={values.password}
        onChange={(e) => setValues((v) => ({ ...v, password: e.target.value }))}
      />
      {needsTotp && (
        <Input
          label={t("auth.totpField")}
          name="totpCode"
          inputMode="numeric"
          maxLength={6}
          autoFocus
          value={values.totpCode}
          onChange={(e) => setValues((v) => ({ ...v, totpCode: e.target.value.replace(/\D/g, "").slice(0, 6) }))}
        />
      )}
      <Button type="submit" size="sm" fullWidth className="mt-2" disabled={!canSubmit} loading={login.isPending}>
        {t("auth.logIn")}
      </Button>
      {error && (
        <p role="alert" className="mt-3 text-center text-sm leading-[18px] text-danger">
          {error}
        </p>
      )}
    </form>
  );
}
