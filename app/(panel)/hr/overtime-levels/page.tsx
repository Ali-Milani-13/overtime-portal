"use client";

import { useEffect, useRef, useState } from "react";
import PageHeader from "@/components/page-header";
import LinkButton from "@/components/linkButton";
import DataTable, { type Column } from "@/components/data-table";
import MainButton from "@/components/button";
import Modal from "@/components/ui/modal";
import JalaliDatePicker from "@/components/ui/jalali-date-picker";
import { useToast } from "@/components/ui/toast";
import { api } from "@/libs/api/services";
import { type Employee, unwrapPage } from "@/libs/api/types";
import { overtimeLevelsApi, type OvertimeLevel, type LevelCatalog, type EmployeeOvertimePolicy, type LevelRevision } from "@/libs/api/overtime-levels";
import { normalizeDigits } from "@/libs/auth/digits";
import { dateToJalali, jalaliMonthLabel, jalaliMonthRange, toIsoDateString, formatJalali } from "@/libs/utils/jalali";

type Person = Employee & { assignmentRevision: number };
type Editor = { kind: "hours"; level: OvertimeLevel } | { kind: "assignment"; person: Person };
const number = (value: number) => value.toLocaleString("en-GB");
const civilDate = (value: string) => {
  const [y, m, d] = value.slice(0, 10).split("-").map(Number);
  return new Date(y, m - 1, d);
};
const monthName = (value: string) => {
  if (value.startsWith("0001")) return "Initial default";
  const date = dateToJalali(civilDate(value));
  return jalaliMonthLabel(date.jy, date.jm);
};

export default function OvertimeLevelsPage() {
  const toast = useToast();
  const [period, setPeriod] = useState<Date | null>(null);
  const [catalog, setCatalog] = useState<LevelCatalog | null>(null);
  const [people, setPeople] = useState<Person[]>([]);
  const [history, setHistory] = useState<LevelRevision[]>([]);
  const [personHistory, setPersonHistory] = useState<LevelRevision[] | null>(null);
  const [historyName, setHistoryName] = useState("");
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyError, setHistoryError] = useState("");
  const [editor, setEditor] = useState<Editor | null>(null);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [saveError, setSaveError] = useState("");
  const [saving, setSaving] = useState(false);
  const [reload, setReload] = useState(0);
  const busy = useRef(false);
  const historyRequest = useRef(0);
  const periodKey = period ? toIsoDateString(period) : undefined;

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setLoadError("");
    void (async () => {
      try {
        const result = await overtimeLevelsApi.catalog(periodKey);
        const [employees, policies, revisions] = await Promise.all([
          api.employees.getAll(), overtimeLevelsApi.policies(result.period), overtimeLevelsApi.history(),
        ]);
        if (cancelled) return;
        const byId = new Map<string, EmployeeOvertimePolicy>(policies.map(p => [p.employeeId, p]));
        const rows = unwrapPage(employees).map(employee => {
          const policy = byId.get(employee.id);
          if (!policy) throw new Error("The overtime level for one employee could not be loaded. Try again.");
          return {
            ...employee,
            monthlyOvertimeQuota: policy.monthlyOvertimeQuota,
            overtimeLevelId: policy.overtimeLevelId,
            overtimeLevelName: policy.overtimeLevelName,
            overtimeLevelEffectiveFrom: policy.effectiveFrom,
            assignmentRevision: policy.assignmentRevision,
          };
        });
        setCatalog(result);
        setPeople(rows);
        setHistory(revisions);
      } catch (cause) {
        if (!cancelled) setLoadError(cause instanceof Error ? cause.message : "The information could not be loaded.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [periodKey, reload]);

  const effectiveDate = catalog?.period;
  const writable = Boolean(catalog && catalog.period.slice(0, 10) >= catalog.currentMonth.slice(0, 10));
  const unavailable = loading || saving || !!loadError || !writable;
  const unassigned = people.filter(person => person.overtimeLevelId == null).length;
  const validHours = /^\d+$/.test(input) && Number.isSafeInteger(Number(input)) && Number(input) <= 744;
  const validLevel = catalog?.levels.some(level => level.id === Number(input)) ?? false;

  function edit(next: Editor) {
    if (unavailable) return;
    setEditor(next);
    setInput(String(next.kind === "hours" ? next.level.hours : next.person.overtimeLevelId ?? ""));
    setSaveError("");
  }

  async function save() {
    if (!editor || !effectiveDate || unavailable || busy.current ||
      !(editor.kind === "hours" ? validHours : validLevel)) return;
    busy.current = true;
    setSaving(true);
    setSaveError("");
    try {
      if (editor.kind === "hours") {
        await overtimeLevelsApi.changeHours(editor.level.id, Number(input), effectiveDate, editor.level.revision);
      } else {
        await overtimeLevelsApi.assign(editor.person.id, Number(input), effectiveDate, editor.person.assignmentRevision);
      }
      setEditor(null);
      setReload(value => value + 1);
      toast.success("Saved. Records from earlier calendar months were left unchanged.");
    } catch (cause) {
      setSaveError(cause instanceof Error ? cause.message : "The change could not be saved.");
    } finally {
      busy.current = false;
      setSaving(false);
    }
  }

  async function showHistory(person: Person) {
    const request = ++historyRequest.current;
    setHistoryName(`${person.firstName} ${person.lastName}`);
    setPersonHistory([]);
    setHistoryError("");
    setHistoryLoading(true);
    try {
      const result = await overtimeLevelsApi.history(person.id);
      if (historyRequest.current === request) setPersonHistory(result);
    } catch (cause) {
      if (historyRequest.current === request) setHistoryError(cause instanceof Error ? cause.message : "The history could not be loaded.");
    } finally {
      if (historyRequest.current === request) setHistoryLoading(false);
    }
  }

  const columns: Column<Person>[] = [
    { key: "firstName", label: "First name" },
    { key: "lastName", label: "Last name" },
    { key: "personalCode", label: "Employee number", align: "center" },
    { key: "assignedDepartmentName", label: "Unit" },
    { key: "assignedPositionName", label: "Organisational post" },
    { key: "overtimeLevelName", label: "Overtime level", render: (_, person) =>
      person.overtimeLevelName || <span className="font-bold text-amber-700">Level required</span> },
    { key: "monthlyOvertimeQuota", label: "Hour cap for the selected month", align: "center", render: (_, person) =>
      person.overtimeLevelId == null && person.monthlyOvertimeQuota === 0 ? "No cap (legacy)" : number(person.monthlyOvertimeQuota) },
  ];

  return (
    <div className="flex flex-col gap-8">
      <PageHeader title="Overtime levels" subtitle="Pay level is independent of the organisational post. HR chooses the level for each employee.">
        <LinkButton href="/hr/overtime-overview" variant="outline" text="Level overview" />
      </PageHeader>
      <section className="rounded-2xl border border-gray-200 bg-white p-6">
        <div className="flex flex-wrap items-end gap-5">
          <div className="w-full sm:max-w-xs">
            <JalaliDatePicker label="Month to view and apply the change" name="level-period"
              value={period ?? (catalog ? civilDate(catalog.period) : null)}
              disabled={saving || editor !== null}
              onChange={date => {
                if (!date) { setPeriod(null); return; }
                const { jy, jm } = dateToJalali(date);
                setPeriod(jalaliMonthRange(jy, jm).from);
              }}
              hint="Pick any day. The change takes effect from the first day of that calendar month." />
          </div>
          <MainButton variant="outline" text="Refresh" onClick={() => setReload(v => v + 1)} disabled={loading || saving || editor !== null} />
        </div>
        <p className="mt-5 text-sm leading-7 text-gray-600">
          Changing a level's hours applies to everyone on that level from the selected calendar month, unless a later month already has its own change.
          Hours already saved on overtime requests are not rewritten.
        </p>
        {!loading && !writable && catalog && <p role="status" className="mt-3 font-bold text-amber-700">Past calendar months are view only.</p>}
      </section>

      {loadError ? <div role="alert" className="rounded-2xl bg-red-50 p-5 text-red-700">{loadError}</div> :
        loading ? <p role="status" className="py-12 text-center text-gray-500">Loading levels and employees...</p> : <>
          <section className="overflow-hidden rounded-2xl border border-gray-200 bg-white">
            <div className="border-b border-gray-100 p-5">
              <h2 className="text-lg font-bold">Level hours in {catalog ? monthName(catalog.period) : ""}</h2>
              <p className="mt-2 text-sm text-gray-500">0 hours means this level is not allowed overtime.</p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-gray-50"><tr><th className="p-4">Overtime level</th><th className="p-4">Hours per month</th><th className="p-4">This version from</th><th className="p-4">Actions</th></tr></thead>
                <tbody>{catalog?.levels.map(level => <tr key={level.id} className="border-t border-gray-100">
                  <td className="p-4 font-bold">{level.name}</td>
                  <td className="p-4 text-xl font-bold tabular-nums">{number(level.hours)}</td>
                  <td className="p-4">{monthName(level.effectiveFrom)}</td>
                  <td className="p-4"><MainButton size="sm" variant="outline" text="Edit hours"
                    aria-label={`Edit hours for ${level.name}`} disabled={unavailable} onClick={() => edit({ kind: "hours", level })} /></td>
                </tr>)}</tbody>
              </table>
            </div>
          </section>
          <section>
            <h2 className="mb-3 text-lg font-bold">Assign levels to employees</h2>
            {unassigned > 0 && <p className="mb-4 rounded-xl bg-amber-50 p-4 text-sm leading-7 text-amber-800">
              {number(unassigned)} people have no level in the selected month. Their previous cap is kept. A level is never inferred from the organisational post.
            </p>}
            <DataTable columns={columns} data={people} getRowId={row => row.id}
              searchKeys={["firstName", "lastName", "personalCode", "assignedDepartmentName"]}
              searchPlaceholder="Search by name, employee number or unit..." pageSize={20}
              filters={[{ key: "overtimeLevelId", label: "Overtime level", options: catalog?.levels.map(l => ({ value: String(l.id), label: l.name })) ?? [] }]}
              rowActions={person => <div className="flex gap-2">
                <MainButton size="sm" text="Set level" disabled={unavailable} onClick={() => edit({ kind: "assignment", person })} />
                <MainButton size="sm" variant="outline" text="History" onClick={() => { void showHistory(person); }} />
              </div>} />
          </section>
          <details className="rounded-2xl border border-gray-200 bg-white p-5">
            <summary className="cursor-pointer text-base font-bold">History of level hours, including future changes</summary>
            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-left text-sm"><thead><tr><th className="p-3">Level</th><th className="p-3">Hours</th><th className="p-3">From month</th><th className="p-3">Revision</th></tr></thead>
                <tbody>{history.map(row => <tr key={row.id} className="border-t border-gray-100">
                  <td className="p-3">{catalog?.levels.find(l => l.id === row.levelId)?.name}</td>
                  <td className="p-3">{number(row.hours ?? 0)}</td><td className="p-3">{monthName(row.effectiveFrom)}</td><td className="p-3">{number(row.id)}</td>
                </tr>)}</tbody></table>
            </div>
          </details>
        </>}

      <Modal open={editor !== null} onClose={() => { if (!busy.current) setEditor(null); }}
        title={editor?.kind === "hours" ? `Edit hours for ${editor.level.name}` : "Set overtime level"}
        footer={<><MainButton variant="outline" text="Cancel" disabled={saving} onClick={() => setEditor(null)} />
          <MainButton text={saving ? "Saving..." : "Confirm and save"} disabled={saving || !(editor?.kind === "hours" ? validHours : validLevel)} onClick={() => { void save(); }} /></>}>
        <div className="space-y-5">
          <p className="text-sm leading-7">The change takes effect from {effectiveDate ? monthName(effectiveDate) : ""}. Earlier calendar months, and hours already saved on requests, stay as they are.</p>
          {editor?.kind === "hours" ? <>
            <label htmlFor="level-hours" className="block font-bold">Monthly cap (0 to 744 hours)</label>
            <input id="level-hours" inputMode="numeric" dir="ltr" value={input} disabled={saving}
              onChange={event => setInput(normalizeDigits(event.target.value))}
              className="w-full rounded-xl border border-gray-300 p-3 text-base" />
            <p className="text-sm text-gray-600">This sets the hours for everyone on this level from the selected calendar month.</p>
          </> : editor ? <>
            <p className="font-bold">{editor.person.firstName} {editor.person.lastName}</p>
            <p className="text-sm text-gray-500">Organisational post: {editor.person.assignedPositionName || "Not recorded"} (unchanged)</p>
            <label htmlFor="employee-level" className="block font-bold">Overtime level</label>
            <select id="employee-level" value={input} disabled={saving} onChange={event => setInput(event.target.value)}
              className="w-full rounded-xl border border-gray-300 p-3 text-base">
              <option value="">Select a level</option>
              {catalog?.levels.map(level => <option key={level.id} value={level.id}>{level.name} ({number(level.hours)} hours)</option>)}
            </select>
          </> : null}
          {saveError && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{saveError} If someone else saved at the same time, close this window and refresh.</p>}
        </div>
      </Modal>
      <Modal open={personHistory !== null} onClose={() => { historyRequest.current++; setPersonHistory(null); }} title={`Level history: ${historyName}`}>
        {historyLoading ? <p role="status">Loading history...</p> : historyError ? <p role="alert">{historyError}</p> :
          personHistory?.length === 0 ? <p>No level has been assigned yet.</p> :
            <div className="space-y-4">{personHistory?.map(row => <div key={row.id} className="rounded-xl bg-gray-50 p-4">
              <p className="font-bold">{catalog?.levels.find(l => l.id === row.levelId)?.name}</p>
              <p className="mt-2 text-sm">From {monthName(row.effectiveFrom)}, recorded on {formatJalali(row.createdAt)}, revision {number(row.id)}</p>
            </div>)}</div>}
      </Modal>
    </div>
  );
}
