
import type { SubmissionAccess } from "@/libs/api/overtime-notices";

export function noticeStatus(completedAt: string | null, deadlineUtc: string, now: number, supersededAt?: string | null) {
  return supersededAt ? "superseded" : completedAt ? "submitted"
    : now >= Date.parse(deadlineUtc) ? "expired" : "active";
}
export function remainingLabel(deadlineUtc: string, now: number): string {
  const difference = Date.parse(deadlineUtc) - now;
  if (!Number.isFinite(difference)) return "-";
  if (difference <= 0) return "Deadline passed";
  const seconds = Math.ceil(difference / 1000);
  const days = Math.floor(seconds / 86400);
  const hours = Math.floor((seconds % 86400) / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const tail = seconds % 60;
  const n = (value: number) => value.toLocaleString("en-GB");
  return days > 0 ? `${n(days)} days, ${n(hours)} hours, ${n(minutes)} minutes and ${n(tail)} seconds`
    : hours > 0 ? `${n(hours)} hours, ${n(minutes)} minutes and ${n(tail)} seconds`
    : minutes > 0 ? `${n(minutes)} minutes and ${n(tail)} seconds` : `${n(tail)} seconds`;
}
export function validDays(value: string): boolean {
  return /^\d+$/.test(value) && Number(value) >= 1 && Number(value) <= 365;
}
export function accessExpired(access: SubmissionAccess, now: number): boolean {
  const deadline = access.deadlineUtc ? Date.parse(access.deadlineUtc) : NaN;
  return Number.isFinite(deadline) && now >= deadline;
}
export function accessStatus(access: SubmissionAccess, now: number): string {
  if (access.globalBlocked) return "expired";
  if (access.status === "submitted") return "submitted";
  if (accessExpired(access, now)) return access.noticeId ? "expired" : "overdue";
  return access.status;
}
// Date-picker values are civil dates in Europe/Brussels, not the browser zone.
export function officeDeadline(date: Date | null, time: string): Date | null {
  if (!date || !Number.isFinite(date.getTime()) || !/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) return null;
  const pad = (n: number) => String(n).padStart(2, "0");
  const day = `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
  for (const offset of ["+01:00", "+02:00"]) {
    const value = new Date(`${day}T${time}:00${offset}`);
    const clock = new Intl.DateTimeFormat("en-GB", {
      timeZone: "Europe/Brussels", hour: "2-digit", minute: "2-digit", hourCycle: "h23",
    }).format(value);
    if (clock === time) return value;
  }
  return new Date(`${day}T${time}:00+01:00`);
}
export function civilDate(value: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value);
  if (!match) return null;
  const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]), 12);
  return Number.isFinite(date.getTime()) ? date : null;
}
export function officeInput(value: string): { date: Date | null; time: string } {
  const instant = new Date(value);
  if (!Number.isFinite(instant.getTime())) return { date: null, time: "" };
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Brussels", year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", hourCycle: "h23",
  }).formatToParts(instant);
  const p = Object.fromEntries(parts.map(part => [part.type, part.value]));
  return { date: civilDate(`${p.year}-${p.month}-${p.day}`), time: `${p.hour}:${p.minute}` };
}
export const NOTICE_CHANGED_EVENT = "overtime-notice-changed";
export function notifyNoticeChanged() {
  if (typeof window !== "undefined") window.dispatchEvent(new Event(NOTICE_CHANGED_EVENT));
}

