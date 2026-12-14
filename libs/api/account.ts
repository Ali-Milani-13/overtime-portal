import { apiRequest } from "./http";
import type { Employee } from "./types";

export interface AccountProfile {
  id: string; userName: string; roleName: string; phoneNumber: string | null; email: string | null;
  employeeId: string | null; employee: Employee | null; hasSignature: boolean; passwordMinimumLength: number;
  departmentName: string | null; subDepartmentName: string | null; thirdDepartmentName: string | null;
}

export const account = {
  profile: () => apiRequest<AccountProfile>("/account/profile"),
  changePassword: (payload: { currentPassword: string; newPassword: string; confirmPassword: string }) =>
    apiRequest<{ message: string }>("/account/change-password", { method: "POST", body: JSON.stringify(payload) }),
};
