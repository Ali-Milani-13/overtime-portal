"use client";

import type { ReactNode } from "react";
import DataTable, { type Column } from "@/components/data-table";
import ExcelExportButton from "@/components/ui/excel-export-button";
import Modal from "@/components/ui/modal";
import type { Employee } from "@/libs/api/types";
import { currentJalali } from "@/libs/utils/jalali";
import { EDUCATION_LEVEL_OPTIONS, GENDER_OPTIONS, labelFor } from "@/libs/enums/employee-labels";

interface PersonnelDrilldownProps {
  open: boolean;
  onClose: () => void;
  title: string;
  employees: Employee[];
  description?: string;
  footer?: ReactNode;
}

export default function PersonnelDrilldown({ open, onClose, title, employees, description, footer }: PersonnelDrilldownProps) {
  const year = currentJalali().jy;
  const columns: Column<Employee>[] = [
    { key: "firstName", label: "Full name", render: (_value, employee) => `${employee.firstName} ${employee.lastName}` },
    { key: "personalCode", label: "Employee number" },
    { key: "assignedDepartmentName", label: "Unit" },
    { key: "gender", label: "Gender", render: value => labelFor(GENDER_OPTIONS, typeof value === "number" ? value : null) },
    { key: "educationLevel", label: "Education", render: value => labelFor(EDUCATION_LEVEL_OPTIONS, typeof value === "number" ? value : null) },
    { key: "birthYear", label: "Age", render: (_value, employee) => employee.birthYear >= 1300 && employee.birthYear <= year
      ? (year - employee.birthYear).toLocaleString("en-GB") : "—" },
    { key: "isActive", label: "Status", render: value => value ? "Active" : "Inactive" },
  ];
  return (
    <Modal open={open} onClose={onClose} title={title} size="lg"
      footer={<><ExcelExportButton rows={employees} kind="employee" filename={`employees-${title}`} />{footer}</>}>
      <p className="mb-4 text-sm text-gray-500">{employees.length.toLocaleString("en-GB")} people{description ? ` — ${description}` : ""}</p>
      <DataTable key={title} columns={columns} data={employees} getRowId={row => row.id}
        searchKeys={["firstName", "lastName", "personalCode", "assignedDepartmentName"]}
        searchPlaceholder="Search this list..." emptyText="No one in this list matches." />
    </Modal>
  );
}
