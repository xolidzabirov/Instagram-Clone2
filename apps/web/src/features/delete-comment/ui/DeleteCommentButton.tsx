"use client";

import { useState } from "react";
import type { Comment } from "@ig/shared";
import { useTranslations } from "@/shared/i18n";
import { Button, Modal } from "@/shared/ui";
import { useDeleteComment } from "../model/useDeleteComment";

interface DeleteCommentButtonProps {
  comment: Comment;
}

export function DeleteCommentButton({ comment }: DeleteCommentButtonProps) {
  const t = useTranslations("comments");
  const common = useTranslations("common");
  const [confirmOpen, setConfirmOpen] = useState(false);
  const deleteMutation = useDeleteComment(comment);

  if (!comment.canDelete) return null;

  return (
    <>
      <button
        type="button"
        onClick={() => setConfirmOpen(true)}
        className="font-semibold text-danger/80 hover:text-danger hover:underline transition-colors"
      >
        {t("delete")}
      </button>

      <Modal
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        size="sm"
        title={t("deleteConfirm")}
      >
        <div className="p-4 flex flex-col gap-2">
          <Button
            variant="danger"
            loading={deleteMutation.isPending}
            onClick={() => {
              deleteMutation.mutate(undefined, {
                onSuccess: () => setConfirmOpen(false),
              });
            }}
          >
            {t("delete")}
          </Button>
          <Button
            variant="secondary"
            disabled={deleteMutation.isPending}
            onClick={() => setConfirmOpen(false)}
          >
            {common("cancel")}
          </Button>
        </div>
      </Modal>
    </>
  );
}
