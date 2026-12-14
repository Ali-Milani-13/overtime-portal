
import { currentJalali, jalaliMonthRange } from "./jalali";

export type OvertimeStatusKey =
  | "pendingHr"
  | "hrApproved"
  | "hrRejected"
  | "pendingFinance"
  | "financeApproved"
  | "financeRejected"
  | "unknown";

export function classifyOvertimeStatus(
  statusName: string | null | undefined
): OvertimeStatusKey {
  const value = (statusName ?? "").trim();
  if (!value) return "unknown";

  const normalized = value.toLowerCase().replace(/\s+/g, " ");

  const isPending = normalized.includes("pending");
  const isHr = normalized.includes("hr");
  const isFinance = normalized.includes("finance");
  const isRejected = normalized.includes("reject");
  const isApproved = normalized.includes("approv");

  if (isPending && isHr) return "pendingHr";
  if (isPending && isFinance) return "pendingFinance";
  if (isRejected && isFinance) return "financeRejected";
  if (isRejected && isHr) return "hrRejected";
  if (isFinance && isApproved) return "financeApproved";
  if (isHr && isApproved) return "hrApproved";
  return "unknown";
}

export interface OvertimeCounts {
  total: number;
  pendingHr: number;
  hrApproved: number;
  hrRejected: number;
  pendingFinance: number;
  financeApproved: number;
  financeRejected: number;
  unknown: number;
}

export function summarizeOvertime(requests: { statusName?: string | null }[]): OvertimeCounts {
  const counts: OvertimeCounts = {
    total: requests.length,
    pendingHr: 0,
    hrApproved: 0,
    hrRejected: 0,
    pendingFinance: 0,
    financeApproved: 0,
    financeRejected: 0,
    unknown: 0,
  };
  requests.forEach((request) => {
    counts[classifyOvertimeStatus(request.statusName)] += 1;
  });
  return counts;
}

export function isDateInCurrentJalaliMonth(date: string | Date | null | undefined): boolean {
  if (!date) return false;
  const { jy, jm } = currentJalali();
  return isDateInJalaliMonth(date, jy, jm);
}

export function isDateInJalaliMonth(
  date: string | Date | null | undefined,
  jy: number,
  jm: number
): boolean {
  if (!date) return false;
  const value = typeof date === "string" ? new Date(date) : date;
  if (Number.isNaN(value.getTime())) return false;
  const { from, to } = jalaliMonthRange(jy, jm);
  const endOfDay = new Date(
    to.getFullYear(),
    to.getMonth(),
    to.getDate(),
    23,
    59,
    59,
    999
  );
  return value.getTime() >= from.getTime() && value.getTime() <= endOfDay.getTime();
}
