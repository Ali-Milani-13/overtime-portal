"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useToast } from "@/components/ui/toast";
import StatCard from "@/components/ui/stat-card";
import PageHeader from "@/components/page-header";
import LinkButton from "@/components/linkButton";
import Icon, { type IconName } from "@/components/ui/icon";
import DistributionBar from "@/components/ui/distribution-bar";
import DataTable, { type Column } from "@/components/data-table";
import ExcelExportButton from "@/components/ui/excel-export-button";
import Modal from "@/components/ui/modal";
import MainButton from "@/components/button";
import DownloadActions from "@/components/overtime/download-actions";
import RequestDetailsModal from "@/components/overtime/request-details-modal";
import StatusBadge from "@/components/ui/status-badge";
import { formatJalali } from "@/libs/utils/jalali";
import { BACKEND_ROLES } from "@/libs/api/backend";
import { api } from "@/libs/api/services";
import {
  unwrapPage,
  type Employee,
  type OvertimeRequest,
  type ThirdDepartment,
  type User,
} from "@/libs/api/types";
import { summarizeOvertime } from "@/libs/utils/overtime";

const QUICK_LINKS: { href: string; label: string; icon: IconName }[] = [
  { href: "/admin/managers/quick-add", label: "Add a user", icon: "plus" },
  { href: "/admin/base-info", label: "Reference data", icon: "database" },
  { href: "/admin/managers", label: "Users and roles", icon: "users" },
  { href: "/hr/employees", label: "Employee records", icon: "briefcase" },
  { href: "/admin/archive", label: "Overtime archive", icon: "archive" },
  { href: "/admin/login-logs", label: "Sign-in log", icon: "clock" },
];

const ROLE_TONES = ["bg-primary", "bg-emerald-500", "bg-amber-500", "bg-sky-500", "bg-red-500", "bg-violet-500"];

export default function SuperAdminDashboard() {
  const toast = useToast();
  const [loading, setLoading] = useState(true);
  const [users, setUsers] = useState<User[]>([]);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [units, setUnits] = useState<ThirdDepartment[]>([]);
  const [requests, setRequests] = useState<OvertimeRequest[]>([]);
  const [selectedRole, setSelectedRole] = useState<string | null>(null);
  const [summaryCard, setSummaryCard] = useState<"users" | "employees" | "units" | null>(null);
  const [showRequests, setShowRequests] = useState(false);
  const [detailFor, setDetailFor] = useState<OvertimeRequest | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      setLoading(true);
      try {
        const [usersResult, employeesResult, unitsResult, overtimeResult] = await Promise.all([
          api.users.getAllPages(),
          api.employees.getAll(),
          api.thirdDepartments.getAll({ pageSize: 500 }),
          api.overtime.getAllPages(),
        ]);
        if (cancelled) return;
        setUsers(unwrapPage(usersResult));
        setEmployees(unwrapPage(employeesResult));
        setUnits(unwrapPage(unitsResult));
        setRequests(unwrapPage(overtimeResult));
      } catch (cause) {
        if (!cancelled) {
          toast.error(cause instanceof Error ? cause.message : "The dashboard could not be loaded");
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

  const counts = summarizeOvertime(requests);
  const pendingTotal = counts.pendingHr + counts.pendingFinance;
  const rejectedTotal = counts.hrRejected + counts.financeRejected;

  const roleMap = new Map<string, number>();
  users.forEach((user) => roleMap.set(user.roleName, (roleMap.get(user.roleName) ?? 0) + 1));
  const roleRows = [...roleMap.entries()]
    .sort((a, b) => b[1] - a[1])
    .map(([role, count]) => ({ role, count, label: BACKEND_ROLES.find(item => item.value === role)?.label || role || "No role" }));
  const roleUsers = users.filter(user => user.roleName === selectedRole);
  const roleLabel = roleRows.find(row => row.role === selectedRole)?.label ?? "";
  const userColumns: Column<User>[] = [
    { key: "employeeName", label: "Full name", render: value => String(value || "No employee record") },
    { key: "userName", label: "Username" },
    { key: "phoneNumber", label: "Phone", render: value => <span dir="ltr">{String(value || "—")}</span> },
    { key: "thirdDepartmentName", label: "Organisation", render: (_value, user) => user.thirdDepartmentName || user.subDepartmentName || user.departmentName || "—" },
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
      <PageHeader title="System administrator" subtitle="Overview of Meridian, users and the overtime workflow">
        <LinkButton href="/admin/managers" text="Users and roles" />
      </PageHeader>

      {loading ? (
        <div className="flex items-center justify-center rounded-2xl border border-gray-200 bg-white py-24 text-sm text-gray-500">
          Loading...
        </div>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              title="Users"
              value={users.length.toLocaleString("en-GB")}
              icon={<Icon name="users" className="h-6 w-6" />}
              tone="primary"
              onClick={() => setSummaryCard("users")}
            />
            <StatCard
              title="Employee records"
              value={employees.length.toLocaleString("en-GB")}
              icon={<Icon name="briefcase" className="h-6 w-6" />}
              tone="sky"
              onClick={() => setSummaryCard("employees")}
            />
            <StatCard
              title="Units"
              value={units.length.toLocaleString("en-GB")}
              icon={<Icon name="database" className="h-6 w-6" />}
              tone="emerald"
              onClick={() => setSummaryCard("units")}
            />
            <StatCard
              title="Overtime requests"
              value={requests.length.toLocaleString("en-GB")}
              hint={`${pendingTotal.toLocaleString("en-GB")} awaiting review`}
              icon={<Icon name="clock" className="h-6 w-6" />}
              tone="amber"
              onClick={() => setShowRequests(true)}
            />
          </div>

          <div className="grid gap-8 lg:grid-cols-3">
            <div className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm">
              <h2 className="text-sm font-black text-gray-800">Users by role</h2>
              <p className="mb-5 mt-2 text-xs text-gray-500">Select a bar to see the users in that role.</p>
              {roleRows.length === 0 ? (
                <p className="py-6 text-center text-sm text-gray-400">No users have been created.</p>
              ) : (
                <div className="flex flex-col gap-4">
                  {roleRows.map((row, index) => (
                    <DistributionBar
                      key={row.role}
                      label={row.label}
                      count={row.count}
                      total={users.length}
                      tone={ROLE_TONES[index % ROLE_TONES.length]}
                      onClick={() => setSelectedRole(row.role)}
                    />
                  ))}
                </div>
              )}
            </div>

            <div className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm">
              <h2 className="mb-5 text-sm font-black text-gray-800">Overtime workflow</h2>
              <ul className="flex flex-col gap-3 text-sm">
                <li className="flex items-center justify-between">
                  <span className="text-gray-600">Pending HR approval</span>
                  <span className="font-bold text-amber-600">{counts.pendingHr.toLocaleString("en-GB")}</span>
                </li>
                <li className="flex items-center justify-between">
                  <span className="text-gray-600">Pending finance approval</span>
                  <span className="font-bold text-amber-600">{counts.pendingFinance.toLocaleString("en-GB")}</span>
                </li>
                <li className="flex items-center justify-between">
                  <span className="text-gray-600">Approved by finance</span>
                  <span className="font-bold text-emerald-600">{counts.financeApproved.toLocaleString("en-GB")}</span>
                </li>
                <li className="flex items-center justify-between">
                  <span className="text-gray-600">Rejected</span>
                  <span className="font-bold text-red-600">{rejectedTotal.toLocaleString("en-GB")}</span>
                </li>
              </ul>
              <div className="mt-5 border-t border-gray-100 pt-5">
                <LinkButton href="/admin/archive" variant="outline" size="sm" text="Open archive" />
              </div>
            </div>

            <div className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm">
              <h2 className="mb-5 text-sm font-black text-gray-800">Shortcuts</h2>
              <div className="grid grid-cols-2 gap-3">
                {QUICK_LINKS.map((link) => (
                  <Link
                    key={link.href}
                    href={link.href}
                    className="ui-quick-link flex flex-col items-center gap-2 rounded-2xl border border-gray-100 p-4 text-center transition-colors hover:border-primary/40 hover:bg-primary/5"
                  >
                    <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
                      <Icon name={link.icon} />
                    </span>
                    <span className="text-xs font-bold text-gray-700">{link.label}</span>
                  </Link>
                ))}
              </div>
            </div>
          </div>
        </>
      )}
      <Modal open={summaryCard !== null} onClose={() => setSummaryCard(null)} size="lg"
        title={summaryCard === "users" ? "System users" : summaryCard === "employees" ? "Employee records" : "Units"}
        footer={<>
          {summaryCard === "users" && <ExcelExportButton rows={users} kind="user" filename="system-users" />}
          {summaryCard === "employees" && <ExcelExportButton rows={employees} kind="employee" filename="registered-employees" />}
          {summaryCard === "units" && <ExcelExportButton rows={units} kind="unit" filename="organization-units" />}
          <LinkButton href={summaryCard === "users" ? "/admin/managers" : summaryCard === "employees" ? "/hr/employees" : "/admin/organization"}
            text="Open this section" variant="outline" />
        </>}>
        {summaryCard === "users" && <DataTable columns={userColumns} data={users} getRowId={row => row.id}
          searchKeys={["userName", "employeeName", "phoneNumber", "thirdDepartmentName"]} pageSize={15} />}
        {summaryCard === "employees" && <DataTable columns={[
          { key: "firstName", label: "First name" }, { key: "lastName", label: "Last name" },
          { key: "personalCode", label: "Employee number" }, { key: "assignedDepartmentName", label: "Place of work" },
        ] as Column<Employee>[]} data={employees} getRowId={row => row.id}
          searchKeys={["firstName", "lastName", "personalCode", "assignedDepartmentName"]} pageSize={15} />}
        {summaryCard === "units" && <DataTable columns={[
          { key: "thirdDepartmentName", label: "Unit" }, { key: "subDepartmentName", label: "Sub-department" },
        ] as Column<ThirdDepartment>[]} data={units} getRowId={row => row.id}
          searchKeys={["thirdDepartmentName", "subDepartmentName"]} pageSize={15} />}
      </Modal>
      <Modal open={selectedRole !== null} onClose={() => setSelectedRole(null)} size="lg"
        title={`${roleLabel} — ${roleUsers.length.toLocaleString("en-GB")} users`}
        footer={<ExcelExportButton rows={roleUsers} kind="user" filename={`users-${selectedRole ?? "role"}`} />}>
        <DataTable key={selectedRole} columns={userColumns} data={roleUsers} getRowId={row => row.id}
          searchKeys={["employeeName", "userName", "phoneNumber", "thirdDepartmentName", "subDepartmentName", "departmentName"]}
          searchPlaceholder="Search users in this role..." emptyText="No user matches this search."
          rowActions={user => user.employeeId ? <Link href={`/hr/employees/${user.employeeId}/edit`}
            className="whitespace-nowrap rounded-lg px-3 py-2 text-xs font-bold text-primary hover:bg-primary/10">Edit record</Link> : null}
        />
      </Modal>
      <Modal open={showRequests && detailFor === null} onClose={() => setShowRequests(false)} size="lg"
        title={`Overtime requests — ${requests.length.toLocaleString("en-GB")}`}
        footer={<><ExcelExportButton rows={requests} kind="request" filename="all-overtime-requests" />
          <LinkButton href="/admin/archive" variant="outline" text="Open archive" /></>}>
        <DataTable columns={requestColumns} data={requests} getRowId={row => row.id}
          searchKeys={["thirdDepartmentName", "submitedByUserName", "statusName"]}
          searchPlaceholder="Search all requests..." emptyText="No request matches this search."
          rowActions={request => <>
            <MainButton size="sm" variant="outline" text="Details" onClick={() => setDetailFor(request)} />
            <DownloadActions requestId={request.id} variant="icons" />
          </>} />
      </Modal>
      <RequestDetailsModal request={detailFor} onClose={() => setDetailFor(null)}
        footer={detailFor ? <DownloadActions key={detailFor.id} requestId={detailFor.id} /> : undefined} />
    </div>
  );
}
