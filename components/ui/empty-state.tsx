"use client";

import type { ReactNode } from "react";
import Icon, { type IconName } from "@/components/ui/icon";
import { useI18n } from "@/context/language-context";

interface EmptyStateProps {
  icon?: IconName;
  title: string;
  description?: string;
  action?: ReactNode;
  className?: string;
}

export default function EmptyState({
  icon = "inbox",
  title,
  description,
  action,
  className = "",
}: EmptyStateProps) {
  const { tx } = useI18n();
  return (
    <div className={`flex flex-col items-center justify-center px-6 py-14 text-center ${className}`}>
      <span className="ui-empty-icon grid h-14 w-14 place-items-center rounded-2xl bg-primary-50 text-primary">
        <Icon name={icon} className="h-6 w-6" />
      </span>
      <p className="mt-4 text-sm font-semibold text-gray-800">{tx(title)}</p>
      {description && <p className="mt-1 max-w-sm text-sm text-gray-500">{tx(description)}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}
