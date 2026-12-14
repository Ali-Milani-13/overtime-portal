
import { apiRequest, buildQuery } from "./http";

export interface SubmissionWindow {
  id: string; monthStart: string; deadlineUtc: string; createdBy: string; createdAtUtc: string;
}
export interface ManagerSubmission {
  managerId: string; userName: string; fullName: string; thirdDepartmentId: string;
  unitName: string; subDepartmentName: string; departmentName: string;
  submitted: boolean; deadlineUtc: string | null; noticeId: string | null;
  status: string; canIssueNotice: boolean;
}
export interface NoticeExtension {
  id: string; previousDeadlineUtc: string; newDeadlineUtc: string;
  changedAtUtc: string; changedBy: string; changedByName: string | null; reason: string;
}
export interface OvertimeNotice {
  id: string; managerId: string; managerName: string; thirdDepartmentId: string; unitName: string;
  monthStart: string; originalDeadlineUtc: string; issuedAtUtc: string; deadlineUtc: string;
  issuedBy: string; issuedByName: string | null; message: string; completedAtUtc: string | null;
  completedRequestId: string | null; supersededAtUtc: string | null; status: string;
  remainingSeconds: number; extensions: NoticeExtension[];
}
export interface NoticePage {
  serverNowUtc: string; totalCount: number; pageNumber: number; pageSize: number; items: OvertimeNotice[];
}
export interface ManagerDirectory {
  serverNowUtc: string; window: SubmissionWindow | null; managers: ManagerSubmission[];
}
export interface SubmissionAccess {
  canSubmit: boolean; reason: string | null; deadlineUtc: string | null; serverNowUtc: string;
  monthStart: string | null; noticeId: string | null; status: string; globalBlocked: boolean;
}
export type NoticeMutationResult = Pick<OvertimeNotice, "id" | "managerId" | "monthStart" | "deadlineUtc">;
const root = "/overtime-notices";
export const overtimeNoticesApi = {
  managers: (overtimeDate: string) => apiRequest<ManagerDirectory>(`${root}/managers${buildQuery({ overtimeDate })}`),
  list: (pageNumber = 1, pageSize = 50) =>
    apiRequest<NoticePage>(`${root}${buildQuery({ pageNumber, pageSize })}`),
  access: (overtimeDate?: string) =>
    apiRequest<SubmissionAccess>(`${root}/mine/access${buildQuery({ overtimeDate })}`),
  createWindow: (overtimeDate: string, deadlineUtc: string) =>
    apiRequest<SubmissionWindow>(`${root}/windows`, {
      method: "POST", body: JSON.stringify({ overtimeDate, deadlineUtc }),
    }),
  updateWindow: (id: string, deadlineUtc: string) =>
    apiRequest<SubmissionWindow>(`${root}/windows/${encodeURIComponent(id)}`, {
      method: "PUT", body: JSON.stringify({ deadlineUtc }),
    }),
  deleteWindow: (id: string) =>
    apiRequest<void>(`${root}/windows/${encodeURIComponent(id)}`, { method: "DELETE" }),
  issue: (managerId: string, overtimeDate: string, days: number, message: string) =>
    apiRequest<NoticeMutationResult>(root, {
      method: "POST", body: JSON.stringify({ managerId, overtimeDate, days, message }),
    }),
  extend: (id: string, days: number, reason: string) =>
    apiRequest<NoticeMutationResult>(`${root}/${encodeURIComponent(id)}/extend`, {
      method: "POST", body: JSON.stringify({ days, reason }),
    }),
  update: (id: string, overtimeDate: string, deadlineUtc: string, message: string, reason: string) =>
    apiRequest<NoticeMutationResult>(`${root}/${encodeURIComponent(id)}`, {
      method: "PUT", body: JSON.stringify({ overtimeDate, deadlineUtc, message, reason }),
    }),
  remove: (id: string) =>
    apiRequest<void>(`${root}/${encodeURIComponent(id)}`, { method: "DELETE" }),
};

