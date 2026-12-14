import type { EmployeeDraft } from "@/types/Overtime.type";

export type EmployeeStatus = "active" | "inactive";

export default interface Employee extends EmployeeDraft {
  id: number;
  status: EmployeeStatus;
}
