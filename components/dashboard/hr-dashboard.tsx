"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useToast } from "@/components/ui/toast";
import StatCard from "@/components/ui/stat-card";
import StatusBadge from "@/components/ui/status-badge";
import PageHeader from "@/components/page-header";
import LinkButton from "@/components/linkButton";
import Icon from "@/components/ui/icon";
import Modal from "@/components/ui/modal";
import DataTable, { type Column } from "@/components/data-table";
import ExcelExportButton from "@/components/ui/excel-export-button";
import MainButton from "@/components/button";
import DownloadActions from "@/components/overtime/download-actions";
import RequestDetailsModal from "@/components/overtime/request-details-modal";
import { api } from "@/libs/api/services";
import { unwrapPage, type Employee, type OvertimeRequest } from "@/libs/api/types";
import { classifyOvertimeStatus, isDateInCurrentJalaliMonth } from "@/libs/utils/overtime";
import { currentJalali, formatJalali, jalaliMonthLabel } from "@/libs/utils/jalali";

type CardView = "employees" | "pending" | "approved" | "hires";

export default function HrDashboard() {
  const toast = useToast();
  const [loading, setLoading] = useState(true);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [requests, setRequests] = useState<OvertimeRequest[]>([]);
  const [selectedCard, setSelectedCard] = useState<CardView | null>(null);
  const [detailFor, setDetailFor] = useState<OvertimeRequest | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      setLoading(true);
      try {
        const [employeesResult, overtimeResult] = await Promise.all([
          api.employees.getAll(),
          api.overtime.getAllPages(),
        ]);
        if (cancelled) return;
        setEmployees(unwrapPage(employeesResult));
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
  const activeCount = employees.filter((employee) => employee.isActive).length;
  const pendingRequests = requests.filter(
    (request) => classifyOvertimeStatus(request.statusName) === "pendingHr"
  );
  const approvedThisMonth = requests.filter(
    (request) =>
      classifyOvertimeStatus(request.statusName) === "financeApproved" &&
      isDateInCurrentJalaliMonth(request.createdAt)
  );
  const approvedHoursThisMonth = approvedThisMonth.reduce(
    (sum, request) => sum + (request.totalHours ?? 0),
    0
  );
  const hiresThisMonth = employees.filter(
    (employee) => employee.hireDate && isDateInCurrentJalaliMonth(employee.hireDate)
  );
  const recentApproved = requests
    .filter((request) => classifyOvertimeStatus(request.statusName) === "financeApproved")
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    .slice(0, 6);

  const employeeView = selectedCard === "employees" || selectedCard === "hires";
  const cardEmployees = selectedCard === "hires" ? hiresThisMonth : employees;
  const cardRequests = selectedCard === "pending" ? pendingRequests : approvedThisMonth;
  const cardTitles: Record<CardView, string> = {
    employees: "All employees",
    pending: "Awaiting HR approval",
    approved: `Approved requests — ${monthLabel}`,
    hires: `Hires in ${monthLabel}`,
  };
  const employeeColumns: Column<Employee>[] = [
    { key: "firstName", label: "Name", render: (_value, employee) => `${employee.firstName} ${employee.lastName}` },
    { key: "personalCode", label: "Employee number" },
    { key: "assignedDepartmentName", label: "Unit" },
    { key: "workLocation", label: "Place of work", render: value => String(value || "—") },
    { key: "hireDate", label: "Hire date", render: value => <span dir="ltr">{formatJalali(String(value))}</span> },
    { key: "isActive", label: "Status", render: value => value ? "Active" : "Inactive" },
  ];
  const requestColumns: Column<OvertimeRequest>[] = [
    { key: "thirdDepartmentName", label: "Unit" },
    { key: "overtimeMonth", label: "Overtime month", render: value => <span dir="ltr">{value ? formatJalali(String(value)).substring(0, 7) : "—"}</span> },
    { key: "submitedByUserName", label: "Submitted by" },
    { key: "detailsCount", label: "People", isFormattedNumber: true },
    { key: "totalHours", label: "Total hours", isFormattedNumber: true },
    { key: "statusName", label: "Status", render: value => <StatusBadge status={String(value)} /> },
  ];

  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        title="HR dashboard"
        subtitle={`Current month: ${monthLabel} — personnel summary and the overtime approval flow`}
      >
        <LinkButton href="/hr/employees" variant="outline" text="Manage employees" />
        <LinkButton href="/hr/overtime/imports" text="Review requests" />
      </PageHeader>

      {loading ? (
        <div className="flex items-center justify-center rounded-2xl border border-gray-200 bg-white py-24 text-sm text-gray-500">
          Loading...
        </div>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              title="All employees"
              value={employees.length.toLocaleString("en-GB")}
              hint={`${activeCount.toLocaleString("en-GB")} active`}
              icon={<Icon name="briefcase" className="h-6 w-6" />}
              tone="primary"
              onClick={() => setSelectedCard("employees")}
            />
            <StatCard
              title="Awaiting HR approval"
              value={pendingRequests.length.toLocaleString("en-GB")}
              icon={<Icon name="approve" className="h-6 w-6" />}
              tone="amber"
              onClick={() => setSelectedCard("pending")}
            />
            <StatCard
              title={`Approved hours — ${monthLabel}`}
              value={approvedHoursThisMonth.toLocaleString("en-GB")}
              hint="Total hours with final finance approval this month"
              icon={<Icon name="clock" className="h-6 w-6" />}
              tone="emerald"
              onClick={() => setSelectedCard("approved")}
              actionLabel="View requests"
            />
            <StatCard
              title={`Hires in ${monthLabel}`}
              value={hiresThisMonth.length.toLocaleString("en-GB")}
              icon={<Icon name="user" className="h-6 w-6" />}
              tone="sky"
              onClick={() => setSelectedCard("hires")}
            />
          </div>

          <div className="rounded-2xl border border-gray-200 bg-white shadow-sm">
            <div className="flex items-center justify-between border-b border-gray-100 px-6 py-4">
              <h2 className="font-bold text-gray-800">Latest final approvals (passed to HR)</h2>
              <LinkButton href="/hr/overtime/archive" variant="outline" size="sm" text="Archive" />
            </div>
            {recentApproved.length === 0 ? (
              <p className="px-6 py-10 text-center text-sm text-gray-400">
                There are no approved requests yet.
              </p>
            ) : (
              <ul className="divide-y divide-gray-50">
                {recentApproved.map((request) => (
                  <li
                    key={request.id}
                    className="flex flex-wrap items-center justify-between gap-3 px-6 py-4"
                  >
                    <div>
                      <p className="text-sm font-bold text-gray-800">{request.thirdDepartmentName}</p>
                      <p className="mt-0.5 text-xs text-gray-400">
                        <span dir="ltr">{formatJalali(request.createdAt)}</span> — Submitted by:{" "}
                        {request.submitedByUserName}
                      </p>
                    </div>
                    <div className="flex items-center gap-4">
                      <span className="text-sm font-bold text-gray-700">
                        {request.totalHours.toLocaleString("en-GB")} hours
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
      <Modal open={selectedCard !== null && detailFor === null} onClose={() => setSelectedCard(null)} size="lg"
        title={selectedCard ? cardTitles[selectedCard] : ""}
        footer={<>
          {employeeView
            ? <ExcelExportButton rows={cardEmployees} kind="employee" filename={`hr-${selectedCard ?? "card"}`} />
            : <ExcelExportButton rows={cardRequests} kind="request" filename={`hr-${selectedCard ?? "card"}`} />}
          <LinkButton href={employeeView ? "/hr/employees" : selectedCard === "pending" ? "/hr/overtime/imports" : "/hr/overtime/archive"}
            variant="outline" text={employeeView ? "Manage employees" : selectedCard === "pending" ? "Review requests" : "View archive"} />
        </>}>
        {employeeView ? (
          <>
            <p className="mb-4 text-sm text-gray-500">{cardEmployees.length.toLocaleString("en-GB")} people</p>
            <DataTable key={selectedCard} columns={employeeColumns} data={cardEmployees} getRowId={row => row.id}
              searchKeys={["firstName", "lastName", "personalCode", "assignedDepartmentName", "workLocation"]}
              searchPlaceholder="Search this employee list..." emptyText="No employees match these details."
              rowActions={employee => <Link href={`/hr/employees/${employee.id}/edit`}
                className="whitespace-nowrap rounded-lg px-3 py-2 text-xs font-bold text-primary hover:bg-primary/10">Edit record</Link>} />
          </>
        ) : (
          <>
            <p className="mb-4 text-sm text-gray-500">
              {cardRequests.length.toLocaleString("en-GB")} requests — {cardRequests.reduce((sum, request) => sum + (request.totalHours ?? 0), 0).toLocaleString("en-GB")} hours
            </p>
            <DataTable key={selectedCard} columns={requestColumns} data={cardRequests} getRowId={row => row.id}
              searchKeys={["thirdDepartmentName", "submitedByUserName"]} searchPlaceholder="Search this request list..."
              emptyText="No requests match these details."
              rowActions={request => <>
                <MainButton size="sm" variant="outline" text="Details" onClick={() => setDetailFor(request)} />
                <DownloadActions requestId={request.id} variant="icons" />
              </>} />
          </>
        )}
      </Modal>
      <RequestDetailsModal request={detailFor} onClose={() => setDetailFor(null)}
        footer={detailFor ? <DownloadActions key={detailFor.id} requestId={detailFor.id} /> : undefined} />
    </div>
  );
}
