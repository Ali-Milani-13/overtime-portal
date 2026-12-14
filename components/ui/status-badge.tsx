"use client";

import { useI18n } from "@/context/language-context";

interface StatusBadgeProps {
  status: string | boolean | null | undefined;
}

interface ResolvedStatus {
  label: string;
  className: string;
}

const SUCCESS = "bg-emerald-50 text-emerald-800 ring-emerald-600/20";
const WARNING = "bg-amber-50 text-amber-800 ring-amber-600/25";
const DANGER = "bg-red-50 text-red-800 ring-red-600/20";
const NEUTRAL = "bg-gray-100 text-gray-700 ring-gray-500/20";
const INFO = "bg-sky-50 text-sky-800 ring-sky-600/20";

function resolveStatus(raw: string | boolean | null | undefined): ResolvedStatus {
  if (typeof raw === "boolean") {
    return raw ? { label: "Active", className: SUCCESS } : { label: "Inactive", className: NEUTRAL };
  }

  const value = (raw ?? "").toString().trim();
  if (!value) return { label: "-", className: NEUTRAL };

  const lower = value.toLowerCase();
  if (lower === "active") return { label: "Active", className: SUCCESS };
  if (lower === "inactive") return { label: "Inactive", className: NEUTRAL };

  // Order matters: "pending" before "approv" ("Pending … approval"), and "inactive" before "active".
  if (lower.includes("pending")) return { label: value, className: WARNING };
  if (lower.includes("reject")) return { label: value, className: DANGER };
  if (lower.includes("approv")) return { label: value, className: SUCCESS };
  if (lower.includes("inactive")) return { label: value, className: NEUTRAL };
  if (lower.includes("active")) return { label: value, className: SUCCESS };
  return { label: value, className: INFO };
}

export default function StatusBadge({ status }: StatusBadgeProps) {
  const { tx } = useI18n();
  const resolved = resolveStatus(status);
  return (
    <span
      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset ${resolved.className}`}
    >
      <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-current opacity-80" />
      {tx(resolved.label)}
    </span>
  );
}
