"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { overtimeLevelsApi, type EmployeeOvertimePolicy } from "@/libs/api/overtime-levels";
import MainButton from "@/components/button";
import DataTable, { type Column } from "@/components/data-table";
import ConfirmDialog from "@/components/ui/confirm-dialog";
import JalaliDatePicker from "@/components/ui/jalali-date-picker";
import { useToast } from "@/components/ui/toast";
import type { CreateOvertimePayload, Employee } from "@/libs/api/types";
import { normalizeDigits } from "@/libs/auth/digits";
import { useAuth } from "@/context/auth-context";
import { dateToJalali, formatJalali, jalaliMonthLabel, toIsoDateString } from "@/libs/utils/jalali";

interface MonthlyOvertimeFormProps {
  employees: Employee[];
  thirdDepartmentId: string;
  submissionBlockedReason?: string;
  onDateChange?: (date: Date | null) => void;
  onSubmit: (payload: CreateOvertimePayload) => Promise<void>;
}

function parseHours(raw: string | undefined): number | null {
  if (!raw) return 0;
  if (!/^\d+$/.test(raw)) return null;
  const value = Number(raw);
  return Number.isSafeInteger(value) && value <= 2147483647 ? value : null;
}

function formatNumber(value: number): string {
  return value.toLocaleString("en-GB");
}

export default function MonthlyOvertimeForm({
  employees: sourceEmployees,
  thirdDepartmentId,
  submissionBlockedReason,
  onDateChange,
  onSubmit,
}: MonthlyOvertimeFormProps) {
  const toast = useToast();
  const { role } = useAuth();
  const canManageQuotas = role === "hr" || role === "superadmin";
  // No date or month is selected until the manager chooses one.
  const [overtimeDate, setOvertimeDate] = useState<Date | null>(null);
  const [policyState, setPolicyState] = useState<{
    key: string; policies: EmployeeOvertimePolicy[]; error: string;
  }>({ key: "", policies: [], error: "" });
  const [policyReload, setPolicyReload] = useState(0);
  const periodKey = overtimeDate ? toIsoDateString(overtimeDate) : "";
  const policyKey = `${thirdDepartmentId}:${periodKey}`;
  useEffect(() => {
    let cancelled = false;
    if (!periodKey) return;
    setPolicyState({ key: "", policies: [], error: "" });
    overtimeLevelsApi.policies(periodKey, thirdDepartmentId).then(policies => {
      if (!cancelled) setPolicyState({ key: policyKey, policies, error: "" });
    }).catch((cause: unknown) => {
      if (!cancelled) setPolicyState({ key: policyKey, policies: [], error: cause instanceof Error ? cause.message : "Could not load this month's cap." });
    });
    return () => { cancelled = true; };
  }, [periodKey, thirdDepartmentId, policyKey, sourceEmployees, policyReload]);
  const policyById = useMemo(() => new Map(policyState.policies.map(policy => [policy.employeeId, policy])), [policyState.policies]);
  const policyReady = !!periodKey && policyState.key === policyKey && !policyState.error &&
    sourceEmployees.every(employee => policyById.has(employee.id));
  const employees = useMemo(() => sourceEmployees.map(employee => {
    const policy = policyById.get(employee.id);
    return policy && policyState.key === policyKey ? {
      ...employee, monthlyOvertimeQuota: policy.monthlyOvertimeQuota,
      overtimeLevelId: policy.overtimeLevelId, overtimeLevelName: policy.overtimeLevelName,
    } : employee;
  }), [sourceEmployees, policyById, policyState.key, policyKey]);
  const [hours, setHours] = useState<Record<string, string>>({});
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [saveError, setSaveError] = useState("");
  const submitInProgress = useRef(false);
  const activeEmployees = useMemo(() => employees
    .filter((employee) => employee.isActive !== false)
    .sort((a, b) => a.lastName.localeCompare(b.lastName, "fa")
      || a.firstName.localeCompare(b.firstName, "fa")
      || String(a.personalCode).localeCompare(String(b.personalCode), "fa", { numeric: true })),
  [employees]);

  const selected: { employee: Employee; hours: number }[] = [];
  let hasInvalid = false;
  for (const employee of activeEmployees) {
    const value = parseHours(hours[employee.id]);
    if (value === null) hasInvalid = true;
    else if (value > 0) selected.push({ employee, hours: value });
  }
  const overQuota = policyReady ? selected.filter(({ employee, hours: entered }) =>
    (employee.overtimeLevelId != null || employee.monthlyOvertimeQuota > 0) && entered > employee.monthlyOvertimeQuota) : [];
  const totalHours = selected.reduce((sum, entry) => sum + entry.hours, 0);
  const jalaliDate = overtimeDate ? dateToJalali(overtimeDate) : null;
  const monthLabel = jalaliDate
    ? jalaliMonthLabel(jalaliDate.jy, jalaliDate.jm).replace(/\d/g, (digit) => "0123456789"[Number(digit)])
    : "Not selected";
  const fieldsDisabled = submitting || confirmOpen;
  function validationMessage(): string | null {
    if (!overtimeDate) return "Choose the overtime date from the calendar.";
    if (!policyReady) return policyState.error || "The hours cap for the selected month has not loaded yet. Choose the date again.";
    if (hasInvalid) return "Overtime must be a whole number of zero or more, within the allowed range.";
    if (selected.length === 0) return "Enter overtime for at least one employee.";
    if (overQuota.length > 0) return "Overtime for some employees is above the monthly cap.";
    return submissionBlockedReason ?? null;
  }

  function handleOpenConfirm() {
    if (fieldsDisabled) return;
    const message = validationMessage();
    if (message) { toast.error(message); return; }
    setSaveError("");
    setConfirmOpen(true);
  }

  async function handleSubmit() {
    if (submitInProgress.current) return;
    const message = validationMessage();
    if (message || !overtimeDate) {
      toast.error(message ?? "Choose an overtime date.");
      setConfirmOpen(false);
      return;
    }
    submitInProgress.current = true;
    setSubmitting(true);
    setSaveError("");
    try {
      // Send a civil date without UTC conversion, preserving the chosen day
      // even when the browser and API run in different time zones.
      const overtimeIsoDate = `${toIsoDateString(overtimeDate)}T00:00:00`;
      await onSubmit({
        thirdDepartmentId,
        details: selected.map((entry) => ({
          employeeId: entry.employee.id,
          overtimeDate: overtimeIsoDate,
          overtimeHours: entry.hours,
        })),
      });
      setHours({});
      setOvertimeDate(null);
      onDateChange?.(null);
      setConfirmOpen(false);
    } catch (cause) {
      // Keep all entered values for correction/retry; consume the rejected
      // promise so the confirmation handler does not produce an app error.
      setSaveError(cause instanceof Error ? cause.message : "Could not save the overtime.");
    } finally {
      submitInProgress.current = false;
      setSubmitting(false);
    }
  }

  const columns: Column<Employee>[] = [
    { key: "firstName", label: "First name" },
    { key: "lastName", label: "Last name" },
    { key: "personalCode", label: "Employee number", align: "center" },
    { key: "overtimeLevelName", label: "Overtime level this month", render: (_, employee) =>
      policyReady ? employee.overtimeLevelName || "Not set (legacy)" : "Choose a month first" },
    {
      key: "monthlyOvertimeQuota", label: "Hours cap", align: "center",
      render: (_value, employee) => (
        <div className="flex flex-col items-center gap-1">
          {!policyReady ? <span className="text-xs text-gray-400">Waiting for the month</span> :
            employee.overtimeLevelId != null || employee.monthlyOvertimeQuota > 0
            ? <span className="font-semibold text-gray-700">{formatNumber(employee.monthlyOvertimeQuota)}</span>
            : <span className="text-xs text-gray-400">No cap</span>}
          {canManageQuotas && <a href="/hr/overtime-levels" className="text-xs font-bold text-primary">Manage levels</a>}
        </div>
      ),
    },
    {
      key: "overtimeAmount", label: "Hours", align: "center",
      render: (_value, employee) => {
        const raw = hours[employee.id] ?? "";
        const parsed = parseHours(raw);
        const quotaExceeded = policyReady && parsed !== null && (employee.overtimeLevelId != null || employee.monthlyOvertimeQuota > 0)
          && parsed > employee.monthlyOvertimeQuota;
        const invalid = parsed === null;
        return (
          <div className="flex flex-col items-center gap-1">
            <input
              type="text" inputMode="numeric" dir="ltr" value={raw} placeholder="0"
              aria-label={`Overtime for ${employee.firstName} ${employee.lastName}`}
              aria-invalid={invalid || quotaExceeded}
              disabled={fieldsDisabled}
              onChange={(event) => {
                const value = normalizeDigits(event.target.value);
                // Preserve invalid signs/decimals so -5 and 1.5 cannot silently
                // become 5 and 15 hours.
                setHours((current) => ({ ...current, [employee.id]: value }));
                setSaveError("");
              }}
              className={`h-10 w-24 rounded-lg border px-3 text-center text-sm font-bold outline-none transition-colors ${
                invalid ? "border-red-400 bg-red-50 text-red-700"
                  : quotaExceeded ? "border-amber-400 bg-amber-50 text-amber-800"
                    : parsed && parsed > 0 ? "border-primary bg-primary/5 text-gray-900"
                      : "border-gray-300 bg-white text-gray-900 focus:border-primary"
              }`}
            />
            {invalid && <span className="text-[10px] font-bold text-red-700">Enter a whole number</span>}
            {quotaExceeded && <span className="text-[10px] font-bold text-amber-700">Above the cap</span>}
          </div>
        );
      },
    },

  ];

  return (
    <div dir="ltr" className="flex flex-col gap-5">
      <div className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-end justify-between gap-5">
          <div className="w-full sm:w-80">
            <JalaliDatePicker
              name="overtime-date" label="Overtime date" required
              value={overtimeDate}
              onChange={(date) => {
                const selectedDate = date && !Number.isNaN(date.getTime()) ? date : null;
                setOvertimeDate(selectedDate);
                onDateChange?.(selectedDate);
                setSaveError("");
              }}
              placeholder="Choose a date from the calendar"
              hint="Each row is the total hours for the calendar month of the selected date."
              disabled={fieldsDisabled}
            />
          </div>
          <div className="flex flex-wrap items-center gap-3 text-sm">
            <span className="rounded-xl border border-gray-200 bg-gray-50 px-4 py-2">
              Unit headcount: <strong>{formatNumber(activeEmployees.length)}</strong>
            </span>
            <span className="rounded-xl border border-primary/20 bg-primary/5 px-4 py-2">
              With overtime: <strong>{formatNumber(selected.length)}</strong>
            </span>
            <span className="rounded-xl border border-gray-200 px-4 py-2">
              Total: <strong>{formatNumber(totalHours)} hours</strong>
            </span>
          </div>
        </div>
      </div>

      <DataTable columns={columns} data={activeEmployees} getRowId={(row) => row.id}
        searchKeys={["firstName", "lastName", "personalCode", "nationalCode"]}
        searchPlaceholder="Search employees..." emptyText="No active employees are recorded for your unit."
        pageSize={20}
        rowClassName={(employee) => {
          const value = parseHours(hours[employee.id]);
          if (value === null) return "bg-red-50/70";
          if (policyReady && (employee.overtimeLevelId != null || employee.monthlyOvertimeQuota > 0) && value > employee.monthlyOvertimeQuota) return "bg-amber-50/70";
          return value > 0 ? "bg-primary/[0.03]" : "";
        }}
      />

      {selected.length > 0 && <section className="rounded-2xl border border-primary/20 bg-primary/[0.03] p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3"><h3 className="font-bold">Overtime being entered ({selected.length.toLocaleString("en-GB")})</h3>
          <p className="text-xs text-gray-600">Edit each person's hours here. This list has not been submitted yet.</p></div>
        <div className="max-h-72 overflow-auto"><table className="w-full text-left text-sm"><thead><tr className="bg-white"><th className="p-2">Full name</th><th className="p-2">Employee number</th><th className="p-2">Hours</th><th className="p-2">Remove</th></tr></thead>
          <tbody>{selected.map(({ employee }) => <tr className="border-t border-gray-200" key={employee.id}>
            <td className="p-2">{employee.firstName} {employee.lastName}</td><td className="p-2">{employee.personalCode}</td>
            <td className="p-2"><input className="w-20 rounded-lg border border-gray-300 p-2 text-center" inputMode="numeric" dir="ltr"
              aria-label={`Edit hours for ${employee.firstName} ${employee.lastName}`} disabled={fieldsDisabled} value={hours[employee.id] ?? ""}
              onChange={event => setHours(current => ({ ...current, [employee.id]: normalizeDigits(event.target.value) }))} /></td>
            <td className="p-2"><button type="button" disabled={fieldsDisabled} onClick={() => setHours(current => ({ ...current, [employee.id]: "0" }))}
              className="text-red-700 hover:underline">Remove</button></td>
          </tr>)}</tbody></table></div>
      </section>}

      {periodKey && !policyReady && <div role={policyState.error ? "alert" : "status"} className="rounded-xl bg-amber-50 p-4 text-sm text-amber-800">
        {policyState.error || "Loading the hours cap for the selected month..."}
        {policyState.key === policyKey && <button type="button" className="ml-3 font-bold underline"
          onClick={() => setPolicyReload(value => value + 1)}>Try again</button>}
      </div>}
      {hasInvalid && <p role="alert" className="text-sm text-red-700">Correct the highlighted invalid values.</p>}
      {overQuota.length > 0 && <p role="alert" className="text-sm text-amber-800">
        Overtime for {formatNumber(overQuota.length)} people is above the monthly cap.
      </p>}
      <p className="text-xs leading-6 text-gray-500">
        Employees with a blank or zero value are not submitted. Each person's hours cap, including earlier requests in the same calendar month, is checked when you save. A unit manager cannot record overtime for themselves.
      </p>

      <div className="sticky bottom-4 z-10 rounded-2xl border border-gray-200 bg-white/95 p-4 shadow-lg backdrop-blur">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="text-sm text-gray-700">
            Selected month: <strong>{monthLabel}</strong>
            {overtimeDate && <span className="ml-4">Date: <strong dir="ltr">{formatJalali(overtimeDate)}</strong></span>}
          </div>
          <MainButton text={submitting ? "Saving..." : overtimeDate
            ? `Submit overtime for ${monthLabel}` : "Choose an overtime date first"}
            onClick={handleOpenConfirm}
            disabled={fieldsDisabled || !overtimeDate || !policyReady || activeEmployees.length === 0
              || selected.length === 0 || hasInvalid || overQuota.length > 0 || Boolean(submissionBlockedReason)}
          />
        </div>
        {submissionBlockedReason && <p className="mt-2 text-xs text-amber-700">{submissionBlockedReason}</p>}
      </div>

      <ConfirmDialog open={confirmOpen} onClose={() => { if (!submitting) setConfirmOpen(false); }}
        onConfirm={handleSubmit} loading={submitting} title="Record monthly overtime" confirmText="Save and submit"
        message={`Overtime for ${monthLabel}, dated ${formatJalali(overtimeDate)}, will be recorded for ${formatNumber(selected.length)} people (${formatNumber(totalHours)} hours) and sent to HR for approval.`}
      >
        {saveError && <p role="alert" className="mt-3 rounded-xl bg-red-50 p-3 text-sm text-red-700">{saveError}</p>}
      </ConfirmDialog>
    </div>
  );
}
