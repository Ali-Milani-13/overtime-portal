// Personnel import preview types (both Sheet1 (24 columns) and Sheet2 formats).
export interface EmployeeImportData {
  firstName: string; lastName: string; nationalId: string; personnelCode: string;
  assignedPosition: string; officialPosition: string;
  assignedDepartment: string; officialDepartment: string; phone: string;
  gender: string; birthDate: string; childrenCount: string; employmentType: string;
  educationLevel: string; officialRank: string; maritalStatus: string;
  positionLevel: string; veteranStatus: string; veteranRelation: string;
  hireDate: string; workLocation: string;
  overtimeHourlyRate: string; monthlyOvertimeQuota: string;
}
export interface EmployeeImportRow {
  rowNumber: number;
  data: EmployeeImportData;
  errors: string[];
}
export type EmployeeDraft = EmployeeImportData;
export interface OvertimeImportRow {
  unit?: string; employeeName?: string; hours?: number; date?: string; status?: string;
}
