"use client";

// HR desk: choose a reporting month, review its original deadline, then select
// an eligible manager. Choosing a month is navigation, never a notice mutation.
import { useEffect, useRef, useState } from "react";
import { useAuth } from "@/context/auth-context";
import PageHeader from "@/components/page-header";
import DataTable, { type Column } from "@/components/data-table";
import MainButton from "@/components/button";
import JalaliDatePicker from "@/components/ui/jalali-date-picker";
import TextField from "@/components/ui/text-field";
import Modal from "@/components/ui/modal";
import ConfirmDialog from "@/components/ui/confirm-dialog";
import { useToast } from "@/components/ui/toast";
import NoticeLedger, { NoticeBadge, instant, useServerNow } from "@/components/overtime/notice-ledger";
import {
  overtimeNoticesApi,
  type ManagerDirectory,
  type ManagerSubmission,
  type SubmissionWindow,
  type OvertimeNotice,
} from "@/libs/api/overtime-notices";
import { toIsoDateString, formatJalali, dateToJalali, jalaliMonthLabel } from "@/libs/utils/jalali";
import {
  civilDate, officeDeadline, officeInput, remainingLabel, validDays,
  notifyNoticeChanged, NOTICE_CHANGED_EVENT,
} from "@/libs/utils/overtime-notices";

type ManagerFilter = "all" | "eligible" | "submitted";

function monthLabel(date: Date | null): string {
  if (!date) return "Not selected";
  const { jy, jm } = dateToJalali(date);
  return jalaliMonthLabel(jy, jm);
}

function ManagerStatus({ row, now }: { row: ManagerSubmission; now: number }) {
  const status = row.submitted ? "submitted" : !row.deadlineUtc ? "unconfigured"
    : now >= Date.parse(row.deadlineUtc) ? (row.noticeId ? "expired" : "overdue")
    : row.noticeId ? "active" : "open";
  return <NoticeBadge status={status} />;
}

export default function HrOvertimeNoticesPage() {
  const { role } = useAuth();
  const toast = useToast();
  const allowed = role === "hr" || role === "superadmin";
  const [date, setDate] = useState<Date | null>(new Date());
  const dateKey = date ? toIsoDateString(date) : "";
  const [data, setData] = useState<ManagerDirectory | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [reload, setReload] = useState(0);
  const [tab, setTab] = useState<"managers" | "notices">("managers");
  const [department, setDepartment] = useState("");
  const [managerFilter, setManagerFilter] = useState<ManagerFilter>("all");
  const [selectedManagerId, setSelectedManagerId] = useState("");
  const directoryRef = useRef<HTMLDivElement>(null);

  const [issuing, setIssuing] = useState<ManagerSubmission | null>(null);
  const [issueDate, setIssueDate] = useState<Date | null>(null);
  const [days, setDays] = useState("3");
  const [message, setMessage] = useState("");

  const [windowOpen, setWindowOpen] = useState(false);
  const [editingWindow, setEditingWindow] = useState<SubmissionWindow | null>(null);
  const [deletingWindow, setDeletingWindow] = useState<SubmissionWindow | null>(null);
  const [deadlineDate, setDeadlineDate] = useState<Date | null>(null);
  const [time, setTime] = useState("23:59");
  const [acceptPast, setAcceptPast] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState("");
  const now = useServerNow(data?.serverNowUtc);

  useEffect(() => {
    if (!allowed || !dateKey) {
      setData(null);
      setLoading(false);
      return;
    }
    let disposed = false;
    let running = false;
    setData(null);
    setLoading(true);
    setError("");

    async function load() {
      if (running) return;
      running = true;
      try {
        const result = await overtimeNoticesApi.managers(dateKey);
        if (!disposed) {
          setData(result);
          setError("");
        }
      } catch (cause) {
        if (!disposed) setError(cause instanceof Error ? cause.message : "Could not load managers.");
      } finally {
        running = false;
        if (!disposed) setLoading(false);
      }
    }

    void load();
    const timer = window.setInterval(() => { if (!document.hidden) void load(); }, 30000);
    const refresh = () => { if (!document.hidden) void load(); };
    window.addEventListener("focus", refresh);
    window.addEventListener(NOTICE_CHANGED_EVENT, refresh);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      disposed = true;
      window.clearInterval(timer);
      window.removeEventListener("focus", refresh);
      window.removeEventListener(NOTICE_CHANGED_EVENT, refresh);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [allowed, dateKey, reload]);

  const managers = data?.managers ?? [];
  const eligible = managers.filter(row => row.canIssueNotice);
  const submittedCount = managers.filter(row => row.submitted).length;
  const previouslyNotified = eligible.filter(row => !!row.noticeId).length;
  const windowForMonth = data?.window ?? null;
  const windowExpired = !!windowForMonth && now >= Date.parse(windowForMonth.deadlineUtc);
  const eligibleManagers = eligible;
  const currentSelection = eligibleManagers.find(row => row.managerId === selectedManagerId);
  const departments = [...new Set(managers.map(row => row.departmentName))].sort((a, b) => a.localeCompare(b, "en-GB"));
  const listedManagers = managers.filter(row =>
    (!department || row.departmentName === department)
    && (managerFilter === "all" || (managerFilter === "eligible" && row.canIssueNotice)
      || (managerFilter === "submitted" && row.submitted))
  );
  const n = (value: number): string => value.toLocaleString("en-GB");

  function changed() {
    setReload(value => value + 1);
    notifyNoticeChanged();
  }

  function changeMonth(value: Date | null) {
    setDate(value);
    setDepartment("");
    setManagerFilter("all");
    setSelectedManagerId("");
  }

  function openWindow(existing: SubmissionWindow | null) {
    // Do not reuse today's date as the new deadline: HR must explicitly choose it.
    const input = existing ? officeInput(existing.deadlineUtc) : { date: null, time: "23:59" };
    setEditingWindow(existing);
    setWindowOpen(true);
    setDeadlineDate(input.date);
    setTime(input.time);
    setAcceptPast(false);
    setSaveError("");
  }

  function deadline(): Date | null {
    return officeDeadline(deadlineDate, time);
  }

  function goToDirectory() {
    const element = directoryRef.current;
    if (!element) return;
    const reduceMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    element.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "start" });
    element.focus({ preventScroll: true });
  }

  function openIssue(row: ManagerSubmission, period: Date | null) {
    setIssuing(row);
    setIssueDate(period);
    setDays("3");
    setMessage("");
    setSaveError("");
  }

  function addNotice(row?: OvertimeNotice) {
    if (!row) {
      setTab("managers");
      return;
    }
    openIssue({
      managerId: row.managerId,
      fullName: row.managerName,
      userName: "",
      thirdDepartmentId: row.thirdDepartmentId,
      unitName: row.unitName,
      subDepartmentName: "",
      departmentName: "",
      submitted: false,
      deadlineUtc: row.deadlineUtc,
      noticeId: row.id,
      status: row.status,
      canIssueNotice: true,
    }, civilDate(row.monthStart));
  }

  async function saveWindow() {
    const end = deadline();
    if (!dateKey || !end || saving || (end.getTime() <= now && !acceptPast)) return;
    setSaving(true);
    setSaveError("");
    try {
      if (editingWindow) await overtimeNoticesApi.updateWindow(editingWindow.id, end.toISOString());
      else await overtimeNoticesApi.createWindow(dateKey, end.toISOString());
      setWindowOpen(false);
      changed();
      toast.success(editingWindow ? "The original deadline was updated. Check the managers for that month." : "The month's original deadline was saved. Check the managers for this month.");
    } catch (cause) {
      setSaveError(cause instanceof Error ? cause.message : "Could not save the deadline.");
    } finally {
      setSaving(false);
    }
  }

  async function deleteWindow() {
    if (!deletingWindow || saving) return;
    setSaving(true);
    setSaveError("");
    try {
      await overtimeNoticesApi.deleteWindow(deletingWindow.id);
      setDeletingWindow(null);
      setSelectedManagerId("");
      changed();
      toast.success("The original deadline was removed.");
    } catch (cause) {
      setSaveError(cause instanceof Error ? cause.message : "Could not remove the deadline.");
    } finally {
      setSaving(false);
    }
  }

  async function issue() {
    if (!issuing || !validDays(days) || !issueDate || saving) return;
    setSaving(true);
    setSaveError("");
    try {
      await overtimeNoticesApi.issue(issuing.managerId, toIsoDateString(issueDate), Number(days), message);
      setIssuing(null);
      setSelectedManagerId("");
      changed();
      toast.success("Notice issued. You can follow it under Issued notices.");
    } catch (cause) {
      setSaveError(cause instanceof Error ? cause.message : "Could not issue the notice.");
    } finally {
      setSaving(false);
    }
  }

  if (!allowed) {
    return <p role="alert" className="rounded-xl bg-red-50 p-5 text-sm text-red-800">
      This section is only for HR and the system administrator.
    </p>;
  }

  const columns: Column<ManagerSubmission>[] = [
    { key: "fullName", label: "Manager", render: (_value, row) => <div>
      <p className="font-bold">{row.fullName}</p>
      <p className="text-xs text-gray-500">{row.userName}</p>
    </div> },
    { key: "departmentName", label: "Department" },
    { key: "subDepartmentName", label: "Sub-department" },
    { key: "unitName", label: "Unit" },
    { key: "status", label: "Status", render: (_value, row) => <ManagerStatus row={row} now={now} /> },
    { key: "deadlineUtc", label: "Time remaining", render: (_value, row) => row.submitted ? "Submitted"
      : row.deadlineUtc ? remainingLabel(row.deadlineUtc, now) : "Original deadline not set" },
  ];

  return <div className="flex flex-col gap-6">
    <PageHeader title="Overtime managers and notices" subtitle="Choose the month first, then review the deadline and the managers." />

    <div className="flex flex-wrap gap-2" role="tablist" aria-label="Notice management sections">
      {(["managers", "notices"] as const).map(value => <button key={value} type="button" role="tab"
        aria-selected={tab === value} aria-controls={`notice-panel-${value}`} id={`notice-tab-${value}`}
        onClick={() => setTab(value)}
        className={`rounded-xl px-5 py-3 text-sm font-bold ${tab === value ? "bg-primary text-white" : "bg-gray-100 text-gray-700"}`}>
        {value === "managers" ? "Issue a new notice" : "Issued notices and how to manage them"}
      </button>)}
    </div>

    {tab === "managers" ? <section role="tabpanel" id="notice-panel-managers"
      aria-labelledby="notice-tab-managers" className="space-y-5">
      <div className="rounded-2xl border border-primary/20 bg-primary/5 p-4 text-sm leading-7 text-gray-800">
        <strong>How to issue a notice:</strong> Choosing a month does not issue a notice by itself.
        After you review the original deadline, pick the manager in step 3 and press Issue notice.
      </div>

      <div className="space-y-5 rounded-3xl border border-gray-200 bg-white p-4 shadow-sm sm:p-6">
        <div className="flex flex-wrap items-start gap-4 border-b border-gray-100 pb-5">
          <span aria-hidden="true" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary text-lg font-black text-white">1</span>
          <div className="min-w-0 flex-1 space-y-2">
            <h2 className="text-lg font-black text-gray-900">Choose the overtime month</h2>
            <p className="text-sm text-gray-600">Pick the month in the calendar. Managers for that month load automatically.</p>
            <div className="max-w-sm"><JalaliDatePicker name="notice-period" label="Overtime list month"
              value={date} onChange={changeMonth}
              hint="The day you pick is only used to identify the month. It does not save a notice or a deadline." /></div>
            {date && <p className="text-sm font-bold text-primary" aria-live="polite">Selected month: {monthLabel(date)}</p>}
          </div>
        </div>

        <div className="grid gap-5 lg:grid-cols-2">
          <div className="rounded-2xl border border-gray-200 p-4 sm:p-5">
            <div className="mb-3 flex items-start gap-3">
              <span aria-hidden="true" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gray-100 font-black text-gray-800">2</span>
              <div>
                <h2 className="font-black text-gray-900">Review the original deadline</h2>
                <p className="mt-1 text-xs leading-6 text-gray-500">This deadline applies to every manager, and only to {monthLabel(date)}.</p>
              </div>
            </div>
            {!date ? <p className="text-sm text-gray-500">Choose the month first.</p>
              : loading ? <p role="status" className="text-sm text-gray-500">Loading the deadline...</p>
              : error ? <p className="text-sm text-red-700">Could not load the deadline.</p>
              : windowForMonth ? <div className="space-y-3 text-sm leading-7">
                <p>Deadline ends (Europe/Brussels): <strong>{instant(windowForMonth.deadlineUtc)}</strong></p>
                <p className={`rounded-xl px-3 py-2 font-bold ${windowExpired ? "bg-amber-50 text-amber-900" : "bg-sky-50 text-sky-900"}`}>
                  {windowExpired ? "The original deadline has passed. You can now review overdue managers."
                    : `Time left to submit: ${remainingLabel(windowForMonth.deadlineUtc, now)}`}
                </p>
                <div className="flex flex-wrap gap-2">
                  <MainButton text="Edit original deadline" size="sm" variant="outline"
                    onClick={() => openWindow(windowForMonth)} />
                  <MainButton text="Remove original deadline" size="sm" variant="danger"
                    onClick={() => { setDeletingWindow(windowForMonth); setSaveError(""); }} />
                </div>
              </div> : <div className="space-y-3 text-sm leading-7">
                <p className="rounded-xl bg-amber-50 p-3 text-amber-900">No original deadline has been saved for this month yet.</p>
                <MainButton text="Save this month's original deadline" onClick={() => openWindow(null)} />
                <p className="text-xs text-gray-500">You cannot issue an individual notice until the original deadline is saved.</p>
              </div>}
          </div>

          <div className="rounded-2xl border-2 border-primary/30 bg-primary/5 p-4 sm:p-5">
            <div className="mb-3 flex items-start gap-3">
              <span aria-hidden="true" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary font-black text-white">3</span>
              <div>
                <h2 className="font-black text-gray-900">Choose a manager and issue a notice</h2>
                <p className="mt-1 text-xs leading-6 text-gray-600">Choose the manager here. You do not need to go to the bottom of the page.</p>
              </div>
            </div>
            <div className="space-y-3">
              {date && !loading && !error && data?.window && windowExpired && <p className="text-sm font-bold text-primary" role="status">
                {n(eligible.length)} managers are eligible for a notice.
              </p>}
              <label htmlFor="notice-manager-select" className="block text-sm font-bold text-gray-800">Manager</label>
              <select id="notice-manager-select" className="w-full rounded-xl border border-gray-200 bg-white p-3 text-sm focus:border-primary focus:outline-none"
                value={currentSelection?.managerId ?? ""} onChange={event => setSelectedManagerId(event.target.value)}
                disabled={loading || !!error || !date || !windowExpired || eligibleManagers.length === 0}>
                <option value="">Select a manager...</option>
                {eligibleManagers.map(row => <option key={row.managerId} value={row.managerId}>
                  {row.fullName} — {row.unitName}{row.noticeId ? " (already notified)" : ""}
                </option>)}
              </select>
              <MainButton className="w-full" text="Continue: set and issue a notice for the selected manager"
                disabled={!date || !currentSelection || loading || !!error}
                onClick={() => { if (currentSelection) openIssue(currentSelection, date); }} />
              {!date ? <p className="text-xs leading-6 text-gray-600">To start, choose the month in step 1.</p>
                : loading ? <p className="text-xs text-gray-600">Loading the manager list...</p>
                : error ? <p className="text-xs text-red-700">Could not load. Try again.</p>
                : !data?.window ? <p className="text-xs leading-6 text-amber-900">Save the original deadline in step 2 first.</p>
                : !windowExpired ? <p className="text-xs leading-6 text-gray-700">The original deadline has not ended yet. A late notice can only be issued after it ends.</p>
                : eligibleManagers.length === 0 ? <p className="text-xs leading-6 text-gray-700">
                  {"No overdue managers remain for a notice."}
                </p> : <p className="text-xs leading-6 text-gray-600">Managers who have already submitted their list are not shown here.</p>}
              <button type="button" onClick={goToDirectory}
                className="text-sm font-bold text-primary underline underline-offset-4 hover:opacity-80">
                View the full list and every manager's status ↓
              </button>
            </div>
          </div>
        </div>
      </div>

      {error && <p role="alert" className="rounded-xl bg-red-50 p-4 text-sm text-red-800">{error}</p>}
      <div ref={directoryRef} tabIndex={-1} className="scroll-mt-6 space-y-4 outline-none"
        aria-label="Managers for the selected month">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-black text-gray-900">Managers — {monthLabel(date)}</h2>
            <p className="mt-1 text-sm text-gray-500">Use each manager's row to see details, search, or issue a notice.</p>
          </div>
          <MainButton text="Refresh the list" size="sm" variant="outline" disabled={loading || !dateKey}
            onClick={() => setReload(value => value + 1)} />
        </div>
        <div className="grid gap-3 sm:grid-cols-3">
          <div className="rounded-2xl border border-gray-200 bg-white p-4">
            <p className="text-xs font-bold text-gray-500">All managers</p>
            <p className="mt-1 text-2xl font-black text-gray-900">{loading ? "…" : n(managers.length)}</p>
          </div>
          <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4">
            <p className="text-xs font-bold text-emerald-900">List submitted</p>
            <p className="mt-1 text-2xl font-black text-emerald-900">{loading ? "…" : n(submittedCount)}</p>
          </div>
          <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4">
            <p className="text-xs font-bold text-amber-900">Eligible for a notice</p>
            <p className="mt-1 text-2xl font-black text-amber-900">{loading ? "…" : n(eligible.length)}</p>
          </div>
        </div>
        {previouslyNotified > 0 && <p className="text-xs leading-6 text-gray-600">
          {n(previouslyNotified)} eligible managers have already received a notice. Issuing again replaces the current notice for that month.
        </p>}
        <div className="flex flex-wrap items-end gap-4">
          <label className="block min-w-[200px] flex-1 text-sm font-bold text-gray-800" htmlFor="department-filter">
            Department
            <select id="department-filter" className="mt-2 block w-full rounded-xl border border-gray-200 bg-white p-3"
              value={department} onChange={event => { setDepartment(event.target.value); setSelectedManagerId(""); }}>
              <option value="">All departments</option>
              {departments.map(value => <option key={value} value={value}>{value}</option>)}
            </select>
          </label>
          <label className="block min-w-[200px] flex-1 text-sm font-bold text-gray-800" htmlFor="notice-status-filter">
            Shown status
            <select id="notice-status-filter" className="mt-2 block w-full rounded-xl border border-gray-200 bg-white p-3"
              value={managerFilter} onChange={event => setManagerFilter(event.target.value as ManagerFilter)}>
              <option value="all">All managers</option>
              <option value="eligible">Eligible for a notice only ({n(eligible.length)})</option>
              <option value="submitted">List submitted ({n(submittedCount)})</option>
            </select>
          </label>
        </div>
        <DataTable columns={columns} data={listedManagers}
          getRowId={row => row.managerId} searchKeys={["fullName", "userName", "unitName", "departmentName"]}
          searchPlaceholder="Search for a manager or unit..." pageSize={20}
          emptyText={loading ? "Loading managers..." : error ? "Could not load managers."
            : !dateKey ? "Choose the list month first." : "No manager matches this filter."}
          rowActions={row => row.canIssueNotice ? <MainButton size="sm"
            text={row.noticeId ? "Issue a new notice" : "Issue notice"}
            onClick={() => openIssue(row, date)} /> : <span className="text-xs text-gray-500">
            {row.submitted ? "Already submitted" : !data?.window ? "Original deadline not saved" : "Original deadline is still open"}
          </span>} />
        <p className="text-sm leading-7 text-gray-600">
          A notice can only be issued to a manager who has not submitted the list for the selected month and whose original deadline has passed.
          If a notice deadline ends without a submission, that manager cannot record overtime until HR extends it. The account and history stay visible.
        </p>
      </div>
    </section> : <section role="tabpanel" id="notice-panel-notices" aria-labelledby="notice-tab-notices">
      <NoticeLedger canExtend refreshKey={reload} onChanged={() => setReload(value => value + 1)} onAdd={addNotice} />
    </section>}

    <Modal open={windowOpen} onClose={() => { if (!saving) setWindowOpen(false); }}
      title={editingWindow ? "Edit the original submission deadline" : "Save the original submission deadline"}>
      <form className="space-y-5" onSubmit={event => { event.preventDefault(); void saveWindow(); }}>
        <p className="text-sm leading-7">List month: <strong>{editingWindow
          ? monthLabel(civilDate(editingWindow.monthStart)) : monthLabel(date)}</strong>.
          This deadline is the same for every manager that month, and it does not issue an individual notice by itself.</p>
        <JalaliDatePicker name="original-deadline-date" label="Deadline day"
          value={deadlineDate} onChange={value => { setDeadlineDate(value); setAcceptPast(false); }}
          disabled={saving} required hint="Choose the deadline date separately from the reporting month." />
        <TextField name="original-deadline-time" label="Deadline time (Europe/Brussels)" type="time"
          value={time} disabled={saving} required onChange={event => { setTime(event.target.value); setAcceptPast(false); }} />
        {deadline() && deadline()!.getTime() <= now && <label className="flex gap-3 rounded-xl bg-amber-50 p-4 text-sm leading-7">
          <input type="checkbox" checked={acceptPast} onChange={event => setAcceptPast(event.target.checked)} disabled={saving} />
          I understand the deadline is in the past and this month will close for submission immediately. I will issue notices for overdue managers.
        </label>}
        {saveError && <p role="alert" className="text-sm text-red-800">{saveError}</p>}
        <MainButton type="submit" text={saving ? "Saving..." : editingWindow ? "Save the deadline change" : "Save this month's deadline"}
          disabled={saving || !deadline() || (deadline()!.getTime() <= now && !acceptPast)} />
      </form>
    </Modal>

    <Modal open={!!issuing} onClose={() => { if (!saving) setIssuing(null); }} title="Issue a late notice for a manager">
      <form className="space-y-5" onSubmit={event => { event.preventDefault(); void issue(); }}>
        <div className="space-y-2 rounded-2xl bg-primary/5 p-4 text-sm leading-7">
          <p>Manager: <strong>{issuing?.fullName}</strong></p>
          <p>Unit: <strong>{issuing?.unitName}</strong></p>
          <p>Notice month: <strong>{monthLabel(issueDate)}</strong></p>
        </div>
        <p className="text-sm leading-7">To change the month or the manager, close this window and change your selection on the main page.
          From the moment the notice is issued, the manager has the number of days you choose to submit.</p>
        {issuing?.noticeId && <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900">
          A notice is already on file for this manager this month. Issuing again will replace it.
        </p>}
        <TextField name="notice-days" label="Time to submit (days)" type="number" min={1} max={365}
          value={days} disabled={saving} required onChange={event => setDays(event.target.value)} />
        <TextField name="notice-message" label="Notice text (optional)" value={message} maxLength={2000}
          disabled={saving} onChange={event => setMessage(event.target.value)} />
        {saveError && <p role="alert" className="text-sm text-red-800">{saveError}</p>}
        <MainButton type="submit" text={saving ? "Issuing..." : `Confirm and issue a notice for ${issuing?.fullName ?? "the manager"}`}
          disabled={saving || !validDays(days) || !issueDate} />
      </form>
    </Modal>

    <ConfirmDialog open={!!deletingWindow} onClose={() => { if (!saving) setDeletingWindow(null); }}
      onConfirm={() => { void deleteWindow(); }} title="Remove this month's original deadline" confirmText="Remove deadline" danger loading={saving}
      message="Remove this month's original deadline? The month-wide restriction is lifted. Individual notices and their history are not deleted or changed.">
      {saveError && <p role="alert" className="mt-3 text-sm text-red-800">{saveError}</p>}
    </ConfirmDialog>
  </div>;
}
