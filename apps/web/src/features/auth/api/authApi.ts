import type { CurrentUser, ForgotPasswordInput, ResetPasswordInput, UsernameAvailability, VerifyEmailInput } from "@ig/shared";
import { http } from "@/shared/api";

export const authApi = {
  usernameAvailable: (username: string, signal?: AbortSignal) =>
    http.get<UsernameAvailability>("/auth/username-available", { params: { username }, signal }).then((res) => res.data),
  forgotPassword: (body: ForgotPasswordInput) => http.post("/auth/password/forgot", body).then(() => undefined),
  resetPassword: (body: ResetPasswordInput) => http.post("/auth/password/reset", body).then(() => undefined),
  verifyEmail: (body: VerifyEmailInput) => http.post<CurrentUser>("/auth/verify-email", body).then((res) => res.data),
  resendVerification: () => http.post("/auth/verify-email/resend").then(() => undefined),
};
