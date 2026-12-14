"use client";

import { useEffect, useState } from "react";
import { useAuth } from "@/context/auth-context";
import { useToast } from "@/components/ui/toast";
import StatCard from "@/components/ui/stat-card";
import StatusBadge from "@/components/ui/status-badge";
import PageHeader from "@/components/page-header";
import LinkButton from "@/components/linkButton";
import Icon from "@/components/ui/icon";
import PersonnelDrilldown from "./personnel-drilldown";
import RequestDrilldown from "@/components/overtime/request-drilldown";
import { api } from "@/libs/api/services";
import { unwrapPage, type Employee, type OvertimeRequest } from "@/libs/api/types";
import { classifyOvertimeStatus, isDateInCurrentJalaliMonth } from "@/libs/utils/overtime";
import { currentJalali, formatJalali, jalaliMonthLabel } from "@/libs/utils/jalali";

export default function ManagerDashboard() {
  const toast = useToast();
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [hasSignature, setHasSignature] = useState(false);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [requests, setRequests] = useState<OvertimeRequest[]>([]);
  const [selectedCard, setSelectedCard] = useState<"employees" | "month" | "pending" | "approved" | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      setLoading(true);
      try {
        if (user?.id) {
          const signs = await api.signs.getAll({ userId: user.id, pageSize: 10 });
          if (cancelled) return;
          setHasSignature(unwrapPage(signs).length > 0);
        }
        if (user?.thirdDepartmentId) {
          const employeesResult = await api.employees.getAll({
            thirdDepartmentId: user.thirdDepartmentId,
          });
          if (cancelled) return;
          setEmployees(unwrapPage(employeesResult));

          // Only this unit's data. With no unit, nothing is shown.
          const overtimeResult = await api.overtime.getAllPages({
            thirdDepartmentId: user.thirdDepartmentId,
          });
          if (cancelled) return;
          setRequests(unwrapPage(overtimeResult));
        }
      } catch (cause) {
        if (!cancelled) {
          toast.error(cause instanceof Error ? cause.message : "Could not load the dashboard");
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
  const thisMonthRequests = requests.filter((request) =>
    isDateInCurrentJalaliMonth(request.createdAt)
  );
  const pendingRequests = requests.filter(
    (request) => classifyOvertimeStatus(request.statusName) === "pendingHr"
  );
  const approvedRequests = requests.filter(
    (request) => classifyOvertimeStatus(request.statusName) === "financeApproved"
  );
  const recentRequests = [...requests]
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    .slice(0, 6);
  const departmentName = requests[0]?.thirdDepartmentName;

  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        title="Unit manager dashboard"
        subtitle={
          departmentName
            ? `Unit ${departmentName} — current month: ${monthLabel}`
            : `Current month: ${monthLabel}`
        }
      >
        <LinkButton href="/manager/overtime" text="Record overtime" />
      </PageHeader>

      {!user?.thirdDepartmentId && (
        <div className="flex items-start gap-3 rounded-2xl border border-red-200 bg-red-50 p-5">
          <Icon name="close" className="mt-0.5 h-5 w-5 shrink-0 text-red-500" />
          <div>
            <p className="text-sm font-bold text-red-800">Your account is not linked to an organisational unit</p>
            <p className="mt-1 text-xs leading-5 text-red-600">
              Ask the system administrator (Users and roles) to link your account to a unit.
            </p>
          </div>
        </div>
      )}

      {user?.thirdDepartmentId && !hasSignature && (
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-amber-200 bg-amber-50 p-5">
          <div className="flex items-start gap-3">
            <Icon name="pen" className="mt-0.5 h-5 w-5 shrink-0 text-amber-500" />
            <div>
              <p className="text-sm font-bold text-amber-800">Your digital signature is not on file</p>
              <p className="mt-1 text-xs leading-5 text-amber-700">
                You can enter the date and overtime amount. To submit, save your signature under My signature.
              </p>
            </div>
          </div>
        </div>
      )}

      {loading ? (
        <div className="flex items-center justify-center rounded-2xl border border-gray-200 bg-white py-24 text-sm text-gray-500">
          Loading...
        </div>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              title="Unit staff"
              value={employees.length.toLocaleString("en-GB")}
              icon={<Icon name="users" className="h-6 w-6" />}
              tone="primary"
              onClick={() => setSelectedCard("employees")}
            />
            <StatCard
              title={`Requests in ${monthLabel}`}
              value={thisMonthRequests.length.toLocaleString("en-GB")}
              icon={<Icon name="clock" className="h-6 w-6" />}
              tone="sky"
              onClick={() => setSelectedCard("month")}
            />
            <StatCard
              title="Pending HR approval"
              value={pendingRequests.length.toLocaleString("en-GB")}
              icon={<Icon name="approve" className="h-6 w-6" />}
              tone="amber"
              onClick={() => setSelectedCard("pending")}
            />
            <StatCard
              title="Finally approved"
              value={approvedRequests.length.toLocaleString("en-GB")}
              icon={<Icon name="approve" className="h-6 w-6" />}
              tone="emerald"
              onClick={() => setSelectedCard("approved")}
            />
          </div>

          <div className="rounded-2xl border border-gray-200 bg-white shadow-sm">
            <div className="flex items-center justify-between border-b border-gray-100 px-6 py-4">
              <h2 className="font-bold text-gray-800">Latest overtime requests for the unit</h2>
              <LinkButton href="/manager/overtime" variant="outline" size="sm" text="View all" />
            </div>
            {recentRequests.length === 0 ? (
              <p className="px-6 py-10 text-center text-sm text-gray-400">
                No request has been recorded for your unit yet.
              </p>
            ) : (
              <ul className="divide-y divide-gray-50">
                {recentRequests.map((request) => (
                  <li
                    key={request.id}
                    className="flex flex-wrap items-center justify-between gap-3 px-6 py-4"
                  >
                    <div className="flex items-center gap-3">
                      <span className="text-sm font-bold text-gray-800" dir="ltr">
                        {formatJalali(request.createdAt)}
                      </span>
                      <span className="text-xs text-gray-400">
                        {request.detailsCount.toLocaleString("en-GB")} people
                      </span>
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
      <PersonnelDrilldown open={selectedCard === "employees"} onClose={() => setSelectedCard(null)}
        title="Unit staff" employees={employees} />
      <RequestDrilldown open={selectedCard !== null && selectedCard !== "employees"} onClose={() => setSelectedCard(null)}
        title={selectedCard === "month" ? `Requests in ${monthLabel}` : selectedCard === "pending"
          ? "Pending HR approval" : "Finally approved"}
        requests={selectedCard === "month" ? thisMonthRequests : selectedCard === "pending" ? pendingRequests : approvedRequests}
        footer={<LinkButton href="/manager/overtime" variant="outline" text="Record and view unit overtime" />} />
    </div>
  );
}
