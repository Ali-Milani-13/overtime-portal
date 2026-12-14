"use client";

import { useEffect, useState } from "react";
import { useToast } from "@/components/ui/toast";
import StatCard from "@/components/ui/stat-card";
import StatusBadge from "@/components/ui/status-badge";
import PageHeader from "@/components/page-header";
import LinkButton from "@/components/linkButton";
import MainButton from "@/components/button";
import Icon from "@/components/ui/icon";
import LoadingSpinner from "@/components/ui/loading-spinner";
import RequestDrilldown from "@/components/overtime/request-drilldown";
import { api } from "@/libs/api/services";
import { unwrapPage, type OvertimeRequest } from "@/libs/api/types";
import { classifyOvertimeStatus, isDateInCurrentJalaliMonth } from "@/libs/utils/overtime";
import { currentJalali, jalaliMonthLabel } from "@/libs/utils/jalali";

export default function FinanceDashboard() {
  const toast = useToast();
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [requests, setRequests] = useState<OvertimeRequest[]>([]);
  const [selectedCard, setSelectedCard] = useState<"pending" | "hours" | "people" | "approved" | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      setLoading(true);
      try {
        const overtimeResult = await api.overtime.getAllPages();
        if (cancelled) return;
        setRequests(unwrapPage(overtimeResult));
      } catch (cause) {
        if (!cancelled) {
          toast.error(cause instanceof Error ? cause.message : "Could not load the dashboard.");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    load();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const month = currentJalali();
  const monthLabel = jalaliMonthLabel(month.jy, month.jm);

  const pendingRows = requests.filter(
    (request) => classifyOvertimeStatus(request.statusName) === "pendingFinance"
  );
  const pendingHours = pendingRows.reduce((sum, request) => sum + (request.totalHours ?? 0), 0);
  const pendingPeople = pendingRows.reduce((sum, request) => sum + (request.detailsCount ?? 0), 0);
  const approvedThisMonth = requests.filter(
    (request) =>
      classifyOvertimeStatus(request.statusName) === "financeApproved" &&
      isDateInCurrentJalaliMonth(request.createdAt)
  );
  const approvedHoursThisMonth = approvedThisMonth.reduce(
    (sum, request) => sum + (request.totalHours ?? 0),
    0
  );

  const handleExport = async () => {
    if (exporting) return;
    setExporting(true);
    try {
      await api.overtime.exportFinance();
      toast.success("The Excel file was downloaded.");
    } catch (cause) {
      toast.error(cause instanceof Error ? cause.message : "Could not export the Excel file.");
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        title="Finance dashboard"
        subtitle={`This month: ${monthLabel} — requests awaiting final approval`}
      >
        <MainButton
          variant="outline"
          text={
            <>
              {exporting ? <LoadingSpinner /> : <Icon name="download" className="h-4 w-4" />}
              {exporting ? "Preparing the Excel file..." : "Excel of finance-approved overtime"}
            </>
          }
          onClick={handleExport}
          disabled={exporting}
          aria-busy={exporting}
        />
        <LinkButton href="/finance/overtime" text="Final approval" />
        <LinkButton href="/finance/archive" variant="outline" text="Archive" />
      </PageHeader>

      {loading ? (
        <div className="flex items-center justify-center rounded-2xl border border-gray-200 bg-white py-24 text-sm text-gray-500">
          Loading...
        </div>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              title="Awaiting finance approval"
              value={pendingRows.length.toLocaleString("en-GB")}
              icon={<Icon name="approve" className="h-6 w-6" />}
              tone="amber"
              onClick={() => setSelectedCard("pending")}
            />
            <StatCard
              title="Hours awaiting approval"
              value={pendingHours.toLocaleString("en-GB")}
              icon={<Icon name="clock" className="h-6 w-6" />}
              tone="sky"
              onClick={() => setSelectedCard("hours")}
              actionLabel="View requests"
            />
            <StatCard
              title="Employee lines awaiting approval"
              value={pendingPeople.toLocaleString("en-GB")}
              icon={<Icon name="users" className="h-6 w-6" />}
              tone="primary"
              onClick={() => setSelectedCard("people")}
              actionLabel="View requests"
            />
            <StatCard
              title={`Final approval — ${monthLabel}`}
              value={approvedThisMonth.length.toLocaleString("en-GB")}
              hint={`${approvedHoursThisMonth.toLocaleString("en-GB")} hours`}
              icon={<Icon name="approve" className="h-6 w-6" />}
              tone="emerald"
              onClick={() => setSelectedCard("approved")}
            />
          </div>

          <div className="rounded-2xl border border-gray-200 bg-white shadow-sm">
            <div className="flex items-center justify-between border-b border-gray-100 px-6 py-4">
              <h2 className="font-bold text-gray-800">Queue awaiting final finance approval</h2>
              <LinkButton href="/finance/overtime" variant="outline" size="sm" text="Review all" />
            </div>
            {pendingRows.length === 0 ? (
              <p className="px-6 py-10 text-center text-sm text-gray-400">
                Nothing is waiting for finance approval.
              </p>
            ) : (
              <ul className="divide-y divide-gray-50">
                {pendingRows.slice(0, 6).map((request) => (
                  <li
                    key={request.id}
                    className="flex flex-wrap items-center justify-between gap-3 px-6 py-4"
                  >
                    <div>
                      <p className="text-sm font-bold text-gray-800">{request.thirdDepartmentName}</p>
                      <p className="mt-0.5 text-xs text-gray-400">
                        Submitted by: {request.submitedByUserName}
                      </p>
                    </div>
                    <div className="flex items-center gap-4">
                      <span className="text-sm text-gray-600">
                        {request.totalHours.toLocaleString("en-GB")} hours
                      </span>
                      <span className="text-sm font-bold text-gray-700">
                        {(request.totalHours ?? 0).toLocaleString("en-GB")} hours
                      </span>
                      <StatusBadge status={request.statusName} />
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </>
      )}
      <RequestDrilldown open={selectedCard !== null} onClose={() => setSelectedCard(null)}
        title={selectedCard === "approved" ? `Final approval — ${monthLabel}` : selectedCard === "hours"
          ? "Hours awaiting finance approval" : selectedCard === "people" ? "Employee lines awaiting finance approval" : "Awaiting finance approval"}
        requests={selectedCard === "approved" ? approvedThisMonth : pendingRows}
        footer={<LinkButton href={selectedCard === "approved" ? "/finance/archive" : "/finance/overtime"}
          variant="outline" text={selectedCard === "approved" ? "View archive" : "Review requests"} />} />
    </div>
  );
}
