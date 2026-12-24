"use client";

import type { ReportReason, ReportTarget } from "@ig/shared";
import { useState } from "react";
import { useTranslations } from "@/shared/i18n";
import { Button, Modal, Textarea, toast } from "@/shared/ui";
import { useCreateReport } from "@/entities/setting";

const REASONS: ReportReason[] = [
  "SPAM",
  "NUDITY",
  "HATE",
  "VIOLENCE",
  "HARASSMENT",
  "SCAM",
  "FALSE_INFO",
  "IP_VIOLATION",
  "SELF_HARM",
  "OTHER",
];

interface ReportModalProps {
  open: boolean;
  onClose: () => void;
  targetType: ReportTarget;
  targetId: string;
}

export function ReportModal({ open, onClose, targetType, targetId }: ReportModalProps) {
  const t = useTranslations("report");
  const common = useTranslations("common");
  const [reason, setReason] = useState<ReportReason>("SPAM");
  const [details, setDetails] = useState("");
  const createReport = useCreateReport();

  const handleSubmit = () => {
    createReport.mutate(
      {
        targetType,
        targetId,
        reason,
        details: details.trim() || undefined,
      },
      {
        onSuccess: () => {
          toast(t("submitted"));
          setDetails("");
          onClose();
        },
        onError: () => toast.error(common("errorTitle")),
      }
    );
  };

  return (
    <Modal open={open} onClose={onClose} size="sm" title={t("title")} closeLabel={common("close")}>
      <div className="flex flex-col gap-4 p-5">
        <p className="text-sm font-medium text-foreground">{t("subtitle")}</p>

        <div className="flex max-h-60 flex-col gap-1 overflow-y-auto pr-1">
          {REASONS.map((item) => (
            <label
              key={item}
              className="flex cursor-pointer items-center gap-3 rounded-lg px-2.5 py-2 text-sm hover:bg-hover"
            >
              <input
                type="radio"
                name="report-reason"
                value={item}
                checked={reason === item}
                onChange={() => setReason(item)}
                className="accent-primary"
              />
              <span className="text-foreground">{t(`reasons.${item}`)}</span>
            </label>
          ))}
        </div>

        <Textarea
          label={t("detailsLabel")}
          placeholder={t("detailsPlaceholder")}
          value={details}
          onChange={(e) => setDetails(e.target.value)}
          maxLength={1000}
          rows={3}
        />

        <div className="flex justify-end gap-2 pt-1">
          <Button variant="ghost" onClick={onClose}>
            {common("cancel")}
          </Button>
          <Button
            variant="danger"
            loading={createReport.isPending}
            onClick={handleSubmit}
          >
            {t("submit")}
          </Button>
        </div>
      </div>
    </Modal>
  );
}
