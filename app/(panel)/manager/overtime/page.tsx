
"use client";

import { useEffect, useState } from "react";
import { useAuth } from "@/context/auth-context";
import MainButton from "@/components/button";
import PageHeader from "@/components/page-header";
import DataTable, { type Column } from "@/components/data-table";
import StatusBadge from "@/components/ui/status-badge";
import MonthlyOvertimeForm from "@/components/overtime/monthly-overtime-form";
import DownloadActions from "@/components/overtime/download-actions";
import OvertimeRequestEditor from "@/components/overtime/request-editor";
import ExcelExportButton from "@/components/ui/excel-export-button";
import { dateToJalali } from "@/libs/utils/jalali";
import { classifyOvertimeStatus } from "@/libs/utils/overtime";
import SearchableSelect from "@/components/ui/searchable-select";
import { useToast } from "@/components/ui/toast";
import { api } from "@/libs/api/services";
import { getThirdDepartmentIdFromToken } from "@/libs/api/backend";
import {
  unwrapPage,
  type CreateOvertimePayload,
  type Employee,
  type OvertimeRequest,
  type ThirdDepartment,
} from "@/libs/api/types";
import { formatJalali, toIsoDateString } from "@/libs/utils/jalali";
import { overtimeNoticesApi, type SubmissionAccess } from "@/libs/api/overtime-notices";
import { useServerNow } from "@/components/overtime/notice-ledger";
import { DeadlineAlert } from "@/components/overtime/deadline-alert";
import { notifyNoticeChanged, NOTICE_CHANGED_EVENT } from "@/libs/utils/overtime-notices";

function errorMessage(cause: unknown, fallback: string): string {
  return cause instanceof Error ? cause.message : fallback;
}

export default function ManagerOvertimePage() {
  const toast = useToast();
  const { user, role, token, isAuthLoaded } = useAuth();
  const isSuperAdmin = role === "superadmin";
  const [selectedDepartmentId, setSelectedDepartmentId] = useState("");
  const [departments, setDepartments] = useState<ThirdDepartment[]>([]);
  const [departmentsLoading, setDepartmentsLoading] = useState(false);
  const [departmentsError, setDepartmentsError] = useState("");
  const userId = user?.id;
  const departmentId = isSuperAdmin ? selectedDepartmentId : user?.thirdDepartmentId ?? getThirdDepartmentIdFromToken(token ?? "");
  const [loading, setLoading] = useState(true);
  const [historyLoading, setHistoryLoading] = useState(true);
  const [checkingSignature, setCheckingSignature] = useState(true);
  const [hasSignature, setHasSignature] = useState(false);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [requests, setRequests] = useState<OvertimeRequest[]>([]);
  const [editingRequest, setEditingRequest] = useState<OvertimeRequest | null>(null);
  const [employeeError, setEmployeeError] = useState("");
  const [historyError, setHistoryError] = useState("");
  const [signatureError, setSignatureError] = useState("");
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [signatureAttempt, setSignatureAttempt] = useState(0);
  const [selectedPeriod, setSelectedPeriod] = useState("");
  const [accessState, setAccessState] = useState<{ key: string; data: SubmissionAccess | null; error: string }>({
    key: "", data: null, error: "",
  });
  const [accessAttempt, setAccessAttempt] = useState(0);
  const accessKey = `${userId}:${selectedPeriod}`;
  const accessNow = useServerNow(accessState.data?.serverNowUtc);
  useEffect(() => {
    if (!isAuthLoaded || role !== "manager" || !userId) return;
    let disposed = false; let running = false;
    setAccessState({ key: accessKey, data: null, error: "" });
    async function check() {
      if (running) return; running = true;
      try {
        const data = await overtimeNoticesApi.access(selectedPeriod || undefined);
        if (!disposed) setAccessState({ key: accessKey, data, error: "" });
      } catch (cause) {
        if (!disposed) setAccessState({ key: accessKey, data: null,
          error: errorMessage(cause, "Could not check the submission deadline.") });
      } finally { running = false; }
    }
    void check();
    const timer = window.setInterval(() => { if (!document.hidden) void check(); }, 30000);
    const onFocus = () => { void check(); };
    window.addEventListener("focus", onFocus);
    window.addEventListener(NOTICE_CHANGED_EVENT, onFocus);
    document.addEventListener("visibilitychange", onFocus);
    return () => {
      disposed = true; window.clearInterval(timer); window.removeEventListener("focus", onFocus);
      window.removeEventListener(NOTICE_CHANGED_EVENT, onFocus); document.removeEventListener("visibilitychange", onFocus);
    };
  }, [isAuthLoaded, role, userId, selectedPeriod, accessKey, accessAttempt]);
  const accessBlockedReason = role !== "manager" ? undefined
    : accessState.key !== accessKey || (!accessState.data && !accessState.error) ? "Checking the submission deadline..."
    : accessState.error ? "The deadline check failed. Check again to enable submission."
    : !accessState.data?.canSubmit ? accessState.data?.reason ?? "The submission deadline has passed."
    : accessState.data.deadlineUtc && accessNow >= Date.parse(accessState.data.deadlineUtc)
      ? "The submission deadline has passed. Ask HR for a notice or an extension." : undefined;

  useEffect(() => {
    if (!isSuperAdmin) return;
    let cancelled = false;
    setDepartmentsLoading(true); setDepartmentsError("");
    api.thirdDepartments.getAll({ pageSize: 10000 }).then(result => { if (!cancelled) setDepartments(unwrapPage(result)); })
      .catch(cause => { if (!cancelled) setDepartmentsError(errorMessage(cause, "Could not load units.")); })
      .finally(() => { if (!cancelled) setDepartmentsLoading(false); });
    return () => { cancelled = true; };
  }, [isSuperAdmin, loadAttempt]);

  useEffect(() => {
    if (!isAuthLoaded) return;
    let cancelled = false;
    setEmployees([]);
    setRequests([]);
    setEmployeeError("");
    setHistoryError("");

    if (!userId || !departmentId) {
      setLoading(false);
      setHistoryLoading(false);
      return;
    }

    setLoading(true);
    setHistoryLoading(true);

    // Employee loading must not depend on signatures or request history.
    void api.employees.getOvertimeEligible(departmentId)
      .then((result) => {
        if (!cancelled) setEmployees(unwrapPage(result));
      })
      .catch((cause: unknown) => {
        if (!cancelled) setEmployeeError(errorMessage(cause, "Could not load the unit's employees."));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    void api.overtime.getAllPages({ thirdDepartmentId: departmentId })
      .then((result) => {
        if (!cancelled) {
          const loaded = unwrapPage(result);
          const loadedIds = new Set(loaded.map((request) => request.id));
          // Keep a request created while the initial history GET was pending.
          setRequests((current) => [...loaded, ...current.filter((request) => !loadedIds.has(request.id))]);
        }
      })
      .catch((cause: unknown) => {
        if (!cancelled) setHistoryError(errorMessage(cause, "Could not load requests."));
      })
      .finally(() => {
        if (!cancelled) setHistoryLoading(false);
      });

    return () => { cancelled = true; };
  }, [isAuthLoaded, userId, departmentId, loadAttempt]);

  useEffect(() => {
    if (!isAuthLoaded) return;
    let cancelled = false;
    setHasSignature(false);
    setSignatureError("");
    if (isSuperAdmin) {
      setHasSignature(true); setCheckingSignature(false);
      return;
    }
    if (!userId) {
      setCheckingSignature(false);
      return;
    }

    setCheckingSignature(true);
    void api.signs.getAll({ userId, pageSize: 1 })
      .then((result) => {
        if (!cancelled) setHasSignature(unwrapPage(result).length > 0);
      })
      .catch((cause: unknown) => {
        if (!cancelled) setSignatureError(errorMessage(cause, "Could not check the digital signature."));
      })
      .finally(() => {
        if (!cancelled) setCheckingSignature(false);
      });

    return () => { cancelled = true; };
  }, [isAuthLoaded, userId, isSuperAdmin, signatureAttempt]);

  async function handleSubmit(payload: CreateOvertimePayload) {
    if (!departmentId || checkingSignature || !hasSignature) {
      const message = "Before submitting overtime, add your signature under My signature.";
      toast.error(message);
      throw new Error(message);
    }
    try {
      if (role === "manager") {
        const access = await overtimeNoticesApi.access(payload.details[0]?.overtimeDate?.slice(0, 10));
        if (!access.canSubmit) throw new Error(access.reason ?? "The submission deadline has passed.");
      }
      const created = await api.overtime.create({ ...payload, thirdDepartmentId: departmentId });
      // A failed history refresh must not turn a successful save into a retry.
      setRequests((current) => [created, ...current.filter((request) => request.id !== created.id)]);
      toast.success("Overtime has been submitted to HR for approval.");
      setAccessAttempt(value => value + 1);
      notifyNoticeChanged();
    } catch (cause) {
      setAccessAttempt(value => value + 1);
      toast.error(errorMessage(cause, "Could not submit overtime."));
      throw cause;
    }
  }

  const submissionBlockedReason = accessBlockedReason ?? (checkingSignature
    ? "Checking the digital signature..."
    : signatureError
      ? "The signature check failed. Check again to enable submission."
      : !hasSignature
        ? "To submit overtime, add your signature under My signature."
        : undefined);
  const departmentName = employees[0]?.assignedDepartmentName ?? requests[0]?.thirdDepartmentName;
  // Selecting a month immediately reveals every previously saved request for it.
  const sameMonthRequests = selectedPeriod ? requests.filter(request => {
    if (!request.overtimeMonth) return false;
    const selected = dateToJalali(new Date(`${selectedPeriod}T12:00:00`));
    const saved = dateToJalali(new Date(`${request.overtimeMonth.slice(0, 10)}T12:00:00`));
    return selected.jy === saved.jy && selected.jm === saved.jm;
  }) : [];
  const sortedRequests = [...requests].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );
  const columns: Column<OvertimeRequest>[] = [
    {
      key: "overtimeMonth", label: "Overtime month", align: "center",
      render: (value) => <span dir="ltr">{formatJalali(value as string | null).substring(0, 7)}</span>,
    },
    { key: "submitedByUserName", label: "Submitted by" },
    { key: "detailsCount", label: "People", align: "center", isFormattedNumber: true },
    { key: "totalHours", label: "Total hours", align: "center", isFormattedNumber: true },
    {
      key: "statusName", label: "Status", align: "center",
      render: (value) => <StatusBadge status={String(value)} />,
    },
    {
      key: "createdAt", label: "Date submitted", align: "center",
      render: (value) => <span dir="ltr">{formatJalali(String(value))}</span>,
    },
  ];

  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        title="Submit overtime"
        subtitle={departmentName
          ? `Unit ${departmentName} — choose the overtime date from the calendar.`
          : "Choose the overtime date from the calendar."}
      />
      {role === "manager" && selectedPeriod && <DeadlineAlert
        access={accessState.key === accessKey ? accessState.data : null} now={accessNow}
        error={accessState.error} onRefresh={() => setAccessAttempt(v => v + 1)} />}

      {isSuperAdmin && <div className="space-y-3 rounded-2xl border border-gray-200 bg-white p-5">
        <SearchableSelect label="Unit for this overtime" value={selectedDepartmentId} onChange={setSelectedDepartmentId}
          disabled={departmentsLoading} placeholder={departmentsLoading ? "Loading units..." : "Select a unit"}
          options={departments.map(unit => ({ value: unit.id, label: unit.thirdDepartmentName }))} />
        {departmentsError && <div role="alert" className="text-sm text-red-700"><p>{departmentsError}</p>
          <MainButton text="Reload units" variant="outline" onClick={() => setLoadAttempt(value => value + 1)} /></div>}
      </div>}

      {!isAuthLoaded || loading ? (
        <div className="rounded-2xl border border-gray-200 bg-white py-24 text-center text-sm text-gray-500">
          Loading the unit's employees...
        </div>
      ) : !departmentId ? (
        isSuperAdmin ? <p className="rounded-2xl bg-primary/5 p-5 text-sm text-gray-600">Select a unit to see its employees and submit overtime.</p> :
        <div role="alert" className="rounded-2xl border border-red-200 bg-red-50 p-5 text-sm text-red-800">
          Your account is not linked to an organisational unit. Ask a system administrator to set your unit under Users and roles, then sign in again.
        </div>
      ) : employeeError ? (
        <div role="alert" className="space-y-3 rounded-2xl border border-red-200 bg-red-50 p-5 text-sm text-red-800">
          <p>{employeeError}</p>
          <MainButton text="Reload" variant="outline" onClick={() => setLoadAttempt((value) => value + 1)} />
        </div>
      ) : (
        <>
          {submissionBlockedReason && !accessBlockedReason && (
            <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-amber-200 bg-amber-50 p-5">
              <div className="text-sm text-amber-800">
                <p className="font-bold">{submissionBlockedReason}</p>
                {signatureError && <p className="mt-1 text-xs">{signatureError}</p>}
                <p className="mt-1 text-xs">You can enter the date and overtime for employees now.</p>
              </div>
              <div className="flex flex-wrap gap-2">
                <MainButton text="Check signature again" variant="outline" disabled={checkingSignature}
                  onClick={() => setSignatureAttempt((value) => value + 1)} />
              </div>
            </div>
          )}

          {selectedPeriod && <section className="space-y-4 rounded-2xl border border-gray-200 bg-white p-5">
            <div className="flex flex-wrap justify-between gap-3">
              <h2 className="font-black">Overtime recorded for the selected month</h2>
              <ExcelExportButton rows={sameMonthRequests} kind="request" filename={`overtime-month-${selectedPeriod}`} />
            </div>
            <p className="text-sm text-gray-500">{sameMonthRequests.length.toLocaleString("en-GB")} requests have been recorded this month. To change hours on a request awaiting HR, choose Edit.</p>
            <DataTable columns={columns} data={sameMonthRequests} getRowId={row => row.id}
              emptyText={historyLoading ? "Loading history..." : "No overtime has been recorded for this month."}
              rowActions={row => <div className="flex items-center gap-2">
                {classifyOvertimeStatus(row.statusName) === "pendingHr" && <MainButton text="Edit" size="sm" variant="outline" onClick={() => setEditingRequest(row)} />}
                <DownloadActions requestId={row.id} variant="icons" />
              </div>} />
          </section>}

          <MonthlyOvertimeForm
            key={`${userId}:${departmentId}`}
            employees={employees}
            thirdDepartmentId={departmentId}
            submissionBlockedReason={submissionBlockedReason}
            onDateChange={date => setSelectedPeriod(date ? toIsoDateString(date) : "")}
            onSubmit={handleSubmit}
          />



          <div className="flex flex-col gap-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-lg font-black text-gray-900">Requests recorded for the unit</h2>
              <ExcelExportButton rows={sortedRequests} kind="request" filename="manager-overtime-history" />
            </div>
            {historyLoading && (
              <p className="text-sm text-gray-500">Loading requests...</p>
            )}
            {historyError && (
              <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
                {historyError}
              </div>
            )}
            <DataTable columns={columns} data={sortedRequests} getRowId={(row) => row.id}
              emptyText={historyLoading ? "Loading requests..."
                : historyError ? "Previous requests could not be loaded." : "No requests have been recorded for your unit yet."}
              pageSize={10}
              rowActions={(row) => <div className="flex items-center gap-2">
                {classifyOvertimeStatus(row.statusName) === "pendingHr" &&
                  <MainButton text="Edit" size="sm" variant="outline" onClick={() => setEditingRequest(row)} />}
                <DownloadActions requestId={row.id} variant="icons" />
              </div>}
            />
          </div>
        </>
      )}
      <OvertimeRequestEditor request={editingRequest} onClose={() => setEditingRequest(null)}
        onSaved={updated => setRequests(current => current.map(row => row.id === updated.id ? updated : row))} />
    </div>
  );
}
