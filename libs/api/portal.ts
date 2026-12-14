import { fetchApi } from "./client";
import type { Employee } from "./types";
export interface Overview {
  employeeCount: number; requestCount: number; totalHours: number; totalAmount: number;
  statuses: { name: string; count: number }[];
  recent: { id: string; unit: string; status: string; updatedAt: string }[];
}
export interface Notice { id: string; title: string; message: string; date: string; link: string; read: boolean }
export interface PersonalOvertime { id: string; requestId: string; overtimeDate: string; overTimeHours: number; hourlyRateAtTime: number; totalAmount: number; description: string; status: string }
export interface MyProfile { userName: string; phoneNumber: string | null; employee: Employee | null }
export interface AuditEntry { id: string; details: string; dateTime: string; userName: string; ip?: string }
export const portal = {
  overview: () => fetchApi<Overview>("/portal/overview"),
  me: () => fetchApi<MyProfile>("/portal/me"),
  overtime: () => fetchApi<PersonalOvertime[]>("/portal/my-overtime"),
  notifications: () => fetchApi<Notice[]>("/portal/notifications"),
  read: (ids: string[]) => fetchApi<void>("/portal/notifications/read", { method: "POST", body: JSON.stringify(ids) }),
};
