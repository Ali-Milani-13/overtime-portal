"use client";

import type { ReactNode } from "react";
import { useI18n } from "@/context/language-context";

interface PageHeaderProps {
  title: string;
  subtitle?: string;
  children?: ReactNode;
}

export default function PageHeader({ title, subtitle, children }: PageHeaderProps) {
  const { tx } = useI18n();
  return (
    <div className="ui-page-header flex flex-wrap items-center justify-between gap-x-6 gap-y-4">
      <div className="min-w-0">
        <h1 className="text-[1.65rem] font-bold leading-snug tracking-tight text-gray-900">{tx(title)}</h1>
        {subtitle && <p className="mt-2 max-w-2xl text-sm leading-7 text-gray-500">{tx(subtitle)}</p>}
      </div>
      {children && <div className="flex flex-wrap items-center gap-2.5">{children}</div>}
    </div>
  );
}
