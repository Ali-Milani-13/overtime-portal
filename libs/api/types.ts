export interface PagedResult<T> {
  items?: T[];
  data?: T[];
  totalCount?: number;
  pageNumber?: number;
  pageSize?: number;
}

export function unwrapPage<T>(
  page:
    | PagedResult<T>
    | T[]
    | null
    | undefined
): T[] {
  if (!page) return [];

  if (Array.isArray(page)) {
    return page;
  }

  return page.items ?? page.data ?? [];
}

// ------------------------------------------------------------------
// Auth
// ------------------------------------------------------------------

export interface LoginResponse {
  message: string;
  userId: string;
  verificationCode?: string;
  delivery?: string;
  expiresInSeconds?: number;
}

export interface VerifyOtpResponse {
  message: string;
  token: string;
  userId: string;
  userName: string;
  role: string;

  thirdDepartmentId?: string | null;
  subDepartmentId?: string | null;
  departmentId?: string | null;
  employeeId?: string | null;
}

// ------------------------------------------------------------------
// Base information
// ------------------------------------------------------------------

export interface Department {
  id: string;
  departmentName: string;
  isActive?: boolean;
}

export interface SubDepartment {
  id: string;
  subDepartmentName: string;
  departmentId: string;
  departmentName?: string;
  isActive?: boolean;
}

export interface ThirdDepartment {
  id: string;
  thirdDepartmentName: string;
  subDepartmentId: string;
  subDepartmentName?: string;
  isActive?: boolean;
}

export interface Position {
  id: string;
  positionName: string;
  positionLevel?: number;
  isActive?: boolean;
}

export interface DepartmentPayload {
  departmentName: string;
}

export interface SubDepartmentPayload {
  subDepartmentName: string;
  departmentId: string;
}

export interface ThirdDepartmentPayload {
  thirdDepartmentName: string;
  subDepartmentId: string;
}

export interface PositionPayload {
  positionName: string;
  positionLevel?: number;
}

// ------------------------------------------------------------------
// Employees
// ------------------------------------------------------------------

export interface Employee {
  id: string;

  firstName: string;
  lastName: string;

  nationalCode: string;
  personalCode: number;

  mobile: string;

  gender: number;

  birthDate: string;

  // Returned from EmployeeResponseDto.
  birthMonth: number;
  birthYear: number;

  childrenCount: number;

  // Typo is intentional: backend property is EmolymentStatus.
  emolymentStatus: number;

  educationLevel: number;
  officialRank: number;
  maritalStatus: number;
  positionLevel: number;

  veteranStatus: number | null;
  veteranRelation: number | null;

  hireDate: string;

  overtimeHourlyRate: number;
  monthlyOvertimeQuota: number;
  overtimeLevelId?: number | null;
  overtimeLevelName?: string | null;
  overtimeLevelEffectiveFrom?: string | null;
  monthlyOvertimeAmountQuota?: number;

  assignedPositionId: string;
  officialPositionId: string;

  assignedDepartmentId: string | null;
  officialDepartmentId: string;

  assignedPositionName?: string;
  officialPositionName?: string;

  assignedDepartmentName?: string;
  officialDepartmentName?: string;

  workLocation?: string | null;
  employmentType?: string | null;

  isActive: boolean;
}

export interface CreateEmployeePayload {
  firstName: string;
  lastName: string;

  nationalCode: string;
  personalCode: number;

  mobile: string;

  gender: number;

  birthDate: string;

  // Backend's MonthsEnum is zero based.
  birthMonth: number;

  birthYear: number;

  birthDay?: number;

  childrenCount: number;

  emolymentStatus: number;

  educationLevel: number;

  officialRank: number;

  maritalStatus: number;

  positionLevel: number;

  veteranStatus?: number | null;

  veteranRelation?: number | null;

  hireDate: string;

  overtimeHourlyRate: number;

  monthlyOvertimeQuota: number;
  monthlyOvertimeAmountQuota?: number;

  assignedPositionId: string;

  officialPositionId: string;

  assignedDepartmentId: string | null;

  officialDepartmentId: string;

  isActive?: boolean;
  workLocation?: string | null;
  employmentType?: string | null;
}

export type UpdateEmployeePayload =
  Partial<CreateEmployeePayload>;

export type EmployeeLookup = Employee;

export interface EmployeeListParams {
  thirdDepartmentId?: string;
  pageNumber?: number;
  pageSize?: number;
}

// ------------------------------------------------------------------
// Users
// ------------------------------------------------------------------

export interface User {
  id: string;

  userName: string;

  email?: string | null;

  phoneNumber?: string | null;

  employeeName?: string | null;

  roleId?: string;

  roleName: string;

  employeeId?: string | null;

  departmentId?: string | null;
  departmentName?: string | null;

  subDepartmentId?: string | null;
  subDepartmentName?: string | null;

  thirdDepartmentId?: string | null;
  thirdDepartmentName?: string | null;

  isSign: boolean;
}

export interface CreateUserPayload {
  userName: string;
  password: string;

  email: string;

  phoneNumber?: string | null;

  roleId: string;

  employeeId?: string | null;

  departmentId?: string | null;

  subDepartmentId?: string | null;

  thirdDepartmentId?: string | null;
}

export interface QuickCreateUserPayload extends CreateUserPayload {
  newEmployee?: CreateEmployeePayload | null;
}

export interface UpdateUserPayload {
  userName: string;

  roleId: string;

  email?: string | null;

  phoneNumber?: string | null;

  employeeId?: string | null;

  departmentId?: string | null;

  subDepartmentId?: string | null;

  thirdDepartmentId?: string | null;

  newPassword?: string;
}

// ------------------------------------------------------------------
// Signatures
// ------------------------------------------------------------------

export interface Sign {
  id: string;

  path: string;

  createdAt: string;

  userId: string;

  userDisplayName?: string | null;

  createdUserId: string;

  createdUserDisplayName?: string | null;
}

// ------------------------------------------------------------------
// Overtime
// ------------------------------------------------------------------

export interface OvertimeRequestDetail {
  id: string;
  employeeId: string;
  employeeName?: string;
  nationalCode?: string;
  personalCode?: number;
  overtimeDate: string;
  overtimeHours: number;
  hourlyRateAtTime?: number;
  overtimeLevelIdAtTime?: number | null;
  overtimeLevelNameAtTime?: string | null;
  monthlyOvertimeQuotaAtTime?: number | null;
  overtimeLevelHoursRevisionAtTime?: number | null;
  totalAmount?: number;
  description?: string | null;
}

export interface OvertimeRequest {
  id: string;

  thirdDepartmentId: string;

  thirdDepartmentName: string;

  // Typo is intentional: backend field uses Submited.
  submitedByUserId: string;

  submitedByUserName: string;

  overtimeMonth?: string | null;

  detailsCount: number;

  totalHours: number;

  totalAmount: number;

  createdAt: string;

  statusId?: string;

  statusName: string;

  details?: OvertimeRequestDetail[];
}

export interface CreateOvertimePayload {
  thirdDepartmentId: string;

  details: {
    employeeId: string;
    overtimeDate: string;
    overtimeHours: number;
    description?: string;
  }[];
}

export interface OvertimeListParams {
  thirdDepartmentId?: string;
  statusId?: string;
  submitedByUserId?: string;
  pageNumber?: number;
  pageSize?: number;
}

// ------------------------------------------------------------------
// Tickets
// ------------------------------------------------------------------

export type TicketStatus =
  | 0
  | 1
  | 2
  | 3;

export interface Ticket {
  id: string;

  subject: string;

  status: TicketStatus;

  statusDisplay: string;

  createdAt: string;

  closedAt?: string | null;

  createdByUserId: string;

  createdByDisplayName: string;

  assignedToUserId?: string | null;

  assignedToDisplayName?: string | null;

  messagesCount: number;
}

export interface TicketMessage {
  id: string;

  message: string;

  createdAt: string;

  senderUserId: string;

  senderDisplayName: string;

  isFromSupport: boolean;
}

export interface TicketDetail
  extends Ticket {
  description: string;

  messages: TicketMessage[];
}

// ------------------------------------------------------------------
// Login logs
// ------------------------------------------------------------------

export interface LoginLog {
  id: string;

  userId: string;

  userName: string;

  loginDateTime: string;

  ip: string;

  userAgent?: string | null;
}
