"use client";

import { useEffect, useId, useState } from "react";
import MainButton from "@/components/button";
import TextField from "@/components/ui/text-field";
import { api } from "@/libs/api/services";
import type { Employee } from "@/libs/api/types";
import { normalizePersonnelSearch } from "@/libs/utils/personnel-search";

interface Props {
  value: Employee | null;
  onChange: (employee: Employee | null) => void;
  linkedEmployeeIds?: ReadonlySet<string>;
  disabled?: boolean;
}

export default function PersonnelLookup({ value, onChange, linkedEmployeeIds, disabled }: Props) {
  const id = useId();
  const [query, setQuery] = useState("");
  const [rows, setRows] = useState<Employee[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);
  const term = normalizePersonnelSearch(query);

  useEffect(() => {
    let cancelled = false;
    setRows([]); setError(""); setBusy(term.length >= 2);
    if (term.length < 2) return;
    const timer = window.setTimeout(async () => {
      try {
        const found = await api.employees.lookup(term);
        if (!cancelled) setRows(found);
      } catch (cause) {
        if (!cancelled) setError(cause instanceof Error ? cause.message : "The personnel search failed.");
      } finally { if (!cancelled) setBusy(false); }
    }, 300);
    return () => { cancelled = true; window.clearTimeout(timer); };
  }, [term, retry]);

  return <div className="space-y-3">
    <TextField id={`personnel-${id}`} label="Search by name, employee number or employee reference"
      value={query} disabled={disabled} placeholder="Enter at least two letters or digits"
      hint="Results appear as you type."
      onChange={event => setQuery(event.target.value)} />
    <div aria-live="polite" aria-busy={busy} className="text-sm">
      {busy && <p className="py-2 text-gray-500">Searching personnel files...</p>}
      {error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-red-700">{error}
        <button type="button" disabled={disabled} className="mr-3 font-bold underline" onClick={() => setRetry(v => v + 1)}>Try again</button>
      </p>}
      {!busy && !error && term.length >= 2 && rows.length === 0 && <p className="rounded-xl bg-gray-50 p-3">No personnel file was found.</p>}
    </div>
    {rows.length > 0 && <ul aria-label="Personnel search results" className="max-h-72 space-y-2 overflow-y-auto rounded-xl border border-gray-200 p-2">
      {rows.map(employee => {
        const linked = linkedEmployeeIds?.has(employee.id) && employee.id !== value?.id;
        const unavailable = employee.isActive === false;
        return <li key={employee.id}>
          <button type="button" disabled={disabled || unavailable} aria-pressed={value?.id === employee.id}
            onClick={() => onChange(employee)} className={`ui-personnel-result flex w-full flex-wrap items-center justify-between gap-2 rounded-lg border p-3 text-right disabled:opacity-60 ${value?.id === employee.id ? "border-primary bg-primary/5" : "border-gray-100 hover:border-primary/40"}`}>
            <span><strong>{employee.firstName} {employee.lastName}</strong>
              <span className="mt-1 block text-xs text-gray-500">Employee number: <bdi dir="ltr">{String(employee.personalCode)}</bdi> · Employee reference: <bdi dir="ltr">{employee.nationalCode}</bdi></span>
            </span>
            <span className="text-xs font-bold">{employee.isActive === false ? "Inactive file" : linked ? "Select file (already has an account)" : value?.id === employee.id ? "Selected" : "Select file"}</span>
          </button>
        </li>;
      })}
    </ul>}
    {value && <div className="ui-personnel-selection flex flex-wrap items-center justify-between gap-3 rounded-xl border border-primary/20 bg-primary/5 p-4 text-sm">
      <span>Selected file: <strong>{value.firstName} {value.lastName}</strong> · <bdi>{String(value.personalCode)}</bdi></span>
      <dl className="grid w-full gap-2 text-xs sm:grid-cols-2">
        <div><dt>Employee reference</dt><dd><bdi>{value.nationalCode}</bdi></dd></div>
        <div><dt>Phone</dt><dd><bdi>{value.mobile}</bdi></dd></div>
        <div><dt>Work unit</dt><dd>{value.assignedDepartmentName || "—"}</dd></div>
        <div><dt>Position</dt><dd>{value.assignedPositionName || "—"}</dd></div>
      </dl>
      <MainButton type="button" size="sm" variant="outline" text="Clear selection" disabled={disabled} onClick={() => onChange(null)} />
    </div>}
  </div>;
}
