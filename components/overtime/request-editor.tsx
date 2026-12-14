"use client";

import { useEffect, useMemo, useState } from "react";
import Modal from "@/components/ui/modal";
import MainButton from "@/components/button";
import LoadingSpinner from "@/components/ui/loading-spinner";
import ExcelExportButton from "@/components/ui/excel-export-button";
import { useToast } from "@/components/ui/toast";
import { api } from "@/libs/api/services";
import { normalizeDigits } from "@/libs/auth/digits";
import type { CreateOvertimePayload, OvertimeRequest, OvertimeRequestDetail } from "@/libs/api/types";
import { classifyOvertimeStatus } from "@/libs/utils/overtime";
import { formatJalali } from "@/libs/utils/jalali";

interface Props {
  request: OvertimeRequest | null;
  onClose: () => void;
  onSaved: (result: OvertimeRequest) => void;
}
export default function OvertimeRequestEditor({ request, onClose, onSaved }: Props) {
  const toast = useToast();
  const [details, setDetails] = useState<OvertimeRequestDetail[]>([]);
  const [draft, setDraft] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const id = request?.id;
  useEffect(() => {
    if (!id) { setDetails([]); setDraft({}); return; }
    let alive = true;
    setLoading(true); setError(""); setDetails([]);
    api.overtime.getById(id).then(full => {
      if (!alive) return;
      if (!full?.details?.length) throw new Error("No lines were found for this request.");
      setDetails(full.details);
      setDraft(Object.fromEntries(full.details.map(row => [row.id, String(row.overtimeHours)])));
    }).catch(cause => { if (alive) setError(cause instanceof Error ? cause.message : "Could not load the lines"); })
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, [id]);

  const validRows = useMemo(() => details.filter(row => /^[0-9]+$/.test(draft[row.id] ?? "")
    && Number.isSafeInteger(Number(draft[row.id])) && Number(draft[row.id]) > 0
    && Number(draft[row.id]) <= 2147483647), [details, draft]);
  const invalid = details.some(row => !/^[0-9]+$/.test(draft[row.id] ?? "") || !Number.isSafeInteger(Number(draft[row.id])) || Number(draft[row.id]) > 2147483647);
  const total = validRows.reduce((sum, row) => sum + Number(draft[row.id]), 0);
  async function save() {
    if (!request || saving || loading || invalid || !validRows.length || classifyOvertimeStatus(request.statusName) !== "pendingHr") return;
    setSaving(true); setError("");
    try {
      const payload: CreateOvertimePayload = {
        thirdDepartmentId: request.thirdDepartmentId,
        details: validRows.map(row => ({ employeeId: row.employeeId,
          overtimeDate: `${row.overtimeDate.slice(0, 10)}T00:00:00`,
          overtimeHours: Number(draft[row.id]), description: row.description ?? undefined })),
      };
      const saved = await api.overtime.update(request.id, payload);
      toast.success("Overtime hours updated.");
      onSaved(saved);
      onClose();
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Could not update the request"); }
    finally { setSaving(false); }
  }
  return <Modal open={request !== null} onClose={() => { if (!saving) onClose(); }} size="lg"
    title={`Edit overtime ${request?.thirdDepartmentName ?? ""}`} footer={
      <><MainButton text="Cancel" variant="outline" disabled={saving} onClick={onClose} />
        <MainButton text={saving ? "Saving..." : "Save changes"} disabled={loading || saving || invalid || validRows.length === 0}
          onClick={() => { void save(); }} /></>
    }>
    {request && <div dir="ltr" className="space-y-4">
      <p className="text-sm text-gray-600">Request month: <strong>{formatJalali(request.overtimeMonth).slice(0, 7)}</strong> — only requests waiting for HR can be edited.</p>
      {loading ? <div className="flex items-center gap-2"><LoadingSpinner />Loading lines...</div> : <>
        <div className="flex justify-between gap-3"><p className="text-sm font-bold">{validRows.length.toLocaleString("en-GB")} people — {total.toLocaleString("en-GB")} hours</p>
          <ExcelExportButton rows={details.map(row => ({ ...row, overtimeHours: Number(draft[row.id]) || 0,
              totalAmount: (Number(draft[row.id]) || 0) * (row.hourlyRateAtTime ?? 0) }))}
            kind="detail" filename={`overtime-edit-${request.id}`} /></div>
        <div className="overflow-x-auto"><table className="w-full text-right text-sm"><thead><tr className="border-b border-gray-200 bg-gray-50">
          <th className="p-3">Employee</th><th className="p-3">Employee number</th><th className="p-3">Date</th><th className="p-3">Hours (zero removes the line)</th>
        </tr></thead><tbody>{details.map(row => <tr key={row.id} className="border-b border-gray-100">
          <td className="p-3">{row.employeeName || row.employeeId}</td><td className="p-3">{row.personalCode ?? "—"}</td>
          <td className="p-3" dir="ltr">{formatJalali(row.overtimeDate)}</td>
          <td className="p-3"><input aria-label={`Hours for ${row.employeeName ?? row.employeeId}`} value={draft[row.id] ?? ""}
            disabled={saving} onChange={event => { setDraft(old => ({ ...old, [row.id]: normalizeDigits(event.target.value) })); setError(""); }}
            className="w-28 rounded-lg border border-gray-300 p-2 text-center" inputMode="numeric" dir="ltr" /></td>
        </tr>)}</tbody></table></div>
        <p className="text-xs leading-6 text-gray-500">Zero removes that line from the request. At least one line must remain. Caps and unit membership are checked on the server when you save.</p>
      </>}
      {error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-800">{error}</p>}
      {invalid && <p role="alert" className="text-sm text-red-700">Every value must be a whole number of zero or more.</p>}
    </div>}
  </Modal>;
}
