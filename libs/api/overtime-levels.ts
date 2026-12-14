import { apiRequest, buildQuery } from "./http";

export interface OvertimeLevel {
  id: number;
  name: string;
  hours: number;
  effectiveFrom: string;
  revision: number;
}
export interface EmployeeOvertimePolicy {
  employeeId: string;
  overtimeLevelId: number | null;
  overtimeLevelName: string | null;
  monthlyOvertimeQuota: number;
  effectiveFrom: string | null;
  hoursRevision: number | null;
  assignmentRevision: number;
}
export interface LevelRevision {
  id: number;
  levelId: number;
  hours?: number;
  employeeId?: string;
  effectiveFrom: string;
  createdAt: string;
  createdBy: string;
}
export interface LevelCatalog {
  period: string;
  currentMonth: string;
  levels: OvertimeLevel[];
}

export const overtimeLevelsApi = {
  catalog: (period?: string) =>
    apiRequest<LevelCatalog>(`/overtime-levels${buildQuery({ period })}`),
  policies: (period?: string, thirdDepartmentId?: string) =>
    apiRequest<EmployeeOvertimePolicy[]>(`/employees/overtime-policies${buildQuery({ period, thirdDepartmentId })}`),
  history: (employeeId?: string) =>
    apiRequest<LevelRevision[]>(`/overtime-levels/history${buildQuery({ employeeId })}`),
  changeHours: (id: number, hours: number, effectiveFrom: string, expectedRevision: number) =>
    apiRequest<void>(`/overtime-levels/${id}/hours`, {
      method: "PUT", body: JSON.stringify({ hours, effectiveFrom, expectedRevision }),
    }),
  assign: (employeeId: string, levelId: number, effectiveFrom: string, expectedRevision: number) =>
    apiRequest<void>(`/overtime-levels/employees/${employeeId}`, {
      method: "PUT", body: JSON.stringify({ levelId, effectiveFrom, expectedRevision }),
    }),
  // Intentionally no demo-overview API action: test-data generation is disabled.

};
