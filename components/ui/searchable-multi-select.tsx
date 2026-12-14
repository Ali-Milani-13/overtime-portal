"use client";

import { useEffect, useId, useRef, useState } from "react";
import Icon from "@/components/ui/icon";
import { controlClass, labelCompactClass } from "@/components/ui/field-styles";
import { useI18n } from "@/context/language-context";

interface Props {
  label: string;
  options: { value: string; label: string }[];
  value: string[];
  onChange: (value: string[]) => void;
  disabled?: boolean;
}
const normalize = (value: string) => value.replace(/\u064A/g, "\u06CC").replace(/\u0643/g, "\u06A9").replace(/\u200c/g, " ").trim().toLowerCase();

export default function SearchableMultiSelect({ label, options, value, onChange, disabled }: Props) {
  const { tx } = useI18n();
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const searchInput = useRef<HTMLInputElement>(null);
  const id = useId();
  useEffect(() => {
    if (!open) return;
    searchInput.current?.focus();
    const outside = (event: PointerEvent) => { if (!root.current?.contains(event.target as Node)) setOpen(false); };
    const escape = (event: KeyboardEvent) => { if (event.key === "Escape") { setOpen(false); trigger.current?.focus(); } };
    document.addEventListener("pointerdown", outside); document.addEventListener("keydown", escape);
    return () => { document.removeEventListener("pointerdown", outside); document.removeEventListener("keydown", escape); };
  }, [open]);
  const visible = options.filter(option => {
    const query = normalize(search);
    return normalize(option.label).includes(query) || normalize(tx(option.label)).includes(query);
  });
  const summary = value.length === 0
    ? tx("All units")
    : value.length === 1
      ? tx(options.find(option => option.value === value[0])?.label ?? "One unit")
      : tx(`${value.length.toLocaleString("en-GB")} units selected`);
  return <div ref={root} className="relative min-w-0">
    <label id={`${id}-label`} className={labelCompactClass}>{tx(label)}</label>
    <button type="button" ref={trigger} disabled={disabled} aria-labelledby={`${id}-label ${id}-value`}
      aria-haspopup="dialog" aria-expanded={open} aria-controls={`${id}-options`} onClick={() => { setSearch(""); setOpen(!open); }}
      className={`flex items-center justify-between gap-2 text-start ${controlClass({ compact: true })}`}>
      <span id={`${id}-value`} className="truncate">{summary}</span>
      <Icon name="chevron-down" className={`h-4 w-4 shrink-0 text-gray-400 transition-transform ${open ? "rotate-180" : ""}`} />
    </button>
    {open && <div id={`${id}-options`} role="dialog" aria-label={tx(`Select ${label}`)} className="absolute end-0 top-full z-40 mt-1.5 w-full min-w-[260px] max-w-[calc(100vw-3rem)] rounded-xl border border-gray-200 bg-white p-2.5 shadow-xl motion-safe:animate-fade-in">
      <div className="relative mb-2">
        <Icon name="search" className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
        <input ref={searchInput} value={search} onChange={event => setSearch(event.target.value)} aria-label={tx(`Search ${label}`)} placeholder={tx("Search by unit or office name...")}
          className="h-9 w-full rounded-lg border border-gray-200 bg-gray-50 ps-9 pe-3 text-sm transition-colors focus:border-primary focus:bg-white focus:outline-none" />
      </div>
      <button type="button" onClick={() => onChange([])} className="mb-1.5 w-full rounded-lg bg-gray-50 py-2 text-xs font-semibold text-primary transition-colors hover:bg-primary-50">{tx("All units / Clear selection")}</button>
      <div className="max-h-64 overflow-y-auto">
        {visible.map(option => <label key={option.value} className="flex cursor-pointer items-start gap-2.5 rounded-lg px-2.5 py-2.5 text-sm leading-6 text-gray-700 hover:bg-gray-50">
          <input type="checkbox" checked={value.includes(option.value)} onChange={() => onChange(value.includes(option.value) ? value.filter(id => id !== option.value) : [...value, option.value])} className="mt-1.5" />
          <span>{tx(option.label)}</span>
        </label>)}
        {visible.length === 0 && <p className="py-6 text-center text-xs text-gray-500">{tx("No unit found.")}</p>}
      </div>
      <p className="mt-2 border-t border-gray-100 pt-2 text-xs text-gray-500">{tx("No selection means all units")}</p>
    </div>}
  </div>;
}
