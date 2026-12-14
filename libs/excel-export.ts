import * as XLSX from "xlsx";
import type { OvertimeImportRow } from "@/types/Overtime.type";
import type { OvertimeRequest } from "@/libs/api/types";

const statusLabels: Record<string, string> = {
  approved: "Approved by HR",
  sent_to_finance: "Sent to finance",
  finance_approved: "Final finance approval",
};

type ExportRow =
  | OvertimeImportRow
  | (OvertimeRequest & { employeeName?: string; hours?: number; date?: string; unit?: string; status?: string });

function normalize(row: ExportRow) {
  const r = row as unknown as Record<string, unknown>;
  const unit =
    (r.unit as string) ?? (r.thirdDepartmentName as string) ?? "";
  const employeeName =
    (r.employeeName as string) ?? (r.submitedByUserName as string) ?? "";
  const hours =
    (r.hours as number) ?? (r.totalHours as number) ?? 0;
  const date =
    (r.date as string) ??
    (typeof r.createdAt === "string"
      ? new Date(r.createdAt as string).toLocaleDateString("en-GB")
      : "");
  const statusKey =
    (r.status as string) ?? (r.statusName as string) ?? "";
  return {
    "Unit": unit,
    "Employee": employeeName,
    "Overtime hours": hours,
    "Submitted on": date,
    "Status": statusLabels[statusKey] ?? statusKey,
  };
}

/** Client-side fallback export. Prefer backend export endpoints (api.overtime.exportFinance / api.statistics.export). */
export default function exportFinanceOvertime(rows: ExportRow[]) {
  const data = rows.map(normalize);
  const ws = XLSX.utils.json_to_sheet(data);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "Overtime");
  XLSX.writeFile(wb, "overtime-report.xlsx");
}
