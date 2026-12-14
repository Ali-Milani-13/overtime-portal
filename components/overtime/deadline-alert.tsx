"use client";
// Subject: managers' submission deadline. Keep the existing Persian UI; pulse the signal,
// not the text. Amber is time remaining; red means a real restriction. Reduce-motion is respected.
import { useEffect, useState } from "react";
import Link from "next/link";
import { useAuth } from "@/context/auth-context";
import MainButton from "@/components/button";
import { overtimeNoticesApi, type SubmissionAccess } from "@/libs/api/overtime-notices";
import { instant, useServerNow } from "@/components/overtime/notice-ledger";
import { accessStatus, NOTICE_CHANGED_EVENT, remainingLabel } from "@/libs/utils/overtime-notices";
import { formatJalali } from "@/libs/utils/jalali";

export function DeadlineAlert({ access, now, error = "", loading = false, onRefresh }: {
  access: SubmissionAccess | null; now: number; error?: string; loading?: boolean; onRefresh?: () => void;
}) {
  const status = access ? accessStatus(access, now) : "";
  const expired = status === "expired" || status === "overdue";
  const attention = expired || status === "active" || status === "open";
  const color = expired ? "border-red-300 bg-red-50 text-red-900"
    : status === "submitted" ? "border-emerald-200 bg-emerald-50 text-emerald-900"
    : attention ? "border-amber-300 bg-amber-50 text-amber-900" : "border-gray-200 bg-white text-gray-800";
  const title = expired ? "The overtime submission deadline has passed"
    : status === "active" ? "The HR notice deadline is about to end"
    : status === "open" ? "The overtime submission window is open"
    : status === "submitted" ? "This month's list has been submitted"
    : status === "unavailable" ? "This manager account is not linked to an active unit"
    : access ? "No submission deadline has been set for this month" : "Checking the submission deadline...";
  return <section aria-label="Overtime submission deadline" data-deadline-status={status}
    className={`flex flex-wrap items-center justify-between gap-4 rounded-2xl border p-5 shadow-sm ${color}`}>
    <div className="flex min-w-0 flex-1 basis-full items-start gap-4 sm:basis-0">
      {attention && <span className="relative mt-1 flex h-4 w-4 shrink-0" aria-hidden="true">
        <span className={`absolute inline-flex h-full w-full rounded-full opacity-40 motion-safe:animate-ping ${expired ? "bg-red-500" : "bg-amber-500"}`} />
        <span className={`relative inline-flex h-4 w-4 rounded-full ${expired ? "bg-red-600" : "bg-amber-600"}`} />
      </span>}
      <div className="min-w-0 space-y-2 text-sm leading-7">
        <p role={expired ? "alert" : "status"} className="font-black">{error ? "Could not load the latest deadline" : title}</p>
        {access?.monthStart && <p>List month: <strong dir="ltr">{formatJalali(civilPeriod(access.monthStart)).slice(0, 7)}</strong></p>}
        {access?.deadlineUtc && <p>Deadline ends (Europe/Brussels): <strong>{instant(access.deadlineUtc)}</strong></p>}
        {attention && access?.deadlineUtc && <p className="text-base font-black tabular-nums">
          {expired ? "Time remaining: deadline passed" : `Time remaining: ${remainingLabel(access.deadlineUtc, now)}`}
        </p>}
        {expired && <p>{access?.globalBlocked || access?.noticeId
          ? "Submission for every month is blocked until HR extends or replaces the notice."
          : "This month is closed for submission. Ask HR for a notice or a revised deadline."}</p>}
        {error && <p role="alert">{error} The status shown may be out of date.</p>}
      </div>
    </div>
    <div className="flex w-full flex-wrap gap-3 text-sm font-bold sm:w-auto">
      <Link href="/manager/notices" className="rounded-xl border border-current/20 px-4 py-2 underline underline-offset-4">HR notices</Link>
      {onRefresh && <MainButton text={loading ? "Checking..." : "Check again"} variant="outline" size="sm" disabled={loading} onClick={onRefresh} />}
    </div>
  </section>;
}
function civilPeriod(value: string) {
  // Use noon-local for a date-only period so a UTC-negative browser cannot show the previous month.
  return new Date(`${value.slice(0, 10)}T12:00:00`);
}
export default function ManagerDeadlineAlert() {
  const { role, user, isAuthLoaded } = useAuth();
  const [access, setAccess] = useState<SubmissionAccess | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [attempt, setAttempt] = useState(0);
  const now = useServerNow(access?.serverNowUtc);
  useEffect(() => {
    if (!isAuthLoaded || role !== "manager" || !user?.id) return;
    let disposed = false; let running = false;
    setAccess(null); setError("");
    async function load() {
      if (running || disposed) return; running = true; setLoading(true);
      try {
        const result = await overtimeNoticesApi.access();
        if (!disposed) { setAccess(result); setError(""); }
      } catch (cause) {
        if (!disposed) setError(cause instanceof Error ? cause.message : "Could not check the deadline.");
      } finally { running = false; if (!disposed) setLoading(false); }
    }
    const refresh = () => { if (!document.hidden) void load(); };
    void load();
    const timer = window.setInterval(refresh, 15000);
    window.addEventListener("focus", refresh);
    window.addEventListener(NOTICE_CHANGED_EVENT, refresh);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      disposed = true; window.clearInterval(timer); window.removeEventListener("focus", refresh);
      window.removeEventListener(NOTICE_CHANGED_EVENT, refresh); document.removeEventListener("visibilitychange", refresh);
    };
  }, [isAuthLoaded, role, user?.id, attempt]);
  if (role !== "manager" || !access?.noticeId) return null;
  return <div className="sticky top-2 z-10 mb-6">
    <DeadlineAlert access={access} now={now} error={error} loading={loading} onRefresh={() => setAttempt(v => v + 1)} />
  </div>;
}
