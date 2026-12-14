"use client";

import { useEffect, useState } from "react";
import MainButton from "@/components/button";
import { exportPersonnelStatistics } from "@/libs/excel/personnel-stats-export";
import Link from "next/link";
import DataTable, { type Column } from "@/components/data-table";
import PageHeader from "@/components/page-header";
import LinkButton from "@/components/linkButton";
import StatusBadge from "@/components/ui/status-badge";
import { useToast } from "@/components/ui/toast";
import { useI18n } from "@/context/language-context";
import { api } from "@/libs/api/services";
import { unwrapPage, type Employee, type Position, type ThirdDepartment } from "@/libs/api/types";
import { formatJalali } from "@/libs/utils/jalali";
import {
  EDUCATION_LEVEL_OPTIONS,
  EMPLOYMENT_STATUS_OPTIONS,
  GENDER_OPTIONS,
  MARITAL_STATUS_OPTIONS,
  labelFor,
} from "@/libs/enums/employee-labels";

export default function EmployeesPage() {
  const { t } = useI18n();
  const toast = useToast();
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [departments, setDepartments] = useState<ThirdDepartment[]>([]);
  const [positions, setPositions] = useState<Position[]>([]);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      api.employees.getAll(),
      api.thirdDepartments.getAll({ pageSize: 500 }),
      api.positions.getAll({ pageSize: 500 }),
    ])
      .then(([employeesResult, departmentsResult, positionsResult]) => {
        if (cancelled) return;
        setEmployees(unwrapPage(employeesResult));
        setDepartments(unwrapPage(departmentsResult));
        setPositions(unwrapPage(positionsResult));
        setLoading(false);
      })
      .catch((cause: Error) => {
        if (!cancelled) toast.error(cause.message || "Could not load the employee list");
        setLoading(false);
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // R2.1: every employee-table column exists. Secondary columns are hidden
  // by default and can be turned on from the Columns menu.
  const columns: Column<Employee>[] = [
    { key: "firstName", label: "First name" },
    { key: "lastName", label: "Last name" },
    { key: "nationalCode", label: "Employee reference", align: "center", render: (v) => <span dir="ltr">{String(v ?? "")}</span> },
    { key: "personalCode", label: "Employee number", align: "center" },
    { key: "mobile", label: "Phone", align: "center", render: (v) => <span dir="ltr">{String(v ?? "")}</span> },
    { key: "assignedDepartmentName", label: "Assigned work unit" },
    { key: "assignedPositionName", label: "Assigned post" },
    { key: "overtimeLevelName", label: "Overtime band", render: value => value
      ? String(value)
      : <span className="font-semibold text-red-600">Not set</span> },
    { key: "isActive", label: "Status", align: "center", render: (v) => <StatusBadge status={v ? "active" : "inactive"} /> },
    { key: "officialDepartmentName", label: "Official work unit", hiddenByDefault: true },
    { key: "officialPositionName", label: "Official post", hiddenByDefault: true },
    { key: "employmentType", label: "Contract type", hiddenByDefault: true },
    { key: "gender", label: "Gender", align: "center", hiddenByDefault: true, render: (v) => labelFor(GENDER_OPTIONS, typeof v === "number" ? v : null) },
    { key: "maritalStatus", label: "Marital status", align: "center", hiddenByDefault: true, render: (v) => labelFor(MARITAL_STATUS_OPTIONS, typeof v === "number" ? v : null) },
    { key: "educationLevel", label: "Education", align: "center", hiddenByDefault: true, render: (v) => labelFor(EDUCATION_LEVEL_OPTIONS, typeof v === "number" ? v : null) },
    { key: "emolymentStatus", label: "Employment status", align: "center", hiddenByDefault: true, render: (v) => labelFor(EMPLOYMENT_STATUS_OPTIONS, typeof v === "number" ? v : null) },
    { key: "childrenCount", label: "Children", align: "center", hiddenByDefault: true, isFormattedNumber: true },
    { key: "birthDate", label: "Date of birth", align: "center", hiddenByDefault: true, render: (v) => <span dir="ltr">{formatJalali(String(v ?? ""))}</span> },
    { key: "hireDate", label: "Start date", align: "center", hiddenByDefault: true, render: (v) => <span dir="ltr">{formatJalali(String(v ?? ""))}</span> },
    { key: "officialRank", label: "Official rank", align: "center", hiddenByDefault: true },
    { key: "positionLevel", label: "Post level", align: "center", hiddenByDefault: true },
    {
      key: "veteranStatus",
      label: "Recognition level",
      align: "center",
      hiddenByDefault: true,
      render: (v) => (v === null || v === undefined ? "-" : `${Number(v).toLocaleString("en-GB")}%`),
    },
    { key: "monthlyOvertimeQuota", label: "Monthly cap (hours)", align: "center", hiddenByDefault: true, isFormattedNumber: true },
    { key: "workLocation", label: "Work location", hiddenByDefault: true },
  ];

  const departmentFilterOptions = departments.map((department) => ({
    value: department.id,
    label: department.thirdDepartmentName,
  }));
  const positionFilterOptions = positions.map((position) => ({
    value: position.id,
    label: position.positionName,
  }));

  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        title={t("employees.title")}
        subtitle={t("employees.subtitle")}
      >
        <LinkButton href="/hr/overtime-levels" variant="outline" text="Overtime bands" />
        <LinkButton href="/hr/overtime-overview" variant="outline" text="Band overview" />
        <LinkButton href="/hr/employees/import" variant="outline" text={t("employees.import")} />
        <MainButton variant="outline" text={exporting ? t("employees.loading") : t("employees.export")}
          disabled={loading || exporting} onClick={() => { void (async () => {
            setExporting(true);
            try { await exportPersonnelStatistics(employees, []); }
            catch (cause) { toast.error(cause instanceof Error ? cause.message : "Could not build the export"); }
            finally { setExporting(false); }
          })(); }} />
        <LinkButton href="/hr/employees/new" text={t("employees.add")} />
      </PageHeader>

      {loading ? (
        <div className="flex items-center justify-center rounded-2xl border border-gray-200 bg-white py-24 text-sm text-gray-500">
          {t("employees.loading")}
        </div>
      ) : (
        <DataTable
          columns={columns}
          data={employees}
          getRowId={(row) => row.id}
          searchKeys={["firstName", "lastName", "nationalCode", "personalCode", "mobile"]}
          searchPlaceholder={t("employees.search")}
          filters={[
            { key: "assignedDepartmentId", label: "Assigned unit", options: departmentFilterOptions, searchable: true },
            { key: "officialDepartmentId", label: "Official unit", options: departmentFilterOptions, searchable: true },
            { key: "assignedPositionId", label: "Assigned post", options: positionFilterOptions },
            { key: "officialPositionId", label: "Official post", options: positionFilterOptions },
            {
              key: "isActive",
              label: t("common.status"),
              options: [
                { value: "true", label: t("common.active") },
                { value: "false", label: t("common.inactive") },
              ],
            },
          ]}
          rowActions={(row) => (
            <>
            <Link
              href={`/hr/employees/${row.id}/edit`}
              title="Edit"
              aria-label={`Edit the file for ${row.firstName} ${row.lastName}`}
              className="rounded-lg p-2 text-gray-400 transition-colors hover:bg-primary/10 hover:text-primary"
            >
              <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"
                />
              </svg>
            </Link>
            </>
          )}
        />
      )}
    </div>
  );
}
