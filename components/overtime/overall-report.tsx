"use client";

import { useEffect, useRef, useState } from "react";
import MainButton from "@/components/button";
import DataTable, { type Column } from "@/components/data-table";
import Icon from "@/components/ui/icon";
import LoadingSpinner from "@/components/ui/loading-spinner";
import JalaliMonthCalendar from "@/components/ui/jalali-month-calendar";
import type { JalaliMonth } from "@/components/ui/jalali-month-picker";
import SearchableMultiSelect from "@/components/ui/searchable-multi-select";
import { useToast } from "@/components/ui/toast";
import { overtimeReport, type OverallReport, type ReportEmployee, type ReportFilters, type ReportGroup, type ReportStatus, type ReportUnit } from "@/libs/api/overtime-report";
import { currentJalali, formatJalaliLong } from "@/libs/utils/jalali";

const ALL: ReportFilters = { status: "all", thirdDepartmentIds: [] };
const monthKey = (value: JalaliMonth | null): string | undefined => value ? `${value.jy}-${String(value.jm).padStart(2, "0")}` : undefined;
const filterKey = (value: ReportFilters) => JSON.stringify({ ...value, thirdDepartmentIds: [...value.thirdDepartmentIds].sort() });
const number = (value: number) => value.toLocaleString("en-GB");
type Breakdown = "departments" | "months" | "statuses";

function groupColumns(label: string): Column<ReportGroup>[] {
  return [
    { key: "label", label },
    ...([
      ["requestCount", "Unique requests"], ["employeeCount", "Unique employees"], ["totalHours", "Hours"],
       
       
    ] as const).map(([key, label]) => ({ key, label, align: "center" as const, render: (_: unknown, row: ReportGroup) => number(row.totals[key]) })),
  ];
}
const employeeColumns: Column<ReportEmployee>[] = [
  { key: "firstName", label: "First name" }, { key: "lastName", label: "Last name" },
  { key: "personalCode", label: "Employee number", align: "center" }, { key: "thirdDepartmentName", label: "Requesting unit" },
  ...([
    ["requestCount", "Unique requests"], ["totalHours", "Hours"],
      
  ] as const).map(([key, label]) => ({ key, label, align: "center" as const, render: (_: unknown, row: ReportEmployee) => number(row.totals[key]) })),
];

export default function OverallOvertimeReport() {
  const toast = useToast();
  const [from, setFrom] = useState<JalaliMonth | null>(null);
  const [to, setTo] = useState<JalaliMonth | null>(null);
  const [status, setStatus] = useState<ReportStatus>("all");
  const [selectedUnits, setSelectedUnits] = useState<string[]>([]);
  const [units, setUnits] = useState<ReportUnit[]>([]);
  const [unitsError, setUnitsError] = useState("");
  const [report, setReport] = useState<OverallReport | null>(null);
  const [applied, setApplied] = useState<ReportFilters>(ALL);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [exporting, setExporting] = useState<"pdf" | "excel" | null>(null);
  const [breakdown, setBreakdown] = useState<Breakdown>("departments");
  const previewBusy = useRef(false);
  const exportBusy = useRef(false);
  const filters: ReportFilters = { fromMonth: monthKey(from), toMonth: monthKey(to), status, thirdDepartmentIds: selectedUnits };
  const dirty = filterKey(filters) !== filterKey(applied);
  const invalidRange = Boolean(filters.fromMonth && filters.toMonth && filters.fromMonth > filters.toMonth);
  const controlsDisabled = loading || exporting !== null;

  useEffect(() => {
    let cancelled = false;
    overtimeReport.units().then(result => { if (!cancelled) setUnits(result); })
      .catch(cause => { if (!cancelled) setUnitsError(cause instanceof Error ? cause.message : "Could not load units."); });
    overtimeReport.preview(ALL).then(result => { if (!cancelled) { setReport(result); setApplied(ALL); } })
      .catch(cause => { if (!cancelled) setError(cause instanceof Error ? cause.message : "Could not load the report."); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, []);

  async function applyFilters() {
    if (previewBusy.current || exportBusy.current || invalidRange) return;
    previewBusy.current = true;
    setLoading(true); setError("");
    const selected = { ...filters, thirdDepartmentIds: [...selectedUnits] };
    try {
      const result = await overtimeReport.preview(selected);
      setReport(result); setApplied(selected);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not load the report.");
    } finally { previewBusy.current = false; setLoading(false); }
  }

  async function download(format: "pdf" | "excel") {
    if (exportBusy.current || loading || dirty || !report || error) return;
    exportBusy.current = true; setExporting(format);
    try {
      await overtimeReport.download(format, applied);
      toast.success(`The full ${format === "pdf" ? "PDF" : "Excel"} report has been downloaded.`);
    } catch (cause) { toast.error(cause instanceof Error ? cause.message : "Could not export the report."); }
    finally { exportBusy.current = false; setExporting(null); }
  }

  function clearFilters() { setFrom(null); setTo(null); setStatus("all"); setSelectedUnits([]); }
  function currentMonth() { const current = currentJalali(); const month = { jy: current.jy, jm: current.jm }; setFrom(month); setTo(month); }

  return <section aria-label="Full overtime report" className="flex flex-col gap-6">
    <div className="relative overflow-hidden rounded-3xl border border-primary/20 bg-gradient-to-l from-primary/10 via-white to-white p-6 sm:p-8">
      <div className="pointer-events-none absolute -left-12 -top-12 h-48 w-48 rounded-full border-[24px] border-primary/5" aria-hidden />
      <div className="relative flex flex-wrap items-start justify-between gap-6">
        <div className="max-w-2xl">
          <div className="mb-3 flex items-center gap-2 text-xs font-bold text-primary"><Icon name="chart" className="h-5 w-5" />Management and finance report</div>
          <h2 className="text-2xl font-bold text-gray-900">Full overtime report</h2>
          <p className="mt-3 text-sm leading-7 text-gray-500">An overview of all recorded overtime, broken down by unit, month and employee. Choose a period and a status, then download the full report as PDF or Excel.</p>
        </div>
      </div>
    </div>

    <div className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm sm:p-6">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <h3 className="text-sm font-bold text-gray-800">Report scope</h3>
        <div className="flex gap-3 text-xs font-bold">
          <button type="button" disabled={controlsDisabled} onClick={currentMonth} className="rounded-lg px-2 py-1 text-primary hover:bg-primary/5 disabled:opacity-50">Current month</button>
          <button type="button" disabled={controlsDisabled} onClick={clearFilters} className="rounded-lg px-2 py-1 text-gray-500 hover:bg-gray-50 disabled:opacity-50">All records</button>
        </div>
      </div>
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <JalaliMonthCalendar label="From month" value={from} onChange={setFrom} disabled={controlsDisabled} />
        <JalaliMonthCalendar label="To month" value={to} onChange={setTo} disabled={controlsDisabled} />
        <label className="min-w-0 text-xs font-bold text-gray-600">Overtime status
          <select aria-label="Overtime status" value={status} onChange={event => setStatus(event.target.value as ReportStatus)} disabled={controlsDisabled}
            className="mt-2 block w-full rounded-xl border border-gray-200 bg-white px-4 py-3 text-sm font-normal text-gray-800 focus:border-primary focus:outline-none disabled:opacity-50">
            <option value="all">All statuses</option><option value="approved">Final finance approval</option><option value="rejected">Rejected (HR / finance)</option><option value="pending">Awaiting approval</option>
          </select>
        </label>
        <SearchableMultiSelect label="Units" options={units.map(unit => ({ value: unit.id, label: unit.label }))} value={selectedUnits} onChange={setSelectedUnits} disabled={controlsDisabled || Boolean(unitsError)} />
      </div>
      {selectedUnits.length > 0 && <div className="mt-4 flex flex-wrap gap-2" aria-label="Selected units">
        {selectedUnits.map(id => <button type="button" key={id} disabled={controlsDisabled} aria-label={`Remove ${units.find(unit => unit.id === id)?.name ?? "unit"}`}
          onClick={() => setSelectedUnits(selectedUnits.filter(value => value !== id))} className="inline-flex max-w-full items-center gap-2 rounded-full bg-primary/5 px-3 py-1.5 text-xs text-primary"><span className="truncate">{units.find(unit => unit.id === id)?.name ?? id}</span><Icon name="close" className="h-3 w-3 shrink-0" /></button>)}
      </div>}
      {unitsError && <div role="alert" className="mt-3 text-sm text-red-600">{unitsError} <button type="button" className="font-bold underline" onClick={() => overtimeReport.units().then(result => { setUnits(result); setUnitsError(""); }).catch(cause => setUnitsError(cause.message))}>Reload units</button></div>}
      {invalidRange && <p role="alert" className="mt-3 text-sm font-bold text-red-600">The start month must be the same as or before the end month.</p>}
      <div className="mt-5 flex flex-wrap items-center justify-between gap-4 border-t border-gray-100 pt-5">
        <p className="text-xs leading-6 text-gray-400">The range includes the whole of the start month and the whole of the end month. With no range selected, every record is included.</p>
        <MainButton type="button" onClick={applyFilters} disabled={controlsDisabled || invalidRange} aria-busy={loading} size="sm">
          {loading ? <LoadingSpinner /> : <Icon name="chart" className="h-4 w-4" />}{loading ? "Preparing the report..." : "Show report"}
        </MainButton>
      </div>
    </div>

    {error && <div role="alert" className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-red-100 bg-red-50 p-5 text-sm text-red-700"><span>{error}</span><MainButton size="sm" variant="outline" onClick={applyFilters} disabled={controlsDisabled || invalidRange}>Try again</MainButton></div>}
    {dirty && report && <p role="status" className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">The filters have changed. Choose Show report to refresh the preview and enable export.</p>}
    {loading && !report && <div role="status" className="flex items-center justify-center gap-3 rounded-2xl border border-gray-200 bg-white py-16 text-sm text-gray-500"><LoadingSpinner />Analysing overtime records...</div>}

    {report && <div className={`flex flex-col gap-6 ${loading ? "opacity-50" : ""}`} aria-busy={loading}>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div><h3 className="font-bold text-gray-800">{report.periodLabel}</h3><p className="mt-1 text-xs leading-6 text-gray-500">{report.statusLabel} · {report.departmentLabels.length > 3 ? `${number(report.departmentLabels.length)} units` : report.departmentLabels.join(", ")}</p></div>
        <div className="flex flex-wrap gap-2">
          {(["pdf", "excel"] as const).map(format => <MainButton key={format} type="button" size="sm" variant={format === "pdf" ? "outline" : "primary"}
            disabled={loading || exporting !== null || dirty || Boolean(error)} aria-busy={exporting === format} onClick={() => download(format)}>
            {exporting === format ? <LoadingSpinner /> : <Icon name="download" className="h-4 w-4" />}
            {exporting === format ? `Preparing ${format === "pdf" ? "PDF" : "Excel"}...` : `Download ${format === "pdf" ? "PDF" : "Excel"} report`}
          </MainButton>)}
        </div>
      </div>

      <dl className="grid grid-cols-2 gap-3 rounded-2xl border border-gray-200 bg-white p-5 sm:grid-cols-4">
        {([["Unique requests", report.summary.requestCount], ["Unique employees", report.summary.employeeCount], ["Overtime rows", report.summary.rowCount], ["Total hours", report.summary.totalHours]] as const).map(([label, value]) => <div key={label} className="border-r-2 border-primary/20 pr-3"><dt className="text-xs text-gray-500">{label}</dt><dd className="mt-2 text-2xl font-bold tabular-nums text-gray-800">{number(value)}</dd></div>)}
      </dl>

      {report.summary.rowCount === 0 ? <div className="rounded-2xl border border-dashed border-gray-200 bg-white py-12 text-center"><Icon name="archive" className="mx-auto h-9 w-9 text-gray-300" /><h3 className="mt-3 font-bold text-gray-700">No records match the filters.</h3><p className="mt-2 text-sm text-gray-400">Change the period, status or units. You can still export an empty report.</p></div> : <>
        <section aria-label="Overtime analysis" className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-3"><h3 className="text-base font-bold text-gray-800">Overtime analysis</h3>
            <div role="tablist" aria-label="Analysis" className="inline-flex rounded-xl border border-gray-200 bg-white p-1">
              {([["departments", "Units"], ["months", "Months"], ["statuses", "Statuses"]] as const).map(([key, label]) => <button key={key} type="button" role="tab" aria-selected={breakdown === key} aria-controls="overtime-analysis" onClick={() => setBreakdown(key)} className={`rounded-lg px-4 py-2 text-xs font-bold ${breakdown === key ? "bg-primary text-white" : "text-gray-500 hover:bg-gray-50"}`}>{label}</button>)}
            </div>
          </div>
          <div id="overtime-analysis" role="tabpanel"><DataTable key={`${breakdown}-${report.reportId}`} columns={groupColumns(breakdown === "departments" ? "Requesting unit" : breakdown === "months" ? "Calendar month" : "Status")}
            data={report[breakdown]} getRowId={row => row.key} pageSize={10} /></div>
          <p className="text-xs leading-6 text-gray-400">Unique employees cannot be summed across months and units; one person may appear in several groups. The unit on each row is the unit on the original request.</p>
        </section>
        <section aria-label="Employee totals" className="flex flex-col gap-3"><h3 className="text-base font-bold text-gray-800">Employees by unit</h3><p className="text-xs text-gray-400">Searching this table only filters the preview. The full export uses the report-scope filters.</p>
          <DataTable key={report.reportId} columns={employeeColumns} data={report.employees} getRowId={row => `${row.employeeId}-${row.thirdDepartmentId}`}
            searchKeys={["firstName", "lastName", "personalCode", "thirdDepartmentName"]} searchPlaceholder="Search the employee preview..." pageSize={20} />
        </section>
      </>}
      <div className="flex flex-wrap justify-between gap-3 border-t border-gray-200 pt-4 text-xs leading-6 text-gray-400"><span>Preview: {formatJalaliLong(report.generatedAt)} · the export uses the latest saved records.</span><span dir="ltr">{report.reportId}</span></div>
    </div>}
  </section>;
}
