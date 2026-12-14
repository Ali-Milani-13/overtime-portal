"use client";

import { useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent } from "react";
import { createPortal } from "react-dom";
import { normalizeDigits } from "@/libs/auth/digits";
import Icon from "@/components/ui/icon";
import { controlClass, errorClass, hintClass, labelClass, labelCompactClass } from "@/components/ui/field-styles";
import { useI18n } from "@/context/language-context";

interface SearchableSelectProps {
  label: string;
  options: { value: string; label: string }[];
  value: string;
  onChange: (value: string) => void;
  name?: string;
  id?: string;
  placeholder?: string;
  required?: boolean;
  disabled?: boolean;
  error?: string;
  hint?: string;
  compact?: boolean;
}

function searchText(value: string): string {
  return normalizeDigits(value).replace(/\u200c/g, " ").trim().toLocaleLowerCase("en-GB");
}

export default function SearchableSelect({
  label, options, value, onChange, name, id, placeholder = "Select",
  required, disabled, error, hint, compact,
}: SearchableSelectProps) {
  const { tx } = useI18n();
  const generatedId = useId();
  const selectId = id ?? name ?? `select-${generatedId}`;
  const listId = `${selectId}-options`;
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const [position, setPosition] = useState<CSSProperties>({});
  const trigger = useRef<HTMLButtonElement>(null);
  const popup = useRef<HTMLDivElement>(null);
  const search = useRef<HTMLInputElement>(null);
  const matches = useMemo(() => {
    const terms = searchText(query).split(/\s+/).filter(Boolean);
    return options.filter(option => terms.every(term => {
      const original = searchText(option.label);
      const translated = searchText(tx(option.label));
      return original.includes(term) || translated.includes(term);
    }));
  }, [options, query, tx]);
  const choices = query.trim() ? matches : [{ value: "", label: placeholder }, ...matches];
  const currentIndex = Math.min(activeIndex, Math.max(0, choices.length - 1));
  const selected = options.find(option => option.value === value);

  const placePopup = useCallback(() => {
    const rect = trigger.current?.getBoundingClientRect();
    if (!rect) return;
    const below = window.innerHeight - rect.bottom - 12;
    const above = rect.top - 12;
    const upwards = below < 200 && above > below;
    const width = Math.min(Math.max(rect.width, 220), window.innerWidth - 16);
    setPosition({
      left: Math.max(8, Math.min(rect.right - width, window.innerWidth - width - 8)),
      width, maxHeight: Math.max(100, Math.min(320, upwards ? above : below)),
      ...(upwards ? { bottom: window.innerHeight - rect.top + 4 } : { top: rect.bottom + 4 }),
    });
  }, []);

  function openPopup() {
    if (disabled) return;
    setQuery("");
    const index = options.findIndex(option => option.value === value);
    setActiveIndex(index < 0 ? 0 : index + 1);
    placePopup();
    setOpen(true);
  }

  function closePopup(restoreFocus = false) {
    setOpen(false);
    if (restoreFocus) trigger.current?.focus();
  }

  function choose(option: { value: string }) {
    onChange(option.value);
    closePopup(true);
  }

  function handleKeys(event: KeyboardEvent) {
    if (event.key === "Escape") {
      event.preventDefault(); event.stopPropagation(); closePopup(true);
    } else if (event.key === "Tab") {
      closePopup(true);
    } else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      const direction = event.key === "ArrowDown" ? 1 : -1;
      setActiveIndex(index => Math.max(0, Math.min(choices.length - 1, index + direction)));
    } else if (event.key === "Enter") {
      event.preventDefault();
      if (choices[currentIndex]) choose(choices[currentIndex]);
    }
  }

  useLayoutEffect(() => {
    if (!open) return;
    search.current?.focus();
    const outside = (event: PointerEvent) => {
      const node = event.target as Node;
      if (!trigger.current?.contains(node) && !popup.current?.contains(node)) setOpen(false);
    };
    document.addEventListener("pointerdown", outside);
    window.addEventListener("resize", placePopup);
    window.addEventListener("scroll", placePopup, true);
    return () => {
      document.removeEventListener("pointerdown", outside);
      window.removeEventListener("resize", placePopup);
      window.removeEventListener("scroll", placePopup, true);
    };
  }, [open, placePopup]);

  useEffect(() => { if (disabled) setOpen(false); }, [disabled]);
  useEffect(() => {
    if (open) document.getElementById(`${listId}-${currentIndex}`)?.scrollIntoView({ block: "nearest" });
  }, [open, currentIndex, listId, query]);

  return (
    <div className="w-full">
      <label id={`${selectId}-label`} htmlFor={selectId} className={compact ? labelCompactClass : labelClass}>
        {tx(label)}{required && <span aria-hidden="true" className="ms-1 text-red-500">*</span>}
      </label>
      {name && <input type="hidden" name={name} value={value} />}
      <button ref={trigger} id={selectId} type="button" role="combobox"
        aria-labelledby={`${selectId}-label`} aria-haspopup="listbox" aria-controls={listId}
        aria-expanded={open} aria-required={required} aria-invalid={Boolean(error)} disabled={disabled}
        onClick={() => open ? closePopup() : openPopup()}
        onKeyDown={event => {
          if (["ArrowDown", "ArrowUp"].includes(event.key)) { event.preventDefault(); openPopup(); }
        }}
        className={`flex items-center justify-between gap-3 text-start ${controlClass({ error: Boolean(error), compact })} ${selected || !value ? "" : "text-amber-700"}`}>
        <span className={`min-w-0 truncate ${selected ? "" : "text-gray-400"}`}>{selected ? tx(selected.label) : (value ? tx("The current selection is not in the list") : tx(placeholder))}</span>
        <Icon name="chevron-down" className={`h-4 w-4 shrink-0 text-gray-400 transition-transform ${open ? "rotate-180" : ""}`} />
      </button>
      {error ? <p className={errorClass}>{tx(error)}</p>
        : hint ? <p className={hintClass}>{tx(hint)}</p> : null}
      {open && createPortal(
        <div ref={popup} dir="ltr" style={position} className="ui-select-popup fixed z-[80] flex flex-col overflow-hidden rounded-xl border border-gray-200 bg-white shadow-xl motion-safe:animate-fade-in">
          <div className="shrink-0 border-b border-gray-100 p-2">
            <div className="relative">
              <Icon name="search" className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
              <input ref={search} type="search" autoComplete="off" value={query}
                aria-label={tx(`Search ${label}`)} aria-controls={listId}
                aria-activedescendant={choices.length ? `${listId}-${currentIndex}` : undefined}
                onKeyDown={handleKeys} onChange={event => { setQuery(event.target.value); setActiveIndex(0); }}
                placeholder={tx("Search...")} className="h-9 w-full rounded-lg border border-gray-200 bg-gray-50 ps-9 pe-3 text-sm outline-none transition-colors focus:border-primary focus:bg-white" />
            </div>
          </div>
          <div id={listId} role="listbox" aria-label={label} className="min-h-0 overflow-y-auto p-1">
            {choices.map((option, index) => (
              <button key={option.value} id={`${listId}-${index}`} type="button" role="option" tabIndex={-1}
                aria-selected={option.value === value} onClick={() => choose(option)}
                className={`flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-start text-sm ${index === currentIndex ? "bg-primary-50 text-primary-800" : "text-gray-700 hover:bg-gray-50"} ${option.value === value ? "font-semibold" : ""}`}>
                <span className={option.value === "" ? "text-gray-500" : ""}>{tx(option.label)}</span>
                {option.value === value && option.value !== "" && <Icon name="check" className="h-4 w-4 shrink-0 text-primary" />}
              </button>
            ))}
            {choices.length === 0 && <p role="status" className="px-3 py-5 text-center text-sm text-gray-500">{tx("No matches.")}</p>}
          </div>
        </div>, document.body,
      )}
    </div>
  );
}
