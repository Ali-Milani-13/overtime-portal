"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import Icon from "@/components/ui/icon";
import { useI18n } from "@/context/language-context";

type Tone = "primary" | "emerald" | "amber" | "red" | "sky";

// Colour stays on the icon chip; the main figure remains neutral and readable.
const TONE_CLASSES: Record<Tone, string> = {
  primary: "bg-primary-50 text-primary",
  emerald: "bg-emerald-50 text-emerald-700",
  amber: "bg-amber-50 text-amber-700",
  red: "bg-red-50 text-red-700",
  sky: "bg-sky-50 text-sky-700",
};

type StatCardProps = {
  title: string;
  value: ReactNode;
  icon?: ReactNode;
  hint?: string;
  tone?: Tone;
  actionLabel?: string;
} & ({ onClick: () => void; href?: never } | { href: string; onClick?: never });

export default function StatCard({ title, value, icon, hint, tone = "primary", onClick, href,
  actionLabel = "View list" }: StatCardProps) {
  const { tx } = useI18n();
  const label = tx(title);
  const action = tx(actionLabel);
  const interactive = Boolean(onClick || href);
  const className = `ui-stat-card group flex h-full flex-col gap-5 rounded-2xl border border-gray-200 bg-white p-5 text-start shadow-xs ${
    interactive
      ? "cursor-pointer transition-[border-color,box-shadow] hover:border-primary-300 hover:shadow-md focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-primary/30"
      : ""
  }`;
  const content = (
    <>
      <div className="flex items-start justify-between gap-3">
        <p className="text-sm font-medium leading-6 text-gray-600">{label}</p>
        {icon && (
          <span className={`ui-stat-icon grid h-11 w-11 shrink-0 place-items-center rounded-xl ${TONE_CLASSES[tone]}`}>
            {icon}
          </span>
        )}
      </div>
      <div className="min-w-0">
        <p className="text-[1.9rem] font-bold leading-tight tabular-nums tracking-tight text-gray-900">{typeof value === "string" ? tx(value) : value}</p>
        {hint && <p className="mt-1 text-xs leading-5 text-gray-500">{tx(hint)}</p>}
      </div>
      {interactive && (
        <span className="ui-stat-action mt-auto inline-flex items-center gap-1 text-xs font-semibold text-primary">
          {action}
          <Icon
            name="chevron-left"
            className="h-4 w-4 transition-transform motion-safe:group-hover:-translate-x-0.5"
          />
        </span>
      )}
    </>
  );
  if (onClick) return <button type="button" onClick={onClick} aria-haspopup="dialog"
    aria-label={`${label} — ${action}`} className={className}>{content}</button>;
  if (href) return <Link href={href} aria-label={`${label} — ${action}`} className={className}>{content}</Link>;
  return <div className={className}>{content}</div>;
}
