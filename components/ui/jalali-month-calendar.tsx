"use client";

import { useEffect, useId, useRef, useState } from "react";
import { currentJalali, JALALI_MONTHS, jalaliYearOptions } from "@/libs/utils/jalali";
import type { JalaliMonth } from "./jalali-month-picker";
import Icon from "./icon";

interface Props {
  label: string;
  value: JalaliMonth | null;
  onChange: (value: JalaliMonth | null) => void;
  disabled?: boolean;
}

export default function JalaliMonthCalendar({ label, value, onChange, disabled }: Props) {
  const [open, setOpen] = useState(false);
  const [year, setYear] = useState(value?.jy ?? currentJalali().jy);
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const id = useId();
  useEffect(() => {
    if (!open) return;
    const outside = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key === "Escape") { setOpen(false); trigger.current?.focus(); }
    };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", escape);
    };
  }, [open]);
  return <div ref={root} className="relative min-w-0">
    <label id={`${id}-label`} className="mb-2 block text-xs font-bold text-gray-600">{label}</label>
    <button ref={trigger} type="button" disabled={disabled} aria-labelledby={`${id}-label ${id}-value`}
      aria-haspopup="dialog" aria-expanded={open} aria-controls={`${id}-calendar`}
      onClick={() => { if (!open) setYear(value?.jy ?? currentJalali().jy); setOpen(!open); }}
      className="flex w-full items-center justify-between gap-3 rounded-xl border border-gray-200 bg-white px-4 py-3 text-sm hover:border-primary/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 disabled:opacity-50">
      <span id={`${id}-value`} className={value ? "font-bold text-gray-800" : "text-gray-400"}>
        {value ? `${JALALI_MONTHS[value.jm - 1]} ${value.jy.toLocaleString("en-GB", { useGrouping: false })}` : "No limit"}
      </span>
      <Icon name="clock" className="h-4 w-4 shrink-0 text-primary" />
    </button>
    {open && <div id={`${id}-calendar`} role="dialog" aria-label={`Calendar for ${label}`}
      className="absolute right-0 top-full z-40 mt-2 w-72 max-w-[calc(100vw-3rem)] rounded-2xl border border-gray-200 bg-white p-4 shadow-xl">
      <div className="mb-4 flex items-center gap-2">
        <button type="button" aria-label={`Previous year, ${label}`} disabled={year <= 1300} onClick={() => setYear(year - 1)} className="rounded-lg px-2 py-1.5 text-primary hover:bg-primary/10 disabled:opacity-30">‹</button>
        <select aria-label={`Year, ${label}`} value={year} onChange={event => setYear(Number(event.target.value))}
          className="min-w-0 flex-1 rounded-xl border border-gray-200 px-3 py-2 text-center text-sm font-bold focus:border-primary focus:outline-none">
          {jalaliYearOptions(1300, 1500).map(item => <option key={item} value={item}>{item.toLocaleString("en-GB", { useGrouping: false })}</option>)}
        </select>
        <button type="button" aria-label={`Next year, ${label}`} disabled={year >= 1500} onClick={() => setYear(year + 1)} className="rounded-lg px-2 py-1.5 text-primary hover:bg-primary/10 disabled:opacity-30">›</button>
      </div>
      <div className="grid grid-cols-3 gap-2">
        {JALALI_MONTHS.map((month, index) => <button type="button" key={month}
          aria-pressed={value?.jy === year && value?.jm === index + 1}
          onClick={() => { onChange({ jy: year, jm: index + 1 }); setOpen(false); trigger.current?.focus(); }}
          className={`rounded-xl px-2 py-3 text-xs font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 ${value?.jy === year && value?.jm === index + 1 ? "bg-primary text-white" : "bg-gray-50 text-gray-700 hover:bg-primary/10 hover:text-primary"}`}>{month}</button>)}
      </div>
      <button type="button" onClick={() => { onChange(null); setOpen(false); trigger.current?.focus(); }} className="mt-3 w-full rounded-lg py-2 text-xs text-gray-500 hover:bg-gray-50">Clear the month limit</button>
    </div>}
  </div>;
}
