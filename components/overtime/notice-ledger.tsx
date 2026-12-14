
"use client";
import { useEffect, useState } from "react";
import DataTable, { type Column } from "@/components/data-table";
import MainButton from "@/components/button";
import Modal from "@/components/ui/modal";
import TextField from "@/components/ui/text-field";
import ConfirmDialog from "@/components/ui/confirm-dialog";
import JalaliDatePicker from "@/components/ui/jalali-date-picker";
import { useToast } from "@/components/ui/toast";
import { overtimeNoticesApi, type NoticePage, type OvertimeNotice } from "@/libs/api/overtime-notices";
import { civilDate, officeDeadline, officeInput, noticeStatus, remainingLabel, validDays,
  notifyNoticeChanged, NOTICE_CHANGED_EVENT } from "@/libs/utils/overtime-notices";
import { formatJalali, toIsoDateString } from "@/libs/utils/jalali";

export function useServerNow(serverNowUtc?: string) {
  const [sample, setSample] = useState({ server: Date.now(), local: Date.now() });
  const [tick, setTick] = useState(Date.now());
  useEffect(() => {
    if (serverNowUtc && Number.isFinite(Date.parse(serverNowUtc))) {
      setSample({ server: Date.parse(serverNowUtc), local: Date.now() });
    }
  }, [serverNowUtc]);
  useEffect(() => {
    const timer = window.setInterval(() => setTick(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);
  return sample.server + Math.max(0, tick - sample.local);
}
export function NoticeBadge({ status }: { status: string }) {
  const labels: Record<string, string> = {
    submitted: "Submitted", expired: "Notice expired / not submitted", active: "Within the notice deadline",
    overdue: "Overdue", open: "Deadline open", unconfigured: "No deadline",
    superseded: "Replaced",
  };
  const color = status === "submitted" ? "bg-emerald-50 text-emerald-800"
    : status === "expired" || status === "overdue" ? "bg-red-50 text-red-800"
    : status === "active" ? "bg-amber-50 text-amber-800" : "bg-gray-100 text-gray-700";
  const pulse = status === "expired" || status === "overdue" || status === "active" || status === "open";
  return <span className={`inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-bold ${color}`}>
    {pulse && <span className="relative flex h-2 w-2 shrink-0" aria-hidden="true">
      <span className="absolute inline-flex h-full w-full rounded-full bg-current opacity-40 motion-safe:animate-ping" />
      <span className="relative inline-flex h-2 w-2 rounded-full bg-current" />
    </span>}{labels[status] ?? status}</span>;
}
export function instant(value: string) {
  return new Date(value).toLocaleString("en-GB", { timeZone: "Europe/Brussels", dateStyle: "medium", timeStyle: "short" });
}
export default function NoticeLedger({ canExtend = false, refreshKey = 0, onChanged, onAdd }: {
  canExtend?: boolean; refreshKey?: number; onChanged?: () => void; onAdd?: (notice?: OvertimeNotice) => void;
}) {
  const toast = useToast();
  const [page, setPage] = useState(1);
  const [data, setData] = useState<NoticePage | null>(null);
  const [error, setError] = useState("");
  const [reload, setReload] = useState(0);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<OvertimeNotice | null>(null);
  const [extending, setExtending] = useState<OvertimeNotice | null>(null);
  const [editing, setEditing] = useState<OvertimeNotice | null>(null);
  const [deleting, setDeleting] = useState<OvertimeNotice | null>(null);
  const [editPeriod, setEditPeriod] = useState<Date | null>(null);
  const [editDate, setEditDate] = useState<Date | null>(null);
  const [editTime, setEditTime] = useState("");
  const [editMessage, setEditMessage] = useState("");
  const [acceptPast, setAcceptPast] = useState(false);
  const [days, setDays] = useState("3");
  const [reason, setReason] = useState("");
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState("");
  const now = useServerNow(data?.serverNowUtc);
  useEffect(() => {
    if (!data) return;
    setSelected(current => current ? data.items.find(item => item.id === current.id) ?? current : null);
  }, [data]);
  useEffect(() => {
    let disposed = false; let running = false;
    setLoading(true); setData(null); setError("");
    async function load() {
      if (running) return;
      running = true;
      try {
        const result = await overtimeNoticesApi.list(page);
        if (!disposed) { setData(result); setError(""); }
      } catch (cause) {
        if (!disposed) setError(cause instanceof Error ? cause.message : "Could not load notices.");
      } finally { running = false; if (!disposed) setLoading(false); }
    }
    void load();
    const timer = window.setInterval(() => { if (!document.hidden) void load(); }, 30000);
    const refresh = () => { if (!document.hidden) void load(); };
    window.addEventListener("focus", refresh); window.addEventListener(NOTICE_CHANGED_EVENT, refresh);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      disposed = true; window.clearInterval(timer); window.removeEventListener("focus", refresh);
      window.removeEventListener(NOTICE_CHANGED_EVENT, refresh); document.removeEventListener("visibilitychange", refresh);
    };
  }, [page, reload, refreshKey]);
  // A delete on the last page must not strand the user on a permanently empty page.
  useEffect(() => {
    if (data && page > 1 && data.items.length === 0) setPage(Math.max(1, Math.ceil(data.totalCount / data.pageSize)));
  }, [data, page]);
  function changed() {
    setReload(v => v + 1); onChanged?.(); notifyNoticeChanged();
  }
  function openEdit(row: OvertimeNotice) {
    const input = officeInput(row.deadlineUtc);
    setEditing(row); setEditPeriod(civilDate(row.monthStart)); setEditDate(input.date); setEditTime(input.time);
    setEditMessage(row.message); setReason(""); setAcceptPast(false); setSaveError("");
  }
  async function saveEdit() {
    const end = officeDeadline(editDate, editTime);
    if (!editing || !editPeriod || !end || !reason.trim() || saving || (end.getTime() <= now && !acceptPast)) return;
    setSaving(true); setSaveError("");
    try {
      await overtimeNoticesApi.update(editing.id, toIsoDateString(editPeriod), end.toISOString(), editMessage, reason.trim());
      setEditing(null); changed(); toast.success("Notice updated.");
    } catch (cause) { setSaveError(cause instanceof Error ? cause.message : "Could not edit the notice."); }
    finally { setSaving(false); }
  }
  async function remove() {
    if (!deleting || saving) return;
    setSaving(true); setSaveError("");
    try {
      await overtimeNoticesApi.remove(deleting.id);
      if (selected?.id === deleting.id) setSelected(null);
      setDeleting(null); changed(); toast.success("Notice deleted.");
    } catch (cause) { setSaveError(cause instanceof Error ? cause.message : "Could not delete the notice."); }
    finally { setSaving(false); }
  }
  async function extend() {
    if (!extending || !validDays(days) || !reason.trim() || saving) return;
    setSaving(true); setSaveError("");
    try {
      await overtimeNoticesApi.extend(extending.id, Number(days), reason.trim());
      setExtending(null); changed(); toast.success("Notice deadline extended.");
    } catch (cause) {
      setSaveError(cause instanceof Error ? cause.message : "Could not extend the notice.");
    } finally { setSaving(false); }
  }
  const columns: Column<OvertimeNotice>[] = [
    { key: "managerName", label: "Manager" },
    { key: "unitName", label: "Unit" },
    { key: "monthStart", label: "List month", render: v => formatJalali(civilDate(String(v))).slice(0, 7) },
    { key: "deadlineUtc", label: "Deadline ends (Europe/Brussels)", render: v => instant(String(v)) },
    { key: "status", label: "Status", render: (_v, row) => <NoticeBadge status={noticeStatus(row.completedAtUtc, row.deadlineUtc, now, row.supersededAtUtc)} /> },
    { key: "remainingSeconds", label: "Time remaining", render: (_v, row) => row.supersededAtUtc ? "Replaced" : row.completedAtUtc
      ? <span className="text-emerald-800">Done</span> : <span className="block max-w-[12rem] whitespace-normal leading-6 tabular-nums">{remainingLabel(row.deadlineUtc, now)}</span> },
  ];
  return <section className="space-y-4" aria-label="Issued notices">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <h2 className="text-lg font-black">Issued notices</h2>
      <div className="flex flex-wrap gap-2">
        {canExtend && onAdd && <MainButton text="Add notice" size="sm" onClick={() => onAdd()} />}
        <MainButton text="Refresh" variant="outline" size="sm" disabled={loading} onClick={() => setReload(v => v + 1)} />
      </div>
    </div>
    {error && <p role="alert" className="rounded-xl bg-red-50 p-4 text-sm text-red-800">{error}</p>}
    <DataTable columns={columns} data={data?.items ?? []} getRowId={row => row.id}
      searchKeys={["managerName", "unitName"]} pageSize={50}
      emptyText={loading ? "Loading notices..." : error ? "Could not load notices." : "No notices have been issued."}
      rowActions={row => <div className="flex min-w-[15rem] max-w-[18rem] flex-wrap gap-2">
        <MainButton text="Details" variant="outline" size="sm" onClick={() => setSelected(row)} />
        {canExtend && !row.supersededAtUtc && <MainButton text="Edit" variant="outline" size="sm" onClick={() => openEdit(row)} />}
        {canExtend && onAdd && <MainButton text="Add a new notice" variant="outline" size="sm" onClick={() => onAdd(row)} />}
        {canExtend && <MainButton text="Delete" variant="danger" size="sm" onClick={() => { setDeleting(row); setSaveError(""); }} />}
        {canExtend && !row.completedAtUtc && !row.supersededAtUtc && <MainButton text="Extend" size="sm" onClick={() => {
          setExtending(row); setDays("3"); setReason(""); setSaveError("");
        }} />}
      </div>} />
    <div className="flex items-center justify-between gap-3 text-sm">
      <span>{data ? `${data.totalCount.toLocaleString("en-GB")} notices, page ${page.toLocaleString("en-GB")}` : ""}</span>
      <div className="flex gap-2">
        <MainButton text="Previous page" variant="outline" size="sm" disabled={page === 1 || loading} onClick={() => setPage(v => v - 1)} />
        <MainButton text="Next page" variant="outline" size="sm" disabled={!data || page * data.pageSize >= data.totalCount || loading} onClick={() => setPage(v => v + 1)} />
      </div>
    </div>
    <Modal open={!!selected} onClose={() => setSelected(null)} title="Notice details">
      {selected && <div className="space-y-4 text-sm leading-7">
        <p className="font-bold">{selected.managerName} / {selected.unitName}</p>
        <p>List month: {formatJalali(civilDate(selected.monthStart)).slice(0, 7)}</p>
        <p>Issued: {instant(selected.issuedAtUtc)}, by {selected.issuedByName ?? "HR"}</p>
        <p>Original deadline: {instant(selected.originalDeadlineUtc)}</p>
        <p className="font-bold">Current deadline: {instant(selected.deadlineUtc)}</p>
        <NoticeBadge status={noticeStatus(selected.completedAtUtc, selected.deadlineUtc, now, selected.supersededAtUtc)} />
        {selected.supersededAtUtc && <p>Replaced on {instant(selected.supersededAtUtc)}. This notice no longer blocks submission.</p>}
        <p className="whitespace-pre-wrap break-words">{selected.message || "Please submit the staff overtime list before the deadline."}</p>
        {selected.completedAtUtc && <p>List submitted: {instant(selected.completedAtUtc)}</p>}
        <h3 className="font-bold">Extension and correction history</h3>
        {selected.extensions.length === 0 ? <p>No changes have been recorded.</p> : selected.extensions.map(e =>
          <div key={e.id} className="rounded-xl bg-gray-50 p-4">
            <p>{instant(e.changedAtUtc)}, {e.changedByName ?? "HR"}</p>
            <p>From {instant(e.previousDeadlineUtc)} to {instant(e.newDeadlineUtc)}</p>
            <p className="whitespace-pre-wrap break-words">{e.reason}</p>
          </div>)}
      </div>}
    </Modal>
    <Modal open={!!extending} onClose={() => { if (!saving) setExtending(null); }} title="Extend the notice deadline">
      <form className="space-y-5" onSubmit={e => { e.preventDefault(); void extend(); }}>
        <p className="text-sm leading-7">{extending?.managerName} / {extending?.unitName}<br />
          If the deadline has already passed, the extra days start from the moment of the extension. Otherwise they are added to the current deadline.</p>
        <TextField name="extension-days" label="Extra days" type="number" min={1} max={365}
          value={days} disabled={saving} required onChange={e => setDays(e.target.value)} />
        <TextField name="extension-reason" label="Reason for the extension" value={reason} maxLength={2000}
          disabled={saving} required onChange={e => setReason(e.target.value)} />
        {saveError && <p role="alert" className="text-sm text-red-800">{saveError}</p>}
        <MainButton type="submit" text={saving ? "Extending..." : "Save extension"} disabled={saving || !validDays(days) || !reason.trim()} />
      </form>
    </Modal>
    <Modal open={!!editing} onClose={() => { if (!saving) setEditing(null); }} title="Edit notice">
      <form className="space-y-5" onSubmit={e => { e.preventDefault(); void saveEdit(); }}>
        <p className="text-sm leading-7">{editing?.managerName} / {editing?.unitName}. You can correct the end date, the list month and the notice text.</p>
        <JalaliDatePicker name="edit-notice-period" label="Date in the list month" value={editPeriod}
          disabled={saving || !!editing?.completedAtUtc} required onChange={setEditPeriod}
          hint={editing?.completedAtUtc ? "The month of a completed notice cannot be changed, so it stays linked to the list." : "Set the original deadline for the target month first. The previous notice for that month will be replaced."} />
        <JalaliDatePicker name="edit-notice-date" label="Deadline day" value={editDate} disabled={saving} required
          onChange={value => { setEditDate(value); setAcceptPast(false); }} />
        <TextField name="edit-notice-time" label="Deadline time (Europe/Brussels)" type="time" value={editTime} disabled={saving} required
          onChange={e => { setEditTime(e.target.value); setAcceptPast(false); }} />
        <TextField name="edit-notice-message" label="Notice text" value={editMessage} maxLength={2000} disabled={saving} onChange={e => setEditMessage(e.target.value)} />
        <TextField name="edit-notice-reason" label="Reason for the correction" value={reason} maxLength={2000} disabled={saving} required onChange={e => setReason(e.target.value)} />
        {officeDeadline(editDate, editTime) && officeDeadline(editDate, editTime)!.getTime() <= now &&
          <label className="flex gap-3 rounded-xl bg-red-50 p-4 text-sm leading-7">
            <input type="checkbox" checked={acceptPast} disabled={saving} onChange={e => setAcceptPast(e.target.checked)} />
            I understand the deadline is in the past. If the notice is not completed, the manager's submission will be blocked immediately.
          </label>}
        {saveError && <p role="alert" className="text-sm text-red-800">{saveError}</p>}
        <MainButton type="submit" text={saving ? "Saving..." : "Save changes"}
          disabled={saving || !editPeriod || !officeDeadline(editDate, editTime) || !reason.trim()
            || (officeDeadline(editDate, editTime)!.getTime() <= now && !acceptPast)} />
      </form>
    </Modal>
    <ConfirmDialog open={!!deleting} onClose={() => { if (!saving) setDeleting(null); }} onConfirm={() => { void remove(); }}
      title="Delete notice" confirmText="Delete notice" danger loading={saving}
      message={`Delete the notice for ${deleting?.managerName ?? ""}? Replaced notices will not be reactivated. If the month's original deadline has passed, that month stays closed for submission.`}>
      {saveError && <p role="alert" className="mt-3 text-sm text-red-800">{saveError}</p>}
    </ConfirmDialog>
  </section>;
}

