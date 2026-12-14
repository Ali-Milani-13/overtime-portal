"use client";

import { useState } from "react";
import MainButton from "@/components/button";
import { useToast } from "@/components/ui/toast";
import { formatJalali } from "@/libs/utils/jalali";

export type CardExcelKind = "employee" | "request" | "detail" | "user" | "department" | "unit";
type Field = { key: string; label: string };
const fields: Record<CardExcelKind, Field[]> = {
  employee: [
    { key: "firstName", label: "First name" }, { key: "lastName", label: "Last name" },
    { key: "personalCode", label: "Employee number" }, { key: "nationalCode", label: "Employee reference" },
    { key: "assignedDepartmentName", label: "Workplace unit" },
    { key: "workLocation", label: "Work location" }, { key: "hireDate", label: "Start date" },
    { key: "isActive", label: "Status" },
  ],
  request: [
    { key: "thirdDepartmentName", label: "Unit" },
    { key: "overtimeMonth", label: "Overtime month" },
    { key: "submitedByUserName", label: "Recorded by" },
    { key: "detailsCount", label: "Headcount" },
    { key: "totalHours", label: "Total hours" },
    { key: "statusName", label: "Status" },
    { key: "createdAt", label: "Recorded on" },
  ],
  detail: [
    { key: "employeeName", label: "Full name" },
    { key: "personalCode", label: "Employee number" },
    { key: "overtimeDate", label: "Overtime date" },
    { key: "overtimeHours", label: "Overtime hours" },
  ],
  user: [
    { key: "employeeName", label: "Employee" }, { key: "userName", label: "Username" },
    { key: "roleName", label: "Role" }, { key: "phoneNumber", label: "Phone" },
    { key: "departmentName", label: "Department" },
    { key: "subDepartmentName", label: "Sub-department" },
    { key: "thirdDepartmentName", label: "Unit" },
  ],
  department: [{ key: "name", label: "Department" }, { key: "count", label: "Headcount" }],
  unit: [{ key: "thirdDepartmentName", label: "Unit" }, { key: "subDepartmentName", label: "Sub-department" }],
};

function safeCell(value: unknown, key: string): string | number {
  if (value == null) return "";
  if (key === "isActive") return value ? "Active" : "Inactive";
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "boolean") return value ? "Yes" : "No";
  let result = String(value);
  if (["overtimeMonth", "overtimeDate", "createdAt", "hireDate"].includes(key) && result) {
    const date = formatJalali(result);
    if (date !== "-") result = key === "overtimeMonth" ? date.slice(0, 7) : date;
  }
  // Protect users opening exported spreadsheets from formula injection.
  return /^[\s]*[=+@\-\t\r]/.test(result) ? `'${result}` : result;
}

interface Props<T extends object> {
  rows: readonly T[];
  kind: CardExcelKind;
  filename: string;
  text?: string;
}
export default function ExcelExportButton<T extends object>({ rows, kind, filename, text = "Export this list to Excel" }: Props<T>) {
  const [busy, setBusy] = useState(false);
  const toast = useToast();
  async function exportRows() {
    if (busy) return;
    setBusy(true);
    try {
      const XLSX = await import("xlsx");
      const data = rows.map((item) => Object.fromEntries(fields[kind].map(field => [
        field.label, safeCell((item as Record<string, unknown>)[field.key], field.key),
      ])));
      const worksheet = XLSX.utils.json_to_sheet(data.length ? data : [Object.fromEntries(fields[kind].map(f => [f.label, ""]))]);
      worksheet["!cols"] = fields[kind].map(field => ({ wch: Math.max(15, field.label.length * 2) }));
      worksheet["!dir"] = "ltr";
      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(workbook, worksheet, "Report");
      XLSX.writeFile(workbook, `${filename.replace(/[^\w.-]+/g, "-")}.xlsx`);
    } catch (cause) {
      toast.error(cause instanceof Error ? cause.message : "Could not create the Excel file");
    } finally { setBusy(false); }
  }
  return <MainButton type="button" size="sm" variant="outline" disabled={busy}
    text={busy ? "Preparing Excel..." : text} onClick={() => { void exportRows(); }} />;
}
