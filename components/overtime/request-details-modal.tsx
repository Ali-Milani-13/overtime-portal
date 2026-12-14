"use client";

import { useEffect, useState, type ReactNode } from "react";
import Modal from "@/components/ui/modal";
import StatusBadge from "@/components/ui/status-badge";
import { useToast } from "@/components/ui/toast";
import { api } from "@/libs/api/services";
import type { OvertimeRequest, OvertimeRequestDetail } from "@/libs/api/types";
import { formatJalali } from "@/libs/utils/jalali";

interface RequestDetailsModalProps {
  request: OvertimeRequest | null;
  onClose: () => void;
  footer?: ReactNode;
}

export default function RequestDetailsModal({
  request,
  onClose,
  footer,
}: RequestDetailsModalProps) {
  const toast = useToast();
  const [details, setDetails] = useState<OvertimeRequestDetail[] | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!request) {
      setDetails(null);
      return;
    }
    let cancelled = false;
    setDetails(null);
    setLoading(true);
    api.overtime
      .getById(request.id)
      .then((full) => {
        if (cancelled) return;
        setDetails(full?.details ?? []);
      })
      .catch((cause: Error) => {
        if (!cancelled) toast.error(cause.message || "Could not load the details.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [request]);

  return (
    <Modal
      open={request !== null}
      onClose={onClose}
      size="lg"
      title={request ? `Overtime details — ${request.thirdDepartmentName}` : ""}
      footer={footer ?? undefined}
    >
      {request && (
        <div className="flex flex-col gap-5">
          <div className="grid gap-3 rounded-2xl bg-gray-50 p-4 text-sm sm:grid-cols-2">
            <p>
              <span className="text-gray-500">Overtime month: </span>
              <span className="font-bold" dir="ltr">
                {request.overtimeMonth
                  ? formatJalali(request.overtimeMonth).substring(0, 7)
                  : "-"}
              </span>
            </p>
            <p>
              <span className="text-gray-500">Submitted by: </span>
              <span className="font-bold">{request.submitedByUserName}</span>
            </p>
            <p>
              <span className="text-gray-500">People: </span>
              <span className="font-bold">
                {(request.detailsCount ?? 0).toLocaleString("en-GB")}
              </span>
            </p>
            <p>
              <span className="text-gray-500">Total hours: </span>
              <span className="font-bold">
                {(request.totalHours ?? 0).toLocaleString("en-GB")}
              </span>
            </p>
            <p className="flex items-center gap-2">
              <span className="text-gray-500">Status: </span>
              <StatusBadge status={request.statusName} />
            </p>
          </div>

          {loading ? (
            <p className="py-8 text-center text-sm text-gray-400">Loading details...</p>
          ) : (details ?? []).length === 0 ? (
            <p className="py-8 text-center text-sm text-gray-400">
              Employee lines are not available for this request.
            </p>
          ) : (
            <div className="overflow-x-auto rounded-2xl border border-gray-100">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-gray-100 bg-gray-50/60 text-xs text-gray-500">
                    <th className="px-4 py-3 text-left font-bold">Employee</th>
                    <th className="px-4 py-3 text-center font-bold">Employee number</th>
                    <th className="px-4 py-3 text-center font-bold">Overtime hours</th>
                    <th className="px-4 py-3 text-center font-bold">Recorded level and cap</th>

                  </tr>
                </thead>
                <tbody>
                  {(details ?? []).map((detail) => (
                    <tr key={detail.id} className="border-b border-gray-50 last:border-0">
                      <td className="px-4 py-3 text-gray-700">{detail.employeeName ?? "-"}</td>
                      <td className="px-4 py-3 text-center">
                        <span dir="ltr">{detail.personalCode ?? "-"}</span>
                      </td>
                      <td className="px-4 py-3 text-center font-bold text-gray-800">
                        {detail.overtimeHours?.toLocaleString("en-GB") ?? "-"}
                      </td>
                      <td className="px-4 py-3 text-center">
                        {detail.overtimeLevelNameAtTime ?? "Legacy record / no level"}
                        {detail.monthlyOvertimeQuotaAtTime != null && <span className="block text-xs text-gray-500">
                          Cap: {detail.monthlyOvertimeQuotaAtTime === 0 && detail.overtimeLevelIdAtTime == null
                            ? "No cap" : `${detail.monthlyOvertimeQuotaAtTime.toLocaleString("en-GB")} hours`}
                        </span>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </Modal>
  );
}
