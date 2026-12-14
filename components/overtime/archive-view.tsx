"use client";

import SearchableSelect from "@/components/ui/searchable-select";

import { useEffect, useMemo, useState } from "react";
import ExcelJS from "exceljs";
import PageHeader from "@/components/page-header";
import MainButton from "@/components/button";
import DataTable, { type Column } from "@/components/data-table";
import StatusBadge from "@/components/ui/status-badge";
import Modal from "@/components/ui/modal";
import Icon from "@/components/ui/icon";
import LoadingSpinner from "@/components/ui/loading-spinner";
import JalaliMonthPicker, { type JalaliMonth } from "@/components/ui/jalali-month-picker";
import DownloadActions from "./download-actions";
import OverallOvertimeReport from "./overall-report";
import { useToast } from "@/components/ui/toast";
import { api } from "@/libs/api/services";
import {
  unwrapPage,
  type OvertimeRequest,
  type OvertimeRequestDetail,
  type ThirdDepartment,
} from "@/libs/api/types";
import { classifyOvertimeStatus } from "@/libs/utils/overtime";
import { formatJalali, jalaliMonthRange } from "@/libs/utils/jalali";
import { triggerBlobDownload } from "@/libs/utils/download";

interface ArchiveViewProps {
  title: string;
  subtitle?: string;
  /** Server Excel export — only finance and the director may call this endpoint */
  serverExport?: boolean;
}

const MAX_DETAIL_FETCHES = 200;

function requestDate(request: OvertimeRequest): Date {
  if (request.overtimeMonth) {
    const value = new Date(request.overtimeMonth);
    if (!Number.isNaN(value.getTime())) return value;
  }
  return new Date(request.createdAt);
}

function endOfDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate(), 23, 59, 59, 999);
}

export default function ArchiveView({ title, subtitle, serverExport = false }: ArchiveViewProps) {
  const toast = useToast();
  const [view, setView] = useState<"archive" | "report">("archive");
  const [loading, setLoading] = useState(true);
  const [requests, setRequests] = useState<OvertimeRequest[]>([]);
  const [units, setUnits] = useState<ThirdDepartment[]>([]);
  const [unitFilter, setUnitFilter] = useState("");
  const [fromMonth, setFromMonth] = useState<JalaliMonth | null>(null);
  const [toMonth, setToMonth] = useState<JalaliMonth | null>(null);
  const [statusScope, setStatusScope] = useState<"approved" | "all">("approved");
  const [nameSearch, setNameSearch] = useState("");
  const [detailsCache, setDetailsCache] = useState<Record<string, OvertimeRequestDetail[]>>({});
  const [detailsLoading, setDetailsLoading] = useState(false);
  const [detailFor, setDetailFor] = useState<OvertimeRequest | null>(null);
  const [detailRows, setDetailRows] = useState<OvertimeRequestDetail[] | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [serverExporting, setServerExporting] = useState(false);

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      api.overtime.getAllPages(),
      api.thirdDepartments.getAll({ pageSize: 500 }),
    ])
      .then(([overtimeResult, unitsResult]) => {
        if (cancelled) return;
        setRequests(overtimeResult);
        setUnits(unwrapPage(unitsResult));
        setLoading(false);
      })
      .catch((cause: Error) => {
        if (!cancelled) toast.error(cause.message || "Could not load the archive");
        setLoading(false);
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const term = nameSearch.trim();

  const baseRows = useMemo(() => {
    let rows = requests;
    if (statusScope === "approved") {
      rows = rows.filter(
        (request) => classifyOvertimeStatus(request.statusName) === "financeApproved"
      );
    }
    if (unitFilter) {
      rows = rows.filter((request) => request.thirdDepartmentId === unitFilter);
    }
    const start = fromMonth ? jalaliMonthRange(fromMonth.jy, fromMonth.jm).from : null;
    const end = toMonth ? endOfDay(jalaliMonthRange(toMonth.jy, toMonth.jm).to) : null;
    if (start || end) {
      rows = rows.filter((request) => {
        const time = requestDate(request).getTime();
        if (start && time < start.getTime()) return false;
        if (end && time > end.getTime()) return false;
        return true;
      });
    }
    return rows;
  }, [requests, statusScope, unitFilter, fromMonth, toMonth]);

  // Employee name search: request lines are loaded lazily and cached
  useEffect(() => {
    if (term.length < 2) return;
    const missing = baseRows
      .filter((request) => !detailsCache[request.id])
      .slice(0, MAX_DETAIL_FETCHES);
    if (missing.length === 0) return;

    let cancelled = false;
    setDetailsLoading(true);
    Promise.all(missing.map((request) => api.overtime.getById(request.id).catch(() => null))).then(
      (results) => {
        if (cancelled) return;
        setDetailsCache((current) => {
          const next = { ...current };
          missing.forEach((request, index) => {
            next[request.id] = results[index]?.details ?? [];
          });
          return next;
        });
        setDetailsLoading(false);
      }
    );
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [term, baseRows]);

  const visibleRows = useMemo(() => {
    if (term.length < 2) return baseRows;
    const lower = term.toLowerCase();
    return baseRows.filter((request) => {
      const unit = (request.thirdDepartmentName ?? "").toLowerCase();
      const submitter = (request.submitedByUserName ?? "").toLowerCase();
      if (unit.includes(lower) || submitter.includes(lower)) return true;
      const details = detailsCache[request.id] ?? [];
      return details.some(
        (detail) =>
          (detail.employeeName ?? "").toLowerCase().includes(lower) ||
          String(detail.personalCode ?? "").includes(term)
      );
    });
  }, [baseRows, term, detailsCache]);

  const openDetails = async (request: OvertimeRequest) => {
    setDetailFor(request);
    setDetailRows(null);
    setDetailLoading(true);
    try {
      const full = await api.overtime.getById(request.id);
      const details = full?.details ?? detailsCache[request.id] ?? [];
      setDetailsCache((current) => ({ ...current, [request.id]: details }));
      setDetailRows(details);
    } catch (cause) {
      toast.error(cause instanceof Error ? cause.message : "Could not load the details");
      setDetailRows([]);
    } finally {
      setDetailLoading(false);
    }
  };

  // Client-side Excel export of the filtered rows (available to every role)
  const handleClientExport = async () => {
    if (visibleRows.length === 0) {
      toast.error("There are no rows to export");
      return;
    }
    setExporting(true);
    try {
      const workbook = new ExcelJS.Workbook();
      const sheet = workbook.addWorksheet("Archive", { views: [{ rightToLeft: true }] });
      const headers = [
        "Unit",
        "Overtime month",
        "Submitted by",
        "Headcount",
        "Total hours",
        "Total amount",
        "Status",
        "Submitted on",
      ];
      const widths = [28, 16, 20, 14, 14, 16, 28, 14];
      headers.forEach((header, index) => {
        const cell = sheet.getCell(1, index + 1);
        cell.value = header;
        cell.font = { bold: true, color: { argb: "FFFFFFFF" } };
        cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF1F4E79" } };
        cell.alignment = { horizontal: "center", vertical: "middle" };
        sheet.getColumn(index + 1).width = widths[index] ?? 20;
      });
      visibleRows.forEach((request, rowIndex) => {
        const month = request.overtimeMonth
          ? formatJalali(request.overtimeMonth).substring(0, 7)
          : "-";
        const values = [
          request.thirdDepartmentName,
          month,
          request.submitedByUserName,
          request.detailsCount,
          request.totalHours,
          request.totalAmount,
          request.statusName,
          formatJalali(request.createdAt),
        ];
        values.forEach((value, columnIndex) => {
          sheet.getCell(rowIndex + 2, columnIndex + 1).value = value;
        });
      });
      const detailSheet = workbook.addWorksheet("Overtime lines", { views: [{ rightToLeft: true, state: "frozen", ySplit: 1 }] });
      detailSheet.addRow(["Full name", "Employee number", "Employee reference", "Unit", "Overtime month", "Overtime date", "Hours", "Recorded rate (EUR)", "Recorded amount (EUR)", "Status", "Request ID", "Line ID", "Notes", "Recorded level", "Recorded hour cap"]);
      detailSheet.getRow(1).eachCell(cell => {
        cell.font = { bold: true, color: { argb: "FFFFFFFF" } };
        cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF1F4E79" } };
        cell.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
      });
      detailSheet.columns.forEach(column => { column.width = 24; });
      detailSheet.getColumn(1).width = 32;
      detailSheet.getColumn(3).numFmt = "@";
      detailSheet.getColumn(11).width = 40;
      detailSheet.getColumn(12).width = 40;
      // Keep the request summary and include personnel identifiers for every
      // selected request, fetching in bounded batches without a record cap.
      for (let start = 0; start < visibleRows.length; start += 10) {
        const batch = visibleRows.slice(start, start + 10);
        const fullRequests = await Promise.all(batch.map(request => api.overtime.getById(request.id)));
        fullRequests.forEach((full, index) => {
          if (!full || !Array.isArray(full.details)) throw new Error("Could not load overtime details for the export.");
          const request = batch[index];
          full.details.forEach(detail => detailSheet.addRow([
            detail.employeeName || "", detail.personalCode ?? "", String(detail.nationalCode ?? ""), request.thirdDepartmentName,
            formatJalali(detail.overtimeDate).substring(0, 7), formatJalali(detail.overtimeDate), detail.overtimeHours,
            detail.hourlyRateAtTime ?? 0, detail.totalAmount ?? 0, request.statusName, request.id, detail.id, detail.description || "",
            detail.overtimeLevelNameAtTime ?? "", detail.monthlyOvertimeQuotaAtTime ?? "",
          ]));
        });
      }
      detailSheet.autoFilter = { from: "A1", to: `M${detailSheet.rowCount}` };
      const buffer = await workbook.xlsx.writeBuffer();
      triggerBlobDownload(
        new Blob([buffer as unknown as ArrayBuffer], {
          type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        }),
        `overtime-archive-${Date.now()}.xlsx`
      );
      toast.success("Excel file downloaded (current filters)");
    } catch (cause) {
      toast.error(cause instanceof Error ? cause.message : "Could not export to Excel");
    } finally {
      setExporting(false);
    }
  };

  // Server export — finance-approved records, filtered by period and unit
  const handleServerExport = async () => {
    setServerExporting(true);
    try {
      await api.overtime.exportFinance({
        fromDate: fromMonth ? jalaliMonthRange(fromMonth.jy, fromMonth.jm).from : undefined,
        toDate: toMonth ? jalaliMonthRange(toMonth.jy, toMonth.jm).to : undefined,
        thirdDepartmentId: unitFilter || undefined,
      });
      toast.success("Server Excel export downloaded");
    } catch (cause) {
      toast.error(cause instanceof Error ? cause.message : "Could not download the server Excel export");
    } finally {
      setServerExporting(false);
    }
  };

  const columns: Column<OvertimeRequest>[] = [
    { key: "thirdDepartmentName", label: "Unit" },
    {
      key: "overtimeMonth",
      label: "Overtime month",
      align: "center",
      render: (value) => (
        <span dir="ltr">{value ? formatJalali(String(value)).substring(0, 7) : "-"}</span>
      ),
    },
    { key: "submitedByUserName", label: "Submitted by" },
    { key: "detailsCount", label: "People", align: "center", isFormattedNumber: true },
    { key: "totalHours", label: "Hours", align: "center", isFormattedNumber: true },
    { key: "createdAt", label: "Submitted on", align: "center", render: (value) => <span dir="ltr">{formatJalali(String(value))}</span> },
    { key: "statusName", label: "Status", align: "center", render: (value) => <StatusBadge status={String(value)} /> },
  ];

  return (
    <div className="flex flex-col gap-8">
      <PageHeader title={title} subtitle={view === "report" ? "All records, filtered by calendar month, status and organisational unit" : subtitle ?? "Search and filter by unit, calendar month and employee"}>
        {view === "archive" && <>
        <MainButton
          variant="outline"
          onClick={handleClientExport}
          disabled={exporting || loading}
          aria-busy={exporting}
          text={
            <>
              {exporting ? <LoadingSpinner /> : <Icon name="download" className="h-4 w-4" />}
              {exporting ? "Preparing Excel..." : "Export Excel (current filter)"}
            </>
          }
        />
        {serverExport && (
          <MainButton
            onClick={handleServerExport}
            disabled={serverExporting}
            aria-busy={serverExporting}
            text={
              <>
                {serverExporting ? <LoadingSpinner /> : <Icon name="download" className="h-4 w-4" />}
                {serverExporting ? "Preparing Excel..." : "Combined Excel of finance-approved records"}
              </>
            }
          />
        )}
        </>}
      </PageHeader>

      <div role="tablist" aria-label="Archive view" className="flex w-fit max-w-full gap-1 rounded-2xl border border-gray-200 bg-white p-1.5 shadow-sm">
        <button type="button" role="tab" aria-selected={view === "archive"} aria-controls="archive-content" onClick={() => setView("archive")} className={`flex items-center gap-2 rounded-xl px-4 py-3 text-sm font-bold transition-colors ${view === "archive" ? "bg-primary text-white" : "text-gray-500 hover:bg-gray-50"}`}><Icon name="archive" className="h-4 w-4" />Request archive</button>
        <button type="button" role="tab" aria-selected={view === "report"} aria-controls="archive-content" onClick={() => setView("report")} className={`flex items-center gap-2 rounded-xl px-4 py-3 text-sm font-bold transition-colors ${view === "report" ? "bg-primary text-white" : "text-gray-500 hover:bg-gray-50"}`}><Icon name="chart" className="h-4 w-4" />Full report and export</button>
      </div>

      <div id="archive-content" role="tabpanel">
      {view === "report" ? <OverallOvertimeReport /> : <div className="flex flex-col gap-8">
      <div className="flex flex-wrap items-end gap-4 rounded-2xl border border-gray-200 bg-white p-4 shadow-sm">
        <div className="min-w-[220px]">
          <SearchableSelect label="Unit" compact value={unitFilter} onChange={setUnitFilter}
            placeholder="All units" options={units.map(unit => ({ value: unit.id, label: unit.thirdDepartmentName }))} />
        </div>

        <div className="min-w-[220px]">
          <label className="mb-1.5 block text-xs font-bold text-gray-600">From month</label>
          <JalaliMonthPicker value={fromMonth} onChange={setFromMonth} allowEmpty emptyLabel="All" />
        </div>

        <div className="min-w-[220px]">
          <label className="mb-1.5 block text-xs font-bold text-gray-600">To month</label>
          <JalaliMonthPicker value={toMonth} onChange={setToMonth} allowEmpty emptyLabel="All" />
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-bold text-gray-600">Status</label>
          <select
            value={statusScope}
            onChange={(event) =>
              setStatusScope(event.target.value as "approved" | "all")
            }
            className="rounded-xl border border-gray-200 bg-white px-3 py-2.5 text-sm focus:border-primary focus:outline-none"
          >
            <option value="approved">Finance approval only</option>
            <option value="all">All statuses</option>
          </select>
        </div>

        <div className="min-w-[240px] flex-1">
          <label className="mb-1.5 block text-xs font-bold text-gray-600">
            Search (unit / submitter / employee)
          </label>
          <div className="relative">
            <svg
              className="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth={2}
            >
              <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-4.35-4.35M17 10a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
            <input
              value={nameSearch}
              onChange={(event) => setNameSearch(event.target.value)}
              placeholder="Employee, unit or submitter..."
              className="w-full rounded-xl border border-gray-200 bg-white py-2.5 pl-4 pr-10 text-sm focus:border-primary focus:outline-none"
            />
          </div>
        </div>

        {detailsLoading && (
          <p className="text-xs text-gray-400">Loading details for search...</p>
        )}
      </div>

      {loading ? (
        <div className="flex items-center justify-center rounded-2xl border border-gray-200 bg-white py-24 text-sm text-gray-500">
          Loading...
        </div>
      ) : (
        <DataTable
          columns={columns}
          data={visibleRows}
          getRowId={(row) => row.id}
          emptyText="No records match these filters"
          pageSize={20}
          rowActions={(row) => (
            <>
              <button
                type="button"
                title="Details"
                onClick={() => openDetails(row)}
                className="rounded-lg p-2 text-gray-400 transition-colors hover:bg-primary/10 hover:text-primary"
              >
                <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M15 12a3 3 0 11-6 0 3 3 0 016 0zM2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z"
                  />
                </svg>
              </button>
              <DownloadActions requestId={row.id} variant="icons" />
            </>
          )}
        />
      )}

      <Modal
        open={detailFor !== null}
        onClose={() => setDetailFor(null)}
        size="lg"
        title={detailFor ? `Overtime details — ${detailFor.thirdDepartmentName}` : ""}
        footer={detailFor ? <DownloadActions requestId={detailFor.id} /> : null}
      >
        {detailFor && (
          <div className="flex flex-col gap-5">
            <div className="grid gap-3 rounded-2xl bg-gray-50 p-4 text-sm sm:grid-cols-2">
              <p>
                <span className="text-gray-500">Overtime month: </span>
                <span className="font-bold" dir="ltr">
                  {detailFor.overtimeMonth
                    ? formatJalali(detailFor.overtimeMonth).substring(0, 7)
                    : "-"}
                </span>
              </p>
              <p>
                <span className="text-gray-500">Submitted by: </span>
                <span className="font-bold">{detailFor.submitedByUserName}</span>
              </p>
              <p>
                <span className="text-gray-500">Headcount: </span>
                <span className="font-bold">
                  {(detailFor.detailsCount ?? 0).toLocaleString("en-GB")}
                </span>
              </p>
              <p>
                <span className="text-gray-500">Total hours: </span>
                <span className="font-bold">
                  {(detailFor.totalHours ?? 0).toLocaleString("en-GB")}
                </span>
              </p>
            </div>

            {detailLoading ? (
              <p className="py-8 text-center text-sm text-gray-400">Loading details...</p>
            ) : (detailRows ?? []).length === 0 ? (
              <p className="py-8 text-center text-sm text-gray-400">
                Employee lines are not available for this request.
              </p>
            ) : (
              <div className="overflow-x-auto rounded-2xl border border-gray-100">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-gray-100 bg-gray-50/60 text-xs text-gray-500">
                      <th className="px-4 py-3 text-right font-bold">Employee</th>
                      <th className="px-4 py-3 text-center font-bold">Employee number</th>
                      <th className="px-4 py-3 text-center font-bold">Overtime hours</th>
                      <th className="px-4 py-3 text-center font-bold">Recorded level and cap</th>

                    </tr>
                  </thead>
                  <tbody>
                    {(detailRows ?? []).map((detail) => (
                      <tr key={detail.id} className="border-b border-gray-50 last:border-0">
                        <td className="px-4 py-3 text-gray-700">{detail.employeeName ?? "-"}</td>
                        <td className="px-4 py-3 text-center">
                          <span dir="ltr">{detail.personalCode ?? "-"}</span>
                        </td>
                        <td className="px-4 py-3 text-center font-bold text-gray-800">
                          {detail.overtimeHours?.toLocaleString("en-GB") ?? "-"}
                        </td>
                        <td className="px-4 py-3 text-center">
                          {detail.overtimeLevelNameAtTime ?? "Legacy record / no level"}
                          {detail.monthlyOvertimeQuotaAtTime != null && <span className="block text-xs text-gray-500">
                            Cap: {detail.monthlyOvertimeQuotaAtTime === 0 && detail.overtimeLevelIdAtTime == null
                              ? "No cap" : `${detail.monthlyOvertimeQuotaAtTime.toLocaleString("en-GB")} hours`}
                          </span>}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </Modal>
      </div>}
      </div>
    </div>
  );
}
