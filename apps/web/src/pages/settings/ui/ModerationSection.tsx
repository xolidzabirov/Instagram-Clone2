"use client";

import type { ReportResolveAction, ReportStatus } from "@ig/shared";
import { useState } from "react";
import { useTranslations } from "@/shared/i18n";
import { cn } from "@/shared/lib";
import { Avatar, Button, Spinner, toast } from "@/shared/ui";
import { useAdminReports, useResolveReport } from "@/entities/setting";

export function ModerationSection() {
  const t = useTranslations("settings.moderation");
  const reportT = useTranslations("report");
  const common = useTranslations("common");
  const [status, setStatus] = useState<ReportStatus>("OPEN");

  const query = useAdminReports(status);
  const resolve = useResolveReport();

  const reports = query.data?.pages.flatMap((p) => p.items) ?? [];

  const handleResolve = (id: string, action: ReportResolveAction) => {
    resolve.mutate(
      { id, action },
      {
        onSuccess: () => toast(t("resolved")),
        onError: () => toast.error(common("errorTitle")),
      }
    );
  };

  return (
    <section className="flex flex-col gap-5">
      <h2 className="text-lg font-bold text-foreground">{t("heading")}</h2>

      <div className="flex gap-2 border-b border-separator pb-2">
        {(
          [
            { value: "OPEN", label: t("statusOpen") },
            { value: "RESOLVED", label: t("statusResolved") },
            { value: "REJECTED", label: t("statusRejected") },
          ] as const
        ).map((tab) => (
          <button
            key={tab.value}
            type="button"
            onClick={() => setStatus(tab.value)}
            className={cn(
              "rounded-lg px-3 py-1.5 text-sm font-medium transition-colors",
              status === tab.value ? "bg-control text-foreground" : "text-muted hover:text-foreground"
            )}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {query.isPending ? (
        <div className="flex justify-center py-10">
          <Spinner className="size-6 text-muted" />
        </div>
      ) : reports.length === 0 ? (
        <p className="py-8 text-center text-sm text-muted">{t("empty")}</p>
      ) : (
        <div className="flex flex-col gap-3">
          {reports.map((report) => (
            <div
              key={report.id}
              className="flex flex-col gap-3 rounded-xl border border-separator p-4"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Avatar src={report.reporter.avatar} alt={report.reporter.username} size="xs" />
                  <span className="text-sm font-semibold">{report.reporter.username}</span>
                </div>
                <span className="rounded bg-control px-2 py-0.5 text-xs font-medium text-foreground">
                  {report.targetType} · {reportT(`reasons.${report.reason}`)}
                </span>
              </div>

              <p className="text-xs text-muted">ID: {report.targetId}</p>
              {report.details && <p className="text-sm text-foreground">{report.details}</p>}

              {status === "OPEN" && (
                <div className="flex flex-wrap gap-2 pt-1">
                  <Button
                    size="sm"
                    variant="secondary"
                    loading={resolve.isPending}
                    onClick={() => handleResolve(report.id, "HIDE")}
                  >
                    {t("hideContent")}
                  </Button>
                  <Button
                    size="sm"
                    variant="danger"
                    loading={resolve.isPending}
                    onClick={() => handleResolve(report.id, "BAN_USER")}
                  >
                    {t("banUser")}
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    loading={resolve.isPending}
                    onClick={() => handleResolve(report.id, "REJECT")}
                  >
                    {t("reject")}
                  </Button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
