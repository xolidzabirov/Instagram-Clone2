"use client";

import Link from "next/link";
import { useEffect } from "react";
import { Button, Logo } from "@/shared/ui";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="flex min-h-dvh flex-col items-center justify-center bg-background px-4 text-center text-foreground">
      <div className="mb-6">
        <Logo />
      </div>
      <h1 className="text-xl font-bold">Что-то пошло не так</h1>
      <p className="mt-2 max-w-md text-sm text-muted">
        Произошла непредвиденная ошибка. Попробуйте обновить страницу.
      </p>
      <div className="mt-6 flex items-center gap-3">
        <Button onClick={reset}>Повторить</Button>
        <Link href="/" className="text-sm font-semibold text-primary hover:underline">
          На главную
        </Link>
      </div>
    </div>
  );
}
