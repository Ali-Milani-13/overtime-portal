"use client";

import { useEffect, useState, type ReactNode } from "react";
import DataTable, { type Column } from "@/components/data-table";
import ExcelExportButton from "@/components/ui/excel-export-button";
import MainButton from "@/components/button";
import Modal from "@/components/ui/modal";
import StatusBadge from "@/components/ui/status-badge";
import DownloadActions from "./download-actions";
import RequestDetailsModal from "./request-details-modal";
import type { OvertimeRequest } from "@/libs/api/types";
import { formatJalali } from "@/libs/utils/jalali";

interface RequestDrilldownProps {
  open: boolean;
  onClose: () => void;
  title: string;
  requests: OvertimeRequest[];
  footer?: ReactNode;
}

export default function RequestDrilldown({ open, onClose, title, requests, footer }: RequestDrilldownProps) {
  const [detailFor, setDetailFor] = useState<OvertimeRequest | null>(null);
  useEffect(() => { if (!open) setDetailFor(null); }, [open]);
  const columns: Column<OvertimeRequest>[] = [
    { key: "thirdDepartmentName", label: "Unit" },
    { key: "overtimeMonth", label: "Overtime month", render: value => <span dir="ltr">{value ? formatJalali(String(value)).substring(0, 7) : "—"}</span> },
    { key: "submitedByUserName", label: "Submitted by" },
    { key: "detailsCount", label: "People", isFormattedNumber: true },
    { key: "totalHours", label: "Total hours", isFormattedNumber: true },
    { key: "statusName", label: "Status", render: value => <StatusBadge status={String(value)} /> },
    { key: "createdAt", label: "Date submitted", render: value => <span dir="ltr">{formatJalali(String(value))}</span> },
  ];
  const hours = requests.reduce((sum, request) => sum + (request.totalHours ?? 0), 0);
  return (
    <>
      <Modal open={open && detailFor === null} onClose={onClose} title={title} size="lg"
        footer={<><ExcelExportButton rows={requests} kind="request" filename={`overtime-${title}`} />{footer}</>}>
        <p className="mb-4 text-sm text-gray-500">
          {requests.length.toLocaleString("en-GB")} requests — {hours.toLocaleString("en-GB")} hours
        </p>
        <DataTable key={title} columns={columns} data={requests} getRowId={row => row.id}
          searchKeys={["thirdDepartmentName", "submitedByUserName", "statusName"]}
          searchPlaceholder="Search this request list..." emptyText="No requests match these details."
          rowActions={request => <>
            <MainButton size="sm" variant="outline" text="Details" onClick={() => setDetailFor(request)} />
            <DownloadActions requestId={request.id} variant="icons" />
          </>} />
      </Modal>
      <RequestDetailsModal request={open ? detailFor : null} onClose={() => setDetailFor(null)}
        footer={detailFor ? <DownloadActions key={detailFor.id} requestId={detailFor.id} /> : undefined} />
    </>
  );
}
