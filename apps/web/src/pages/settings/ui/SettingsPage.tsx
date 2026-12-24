"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { ROUTES } from "@/shared/config";
import { useTranslations } from "@/shared/i18n";
import { cn } from "@/shared/lib";
import { useSession } from "@/entities/session";
import { AccountSection } from "./AccountSection";
import { AlgorithmSection } from "./AlgorithmSection";
import { CloseFriendsSection } from "./CloseFriendsSection";
import { ListsSection } from "./ListsSection";
import { ModerationSection } from "./ModerationSection";
import { NotificationsSection } from "./NotificationsSection";
import { PrivacySection } from "./PrivacySection";
import { SecuritySection } from "./SecuritySection";

export type SettingsSectionKey =
  | "privacy"
  | "close-friends"
  | "restricted-blocked"
  | "notifications"
  | "algorithm"
  | "security"
  | "account"
  | "moderation";

const VALID_SECTIONS = new Set<SettingsSectionKey>([
  "privacy",
  "close-friends",
  "restricted-blocked",
  "notifications",
  "algorithm",
  "security",
  "account",
  "moderation",
]);

export function SettingsPage() {
  const t = useTranslations("settings");
  const params = useParams<{ section?: string }>();
  const user = useSession();

  const raw = typeof params?.section === "string" ? params.section : "privacy";
  const active: SettingsSectionKey = VALID_SECTIONS.has(raw as SettingsSectionKey)
    ? (raw as SettingsSectionKey)
    : "privacy";

  const isAdmin = user?.role === "ADMIN";

  const navItems: { key: SettingsSectionKey; label: string }[] = [
    { key: "privacy", label: t("sections.privacy") },
    { key: "close-friends", label: t("sections.closeFriends") },
    { key: "restricted-blocked", label: t("sections.restrictedBlocked") },
    { key: "notifications", label: t("sections.notifications") },
    { key: "algorithm", label: t("sections.algorithm") },
    { key: "security", label: t("sections.security") },
    { key: "account", label: t("sections.account") },
    ...(isAdmin ? [{ key: "moderation" as const, label: t("sections.moderation") }] : []),
  ];

  return (
    <div className="flex w-full max-w-[935px] flex-col gap-6 px-4 py-6 md:flex-row md:py-10">
      {/* Sidebar Nav */}
      <aside className="flex flex-col gap-2 md:w-64 shrink-0">
        <h1 className="px-3 pb-2 text-xl font-bold text-foreground">{t("title")}</h1>
        <nav className="flex flex-row gap-1 overflow-x-auto pb-2 md:flex-col md:overflow-visible">
          {navItems.map((item) => (
            <Link
              key={item.key}
              href={item.key === "privacy" ? ROUTES.settings : `${ROUTES.settings}/${item.key}`}
              className={cn(
                "whitespace-nowrap rounded-lg px-3 py-2.5 text-sm font-medium transition-colors",
                active === item.key
                  ? "bg-control font-semibold text-foreground"
                  : "text-muted hover:bg-hover hover:text-foreground"
              )}
            >
              {item.label}
            </Link>
          ))}
        </nav>
      </aside>

      {/* Active Section Content */}
      <div className="min-w-0 flex-1">
        {active === "privacy" && <PrivacySection />}
        {active === "close-friends" && <CloseFriendsSection />}
        {active === "restricted-blocked" && <ListsSection />}
        {active === "notifications" && <NotificationsSection />}
        {active === "algorithm" && <AlgorithmSection />}
        {active === "security" && <SecuritySection />}
        {active === "account" && <AccountSection />}
        {active === "moderation" && isAdmin && <ModerationSection />}
      </div>
    </div>
  );
}
