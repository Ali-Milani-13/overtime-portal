import { apiRequest, downloadApiFile } from "./http";

export type ReportStatus = "all" | "approved" | "rejected" | "pending";
export interface ReportFilters {
  fromMonth?: string;
  toMonth?: string;
  status: ReportStatus;
  thirdDepartmentIds: string[];
}
export interface ReportUnit { id: string; name: string; label: string }
export interface ReportTotals {
  requestCount: number; employeeCount: number; rowCount: number; totalHours: number; totalAmount: number;
  approvedAmount: number; pendingAmount: number; rejectedAmount: number; otherAmount: number;
}
export interface ReportGroup { key: string; label: string; totals: ReportTotals }
export interface ReportEmployee {
  employeeId: string; firstName: string; lastName: string; personalCode: number;
  thirdDepartmentId: string; thirdDepartmentName: string; totals: ReportTotals;
}
export interface OverallReport {
  reportId: string; generatedAt: string; periodLabel: string; statusLabel: string; departmentLabels: string[];
  filters: ReportFilters; summary: ReportTotals;
  departments: ReportGroup[]; months: ReportGroup[]; statuses: ReportGroup[]; employees: ReportEmployee[];
}

function query(filters: ReportFilters): string {
  const params = new URLSearchParams({ status: filters.status });
  if (filters.fromMonth) params.set("fromMonth", filters.fromMonth);
  if (filters.toMonth) params.set("toMonth", filters.toMonth);
  [...filters.thirdDepartmentIds].sort().forEach(id => params.append("thirdDepartmentIds", id));
  return `?${params.toString()}`;
}

export const overtimeReport = {
  units: () => apiRequest<ReportUnit[]>("/overtimereports/departments"),
  preview: (filters: ReportFilters) => apiRequest<OverallReport>(`/overtimereports/preview${query(filters)}`),
  download: (format: "pdf" | "excel", filters: ReportFilters) => downloadApiFile(
    `/overtimereports/export/${format}${query(filters)}`,
    `overtime-overall-${filters.fromMonth ?? "all"}-${filters.toMonth ?? "all"}-${filters.status}.${format === "pdf" ? "pdf" : "xlsx"}`
  ),
};
