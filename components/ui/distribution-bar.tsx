"use client";

import Icon from "@/components/ui/icon";

interface DistributionBarProps {
  label: string;
  count: number;
  total: number;
  tone?: string;
  onClick?: () => void;
  ariaLabel?: string;
}

export default function DistributionBar({
  label,
  count,
  total,
  tone = "bg-primary",
  onClick,
  ariaLabel,
}: DistributionBarProps) {
  const percent = total > 0 ? Math.round((count / total) * 100) : 0;
  const content = (
    <>
      <div className="flex items-center justify-between gap-3 text-xs">
        <span className="font-semibold text-gray-700">{label}</span>
        <span className="tabular-nums text-gray-500">
          {count.toLocaleString("en-GB")} people ({percent.toLocaleString("en-GB")}%)
        </span>
      </div>
      <div className="mt-2 h-2 overflow-hidden rounded-full bg-gray-100">
        <div className={`h-full rounded-full transition-[width] duration-500 ${tone}`} style={{ width: `${percent}%` }} />
      </div>
      {onClick && (
        <span className="mt-2.5 inline-flex items-center gap-1 text-xs font-semibold text-primary">
          View list
          <Icon name="chevron-left" className="h-3.5 w-3.5 transition-transform motion-safe:group-hover:-translate-x-0.5" />
        </span>
      )}
    </>
  );
  return onClick ? (
    <button type="button" onClick={onClick} aria-label={ariaLabel ?? `Show people: ${label}`} aria-haspopup="dialog"
      className="ui-distribution group block w-full cursor-pointer rounded-xl border border-gray-200 bg-white p-3.5 text-start transition-[border-color,box-shadow] hover:border-primary-300 hover:shadow-sm focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-primary/30">
      {content}
    </button>
  ) : <div>{content}</div>;
}
