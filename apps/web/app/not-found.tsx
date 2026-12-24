import Link from "next/link";
import { Logo } from "@/shared/ui";

export default function NotFound() {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center bg-background px-4 text-center text-foreground">
      <div className="mb-6">
        <Logo />
      </div>
      <h1 className="text-xl font-bold">К сожалению, эта страница недоступна.</h1>
      <p className="mt-3 max-w-md text-sm text-muted">
        Возможно, вы воспользовались недействительной ссылкой или страница была удалена.{" "}
        <Link href="/" className="font-semibold text-primary hover:underline">
          Назад в Instagram.
        </Link>
      </p>
    </div>
  );
}
