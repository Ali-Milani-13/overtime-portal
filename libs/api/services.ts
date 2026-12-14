import { getThirdDepartmentIdFromToken } from "./backend";
import { readSession } from "@/libs/auth/session";
import { apiRequest as request, buildQuery, downloadApiFile as downloadFile } from "./http";
import { toIsoDateString } from "@/libs/utils/jalali";
import type {
  CreateEmployeePayload,
  CreateOvertimePayload,
  CreateUserPayload,
  QuickCreateUserPayload,
  Department,
  DepartmentPayload,
  Employee,
  EmployeeListParams,
  LoginLog,
  LoginResponse,
  OvertimeListParams,
  OvertimeRequest,
  PagedResult,
  Position,
  PositionPayload,
  Sign,
  SubDepartment,
  SubDepartmentPayload,
  ThirdDepartment,
  ThirdDepartmentPayload,
  UpdateEmployeePayload,
  UpdateUserPayload,
  User,
  VerifyOtpResponse,
} from "./types";

function getList<T>(
  path: string,
  params: Record<string, string | number | undefined | null> = {}
): Promise<PagedResult<T>> {
  return request<PagedResult<T>>(`${path}${buildQuery(params)}`);
}

function currentStoredRole(): string | null {
  return readSession()?.user.role ?? null;
}

function guardOvertimeAccess(feature: string): void {
  if (currentStoredRole() === "statistics") {
    throw new Error(`The statistics role cannot access “${feature}”.`);
  }
}

export const api = {
  auth: {
    async login(userName: string, password: string): Promise<LoginResponse> {
      return request<LoginResponse>("/auth/login", {
        method: "POST",
        body: JSON.stringify({ userName, password }),
      });
    },

    async verifyOtp(userId: string, code: string): Promise<VerifyOtpResponse> {
      const data = await request<VerifyOtpResponse>("/auth/verify-otp", {
        method: "POST",
        body: JSON.stringify({ userId, code }),
      });
      // Prefer the explicit backend field; keep JWT extraction as a compatibility fallback.
      return {
        ...data,
        thirdDepartmentId:
          data.thirdDepartmentId ?? getThirdDepartmentIdFromToken(data.token) ?? null,
      };
    },
  },

  employees: {
    async getOvertimeEligible(thirdDepartmentId: string): Promise<Employee[]> {
      return request<Employee[]>(`/employees/overtime-eligible${buildQuery({ thirdDepartmentId })}`);
    },
    async getAll(params: EmployeeListParams = {}): Promise<Employee[]> {
      return request<Employee[]>(`/employees${buildQuery(params)}`);
    },
    async getById(id: string): Promise<Employee | null> {
      return request<Employee | null>(`/employees/${id}`);
    },
    async lookup(q: string): Promise<Employee[]> {
      return request<Employee[]>(`/employees/lookup?q=${encodeURIComponent(q)}`);
    },
    async create(payload: CreateEmployeePayload): Promise<Employee> {
      return request<Employee>("/employees", {
        method: "POST",
        body: JSON.stringify(payload),
      });
    },
    async update(id: string, payload: UpdateEmployeePayload): Promise<Employee> {
      return request<Employee>(`/employees/${id}`, {
        method: "PUT",
        body: JSON.stringify(payload),
      });
    },
    async remove(id: string): Promise<void> {
      await request<void>(`/employees/${id}`, { method: "DELETE" });
    },
    async updateOvertimeQuota(id: string, monthlyOvertimeQuota: number): Promise<Employee> {
      return request<Employee>(`/employees/${id}/overtime-quota`, {
        method: "PUT",
        body: JSON.stringify({ monthlyOvertimeQuota }),
      });
    },
    async updateOvertimeAmountQuota(id: string, monthlyOvertimeAmountQuota: number): Promise<Employee> {
      return request<Employee>(`/employees/${id}/overtime-amount-quota`, {
        method: "PUT", body: JSON.stringify({ monthlyOvertimeAmountQuota }),
      });
    },
  },

  users: {
    async quickCreate(payload: QuickCreateUserPayload): Promise<User> {
      return request<User>("/users/quick-create", { method: "POST", body: JSON.stringify(payload) });
    },
    async getAllPages(): Promise<User[]> {
      const users: User[] = [];
      let pageNumber = 1;
      while (true) {
        const result = await getList<User>("/users", { pageNumber, pageSize: 200 });
        const items = Array.isArray(result) ? result : result.items ?? result.data ?? [];
        users.push(...items);
        if (Array.isArray(result) || items.length === 0 || (typeof result.totalCount === "number"
          ? users.length >= result.totalCount : items.length < 200)) return users;
        pageNumber += 1;
      }
    },
    async getAll(
      params: { search?: string; pageNumber?: number; pageSize?: number } = {}
    ): Promise<PagedResult<User>> {
      return getList<User>("/users", { pageNumber: 1, pageSize: 200, ...params });
    },
    async create(payload: CreateUserPayload): Promise<User> {
      return request<User>("/users", {
        method: "POST",
        body: JSON.stringify(payload),
      });
    },
    async update(id: string, payload: UpdateUserPayload): Promise<User> {
      return request<User>(`/users/${id}`, {
        method: "PUT",
        body: JSON.stringify(payload),
      });
    },
    async remove(id: string): Promise<void> {
      await request<void>(`/users/${id}`, { method: "DELETE" });
    },
  },

  // Multipart field names must match CreateSignDto on the API ("userId", "file")
  signs: {
    async getAll(
      params: { userId?: string; pageNumber?: number; pageSize?: number } = {}
    ): Promise<PagedResult<Sign>> {
      return getList<Sign>("/signs", { pageNumber: 1, pageSize: 50, ...params });
    },
    async getById(id: string): Promise<Sign | null> {
      return request<Sign | null>(`/signs/${id}`);
    },
    async create(payload: { userId: string; file: File }): Promise<Sign> {
      const form = new FormData();
      form.append("userId", payload.userId);
      form.append("file", payload.file);
      return request<Sign>("/signs", { method: "POST", body: form });
    },
    async update(id: string, payload: { userId: string; file: File }): Promise<Sign> {
      const form = new FormData();
      form.append("userId", payload.userId);
      form.append("file", payload.file);
      return request<Sign>(`/signs/${id}`, { method: "PUT", body: form });
    },
    async remove(id: string): Promise<void> {
      await request<void>(`/signs/${id}`, { method: "DELETE" });
    },
    async restore(id: string): Promise<void> {
      await request<void>(`/signs/${id}/restore`, { method: "POST" });
    },
  },

  overtime: {
    async getAllPages(params: Omit<OvertimeListParams, "pageNumber" | "pageSize"> = {}): Promise<OvertimeRequest[]> {
      guardOvertimeAccess("View overtime requests");
      const requests: OvertimeRequest[] = [];
      let pageNumber = 1;
      while (true) {
        const result = await getList<OvertimeRequest>("/overtimerequests", { ...params, pageNumber, pageSize: 200 });
        const items = Array.isArray(result) ? result : result.items ?? result.data ?? [];
        requests.push(...items);
        if (Array.isArray(result) || items.length === 0 || (typeof result.totalCount === "number"
          ? requests.length >= result.totalCount : items.length < 200)) return requests;
        pageNumber += 1;
      }
    },
    async getAll(params: OvertimeListParams = {}): Promise<PagedResult<OvertimeRequest>> {
      guardOvertimeAccess("View overtime requests");
      return getList<OvertimeRequest>("/overtimerequests", {
        pageNumber: 1,
        pageSize: 50,
        ...params,
      });
    },
    async getById(id: string): Promise<OvertimeRequest | null> {
      guardOvertimeAccess("View an overtime request");
      return request<OvertimeRequest | null>(`/overtimerequests/${id}`);
    },
    async create(payload: CreateOvertimePayload): Promise<OvertimeRequest> {
      guardOvertimeAccess("Record overtime");
      return request<OvertimeRequest>("/overtimerequests", {
        method: "POST",
        body: JSON.stringify(payload),
      });
    },
    async update(id: string, payload: CreateOvertimePayload): Promise<OvertimeRequest> {
      guardOvertimeAccess("Edit overtime");
      return request<OvertimeRequest>(`/overtimerequests/${id}`, {
        method: "PUT",
        body: JSON.stringify(payload),
      });
    },
    async remove(id: string): Promise<void> {
      guardOvertimeAccess("Delete overtime");
      await request<void>(`/overtimerequests/${id}`, { method: "DELETE" });
    },

    async hrApprove(id: string): Promise<OvertimeRequest> {
      guardOvertimeAccess("HR approval");
      return request<OvertimeRequest>(`/overtimerequests/${id}/hr-approve`, {
        method: "POST",
      });
    },
    async hrReject(id: string, reason: string): Promise<OvertimeRequest> {
      guardOvertimeAccess("HR rejection");
      return request<OvertimeRequest>(`/overtimerequests/${id}/hr-reject`, {
        method: "POST",
        body: JSON.stringify({ reason }),
      });
    },
    async financeApprove(id: string): Promise<OvertimeRequest> {
      guardOvertimeAccess("Finance approval");
      return request<OvertimeRequest>(`/overtimerequests/${id}/finance-approve`, {
        method: "POST",
      });
    },
    async financeReject(id: string, reason: string): Promise<OvertimeRequest> {
      guardOvertimeAccess("Finance rejection");
      return request<OvertimeRequest>(`/overtimerequests/${id}/finance-reject`, {
        method: "POST",
        body: JSON.stringify({ reason }),
      });
    },

    async exportFinance(
      params: { fromDate?: Date; toDate?: Date; thirdDepartmentId?: string } = {}
    ): Promise<void> {
      guardOvertimeAccess("Finance Excel export");
      const query = buildQuery({
        fromDate: params.fromDate ? toIsoDateString(params.fromDate) : undefined,
        toDate: params.toDate ? toIsoDateString(params.toDate) : undefined,
        thirdDepartmentId: params.thirdDepartmentId,
      });
      await downloadFile(
        `/overtimerequests/export${query}`,
        `overtime-finance-${Date.now()}.xlsx`
      );
    },

    async downloadExcel(id: string): Promise<void> {
      guardOvertimeAccess("Download overtime Excel");
      await downloadFile(`/overtimerequests/${id}/export/excel`, `overtime-${id}.xlsx`);
    },

    async downloadPdf(id: string): Promise<void> {
      guardOvertimeAccess("Download signed PDF");
      await downloadFile(`/overtimerequests/${id}/export/pdf`, `overtime-${id}.pdf`);
    },
  },

  departments: {
    async getAll(
      params: { search?: string; pageNumber?: number; pageSize?: number } = {}
    ): Promise<PagedResult<Department>> {
      return getList<Department>("/departments", { pageNumber: 1, pageSize: 500, ...params });
    },
    async getById(id: string): Promise<Department | null> {
      return request<Department | null>(`/departments/${id}`);
    },
    async create(payload: DepartmentPayload): Promise<Department> {
      return request<Department>("/departments", {
        method: "POST",
        body: JSON.stringify(payload),
      });
    },
    async update(id: string, payload: Partial<DepartmentPayload>): Promise<Department> {
      return request<Department>(`/departments/${id}`, {
        method: "PUT",
        body: JSON.stringify(payload),
      });
    },
    async remove(id: string): Promise<void> {
      await request<void>(`/departments/${id}`, { method: "DELETE" });
    },
    async restore(id: string): Promise<void> {
      await request<void>(`/departments/${id}/restore`, { method: "POST" });
    },
  },

  subDepartments: {
    async getAll(
      params: {
        search?: string;
        departmentId?: string;
        pageNumber?: number;
        pageSize?: number;
      } = {}
    ): Promise<PagedResult<SubDepartment>> {
      return getList<SubDepartment>("/subdepartments", {
        pageNumber: 1,
        pageSize: 500,
        ...params,
      });
    },
    async getById(id: string): Promise<SubDepartment | null> {
      return request<SubDepartment | null>(`/subdepartments/${id}`);
    },
    async create(payload: SubDepartmentPayload): Promise<SubDepartment> {
      return request<SubDepartment>("/subdepartments", {
        method: "POST",
        body: JSON.stringify(payload),
      });
    },
    async update(
      id: string,
      payload: Partial<SubDepartmentPayload>
    ): Promise<SubDepartment> {
      return request<SubDepartment>(`/subdepartments/${id}`, {
        method: "PUT",
        body: JSON.stringify(payload),
      });
    },
    async remove(id: string): Promise<void> {
      await request<void>(`/subdepartments/${id}`, { method: "DELETE" });
    },
    async restore(id: string): Promise<void> {
      await request<void>(`/subdepartments/${id}/restore`, { method: "POST" });
    },
  },

  thirdDepartments: {
    async getAll(
      params: {
        search?: string;
        subDepartmentId?: string;
        pageNumber?: number;
        pageSize?: number;
      } = {}
    ): Promise<PagedResult<ThirdDepartment>> {
      return getList<ThirdDepartment>("/thirddepartments", {
        pageNumber: 1,
        pageSize: 500,
        ...params,
      });
    },
    async getById(id: string): Promise<ThirdDepartment | null> {
      return request<ThirdDepartment | null>(`/thirddepartments/${id}`);
    },
    async create(payload: ThirdDepartmentPayload): Promise<ThirdDepartment> {
      return request<ThirdDepartment>("/thirddepartments", {
        method: "POST",
        body: JSON.stringify(payload),
      });
    },
    async update(
      id: string,
      payload: Partial<ThirdDepartmentPayload>
    ): Promise<ThirdDepartment> {
      return request<ThirdDepartment>(`/thirddepartments/${id}`, {
        method: "PUT",
        body: JSON.stringify(payload),
      });
    },
    async remove(id: string): Promise<void> {
      await request<void>(`/thirddepartments/${id}`, { method: "DELETE" });
    },
    async restore(id: string): Promise<void> {
      await request<void>(`/thirddepartments/${id}/restore`, { method: "POST" });
    },
  },

  positions: {
    async getAll(
      params: { search?: string; pageNumber?: number; pageSize?: number } = {}
    ): Promise<PagedResult<Position>> {
      return getList<Position>("/positions", { pageNumber: 1, pageSize: 500, ...params });
    },
    async getById(id: string): Promise<Position | null> {
      return request<Position | null>(`/positions/${id}`);
    },
    async create(payload: PositionPayload): Promise<Position> {
      return request<Position>("/positions", {
        method: "POST",
        body: JSON.stringify(payload),
      });
    },
    async update(id: string, payload: Partial<PositionPayload>): Promise<Position> {
      return request<Position>(`/positions/${id}`, {
        method: "PUT",
        body: JSON.stringify(payload),
      });
    },
    async remove(id: string): Promise<void> {
      await request<void>(`/positions/${id}`, { method: "DELETE" });
    },
    async restore(id: string): Promise<void> {
      await request<void>(`/positions/${id}/restore`, { method: "POST" });
    },
  },

  loginLogs: {
    async getAll(): Promise<LoginLog[]> {
      return request<LoginLog[]>("/loginlogs");
    },
    async getByUser(userId: string): Promise<LoginLog[]> {
      return request<LoginLog[]>(`/loginlogs/user/${userId}`);
    },
  },
};
