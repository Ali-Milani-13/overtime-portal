"use client";

import { useEffect, useState } from "react";
import PageHeader from "@/components/page-header";
import MainButton from "@/components/button";
import DataTable, { type Column } from "@/components/data-table";
import TextField from "@/components/ui/text-field";
import ConfirmDialog from "@/components/ui/confirm-dialog";
import StatusBadge from "@/components/ui/status-badge";
import Icon from "@/components/ui/icon";
import LoadingSpinner from "@/components/ui/loading-spinner";
import DownloadActions from "./download-actions";
import RequestDetailsModal from "./request-details-modal";
import OvertimeRequestEditor from "./request-editor";
import ExcelExportButton from "@/components/ui/excel-export-button";
import { useToast } from "@/components/ui/toast";
import { api } from "@/libs/api/services";
import { unwrapPage, type OvertimeRequest, type ThirdDepartment } from "@/libs/api/types";
import { classifyOvertimeStatus, type OvertimeStatusKey } from "@/libs/utils/overtime";
import { formatJalali } from "@/libs/utils/jalali";

interface ApprovalQueueProps {
  stage: "hr" | "finance";
  title: string;
  subtitle?: string;
  serverExport?: boolean;
}

type StatusView = OvertimeStatusKey | "all";

const STATUS_VIEWS: Record<"hr" | "finance", { value: StatusView; label: string }[]> = {
  hr: [
    { value: "pendingHr", label: "Pending HR approval" },
    { value: "pendingFinance", label: "Approved by HR — pending finance" },
    { value: "hrRejected", label: "Rejected by HR" },
    { value: "financeApproved", label: "Approved by finance" },
    { value: "all", label: "All statuses" },
  ],
  finance: [
    { value: "pendingFinance", label: "Pending finance approval" },
    { value: "financeApproved", label: "Approved by finance" },
    { value: "financeRejected", label: "Rejected by finance" },
    { value: "all", label: "All statuses" },
  ],
};

function monthCell(value: string | null | undefined): string {
  const formatted = formatJalali(value);
  return formatted === "-" ? "-" : formatted.substring(0, 7);
}

export default function ApprovalQueue({
  stage,
  title,
  subtitle,
  serverExport = false,
}: ApprovalQueueProps) {
  const toast = useToast();
  const pendingKey: OvertimeStatusKey = stage === "hr" ? "pendingHr" : "pendingFinance";
  const [rows, setRows] = useState<OvertimeRequest[]>([]);
  const [units, setUnits] = useState<ThirdDepartment[]>([]);
  const [statusView, setStatusView] = useState<StatusView>(pendingKey);
  const [loading, setLoading] = useState(true);
  const [detailFor, setDetailFor] = useState<OvertimeRequest | null>(null);
  const [editingRequest, setEditingRequest] = useState<OvertimeRequest | null>(null);
  const [confirm, setConfirm] = useState<{ type: "approve" | "reject"; ids: string[] } | null>(null);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [exporting, setExporting] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const [overtimeResult, unitsResult] = await Promise.all([
        api.overtime.getAllPages(),
        api.thirdDepartments.getAll({ pageSize: 500 }),
      ]);
      setRows(unwrapPage(overtimeResult));
      setUnits(unwrapPage(unitsResult));
    } catch (cause) {
      toast.error(cause instanceof Error ? cause.message : "Could not load requests");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const visible =
    statusView === "all"
      ? rows
      : rows.filter((row) => classifyOvertimeStatus(row.statusName) === statusView);

  const totalHours = visible.reduce((sum, row) => sum + (row.totalHours ?? 0), 0);

  const handleConfirm = async () => {
    if (!confirm) return;
    if (confirm.type === "reject" && reason.trim().length < 3) {
      toast.error("A rejection reason of at least 3 characters is required");
      return;
    }
    setBusy(true);
    let succeeded = 0;
    let failed = 0;
    for (const id of confirm.ids) {
      try {
        if (confirm.type === "approve") {
          if (stage === "hr") await api.overtime.hrApprove(id);
          else await api.overtime.financeApprove(id);
        } else {
          if (stage === "hr") await api.overtime.hrReject(id, reason.trim());
          else await api.overtime.financeReject(id, reason.trim());
        }
        succeeded += 1;
      } catch {
        failed += 1;
      }
    }
    setBusy(false);
    if (succeeded > 0) {
      toast.success(
        `${succeeded.toLocaleString("en-GB")} request(s) ${confirm.type === "approve" ? "approved" : "rejected"}`
      );
    }
    if (failed > 0) {
      toast.error(`${failed.toLocaleString("en-GB")} request(s) could not be updated`);
    }
    setConfirm(null);
    setReason("");
    load();
  };

  const handleServerExport = async () => {
    setExporting(true);
    try {
      await api.overtime.exportFinance();
      toast.success("Excel file downloaded");
    } catch (cause) {
      toast.error(cause instanceof Error ? cause.message : "Could not export to Excel");
    } finally {
      setExporting(false);
    }
  };

  const columns: Column<OvertimeRequest>[] = [
    { key: "thirdDepartmentName", label: "Unit" },
    {
      key: "overtimeMonth",
      label: "Overtime month",
      align: "center",
      render: (value) => <span dir="ltr">{monthCell(value as string | null)}</span>,
    },
    { key: "submitedByUserName", label: "Recorded by" },
    { key: "detailsCount", label: "People", align: "center", isFormattedNumber: true },
    { key: "totalHours", label: "Total hours", align: "center", isFormattedNumber: true },
    { key: "statusName", label: "Status", align: "center", render: (value) => <StatusBadge status={String(value)} /> },
    {
      key: "createdAt",
      label: "Recorded on",
      align: "center",
      render: (value) => <span dir="ltr">{formatJalali(String(value))}</span>,
    },
  ];

  return (
    <div className="flex flex-col gap-8">
      <PageHeader title={title} subtitle={subtitle}>
        {serverExport && (
          <MainButton
            variant="outline"
            onClick={handleServerExport}
            disabled={exporting}
            aria-busy={exporting}
            text={
              <>
                {exporting ? <LoadingSpinner /> : <Icon name="download" className="h-4 w-4" />}
                {exporting ? "Preparing Excel..." : "Combined Excel of finance approvals"}
              </>
            }
          />
        )}
      </PageHeader>

      <div className="flex flex-wrap items-center gap-4 rounded-2xl border border-gray-200 bg-white p-4 shadow-sm">
        <label className="flex items-center gap-2 text-sm font-bold text-gray-700">
          Status:
          <select
            value={statusView}
            onChange={(event) => setStatusView(event.target.value as StatusView)}
            className="rounded-xl border border-gray-200 bg-white px-4 py-2 text-sm font-normal focus:border-primary focus:outline-none"
          >
            {STATUS_VIEWS[stage].map((view) => (
              <option key={view.value} value={view.value}>
                {view.label}
              </option>
            ))}
          </select>
        </label>
        <ExcelExportButton rows={visible} kind="request" filename={`overtime-${stage}-${statusView}`} />
        <span className="rounded-full bg-gray-100 px-4 py-1.5 text-xs font-bold text-gray-600">
          {visible.length.toLocaleString("en-GB")} requests
        </span>
        <span className="rounded-full bg-primary/10 px-4 py-1.5 text-xs font-bold text-primary">
          {totalHours.toLocaleString("en-GB")} hours
        </span>
      </div>

      {loading ? (
        <div className="flex items-center justify-center rounded-2xl border border-gray-200 bg-white py-24 text-sm text-gray-500">
          Loading...
        </div>
      ) : (
        <DataTable
          columns={columns}
          data={visible}
          getRowId={(row) => row.id}
          searchKeys={["thirdDepartmentName", "submitedByUserName"]}
          searchPlaceholder="Search by unit or who recorded it..."
          filters={[
            {
              key: "thirdDepartmentId",
              label: "Unit",
              options: units.map((unit) => ({ value: unit.id, label: unit.thirdDepartmentName })),
            },
          ]}
          selectable={statusView === pendingKey}
          bulkBar={(selected, clear) => (
            <>
              <MainButton
                size="sm"
                text="Approve selected"
                onClick={() => setConfirm({ type: "approve", ids: selected.map((row) => row.id) })}
              />
              <MainButton
                size="sm"
                variant="danger"
                text="Reject selected"
                onClick={() => setConfirm({ type: "reject", ids: selected.map((row) => row.id) })}
              />
              <button
                type="button"
                onClick={clear}
                className="text-xs font-bold text-gray-500 hover:text-gray-700"
              >
                Clear selection
              </button>
            </>
          )}
          emptyText="No requests match this filter"
          pageSize={20}
          rowActions={(row) => {
            const key = classifyOvertimeStatus(row.statusName);
            return (
              <>
                <button
                  type="button"
                  title="Details"
                  onClick={() => setDetailFor(row)}
                  className="rounded-lg p-2 text-gray-400 transition-colors hover:bg-primary/10 hover:text-primary"
                >
                  <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M15 12a3 3 0 11-6 0 3 3 0 016 0zM2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z"
                    />
                  </svg>
                </button>
                {stage === "hr" && key === "pendingHr" &&
                  <MainButton size="sm" variant="outline" text="Edit hours" onClick={() => setEditingRequest(row)} />}
                {key === pendingKey && (
                  <>
                    <button
                      type="button"
                      title="Approve"
                      onClick={() => setConfirm({ type: "approve", ids: [row.id] })}
                      className="rounded-lg p-2 text-gray-400 transition-colors hover:bg-emerald-50 hover:text-emerald-600"
                    >
                      <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                      </svg>
                    </button>
                    <button
                      type="button"
                      title="Reject"
                      onClick={() => setConfirm({ type: "reject", ids: [row.id] })}
                      className="rounded-lg p-2 text-gray-400 transition-colors hover:bg-red-50 hover:text-red-600"
                    >
                      <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M15 12H9m12 0a9 9 0 11-18 0 9 9 0 0118 0z" />
                      </svg>
                    </button>
                  </>
                )}
                <DownloadActions requestId={row.id} variant="icons" />
              </>
            );
          }}
        />
      )}

      <OvertimeRequestEditor request={editingRequest} onClose={() => setEditingRequest(null)}
        onSaved={updated => setRows(current => current.map(row => row.id === updated.id ? updated : row))} />

      <RequestDetailsModal
        request={detailFor}
        onClose={() => setDetailFor(null)}
        footer={
          detailFor ? (
            <DownloadActions key={detailFor.id} requestId={detailFor.id} />
          ) : undefined
        }
      />

      <ConfirmDialog
        open={confirm !== null}
        onClose={() => {
          setConfirm(null);
          setReason("");
        }}
        onConfirm={handleConfirm}
        loading={busy}
        title={confirm?.type === "reject" ? "Reject request" : "Approve request"}
        confirmText={confirm?.type === "reject" ? "Reject" : "Approve"}
        danger={confirm?.type === "reject"}
        message={`${confirm?.type === "reject" ? "Reject" : "Approve"} ${(
          confirm?.ids.length ?? 0
        ).toLocaleString("en-GB")} request(s)?`}
      >
        {confirm?.type === "reject" && (
          <div className="mt-4">
            <TextField
              label="Rejection reason (required)"
              name="rejectReason"
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              placeholder="Enter the reason for rejection..."
            />
          </div>
        )}
      </ConfirmDialog>
    </div>
  );
}
