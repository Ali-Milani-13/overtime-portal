"use client";

import type { ReactNode } from "react";
import Modal from "./modal";
import MainButton from "@/components/button";
import Icon from "@/components/ui/icon";
import { useI18n } from "@/context/language-context";

interface ConfirmDialogProps {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  message: ReactNode;
  confirmText?: string;
  cancelText?: string;
  danger?: boolean;
  loading?: boolean;
  children?: ReactNode;
}

export default function ConfirmDialog({
  open,
  onClose,
  onConfirm,
  title,
  message,
  confirmText = "Confirm",
  cancelText = "Cancel",
  danger = false,
  loading = false,
  children,
}: ConfirmDialogProps) {
  const { tx } = useI18n();
  return (
    <Modal
      open={open}
      onClose={loading ? () => undefined : onClose}
      title={tx(title)}
      size="sm"
      footer={
        <>
          <MainButton
            text={loading ? "Working..." : confirmText}
            onClick={onConfirm}
            loading={loading}
            variant={danger ? "danger" : "primary"}
          />
          <MainButton text={cancelText} variant="outline" onClick={onClose} disabled={loading} />
        </>
      }
    >
      <div className="flex items-start gap-4">
        <span
          className={`grid h-10 w-10 shrink-0 place-items-center rounded-full ${
            danger ? "bg-red-50 text-red-600" : "bg-primary-50 text-primary"
          }`}
        >
          <Icon name={danger ? "alert" : "info"} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-sm leading-7 text-gray-600">{typeof message === "string" ? tx(message) : message}</p>
          {children}
        </div>
      </div>
    </Modal>
  );
}
