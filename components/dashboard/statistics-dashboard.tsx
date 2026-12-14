"use client";

import { useEffect, useState } from "react";
import { useToast } from "@/components/ui/toast";
import StatCard from "@/components/ui/stat-card";
import PageHeader from "@/components/page-header";
import LinkButton from "@/components/linkButton";
import Icon from "@/components/ui/icon";
import DistributionBar from "@/components/ui/distribution-bar";
import PersonnelDrilldown from "./personnel-drilldown";
import DataTable, { type Column } from "@/components/data-table";
import ExcelExportButton from "@/components/ui/excel-export-button";
import Modal from "@/components/ui/modal";
import MainButton from "@/components/button";
import { api } from "@/libs/api/services";
import { unwrapPage, type Employee } from "@/libs/api/types";
import { currentJalali } from "@/libs/utils/jalali";
import {
  EDUCATION_LEVEL_OPTIONS,
  GENDER_OPTIONS,
  MARITAL_STATUS_OPTIONS,
  labelFor,
} from "@/libs/enums/employee-labels";

const AGE_BRACKETS = [
  { label: "Under 30", min: 0, max: 29 },
  { label: "30 to 39", min: 30, max: 39 },
  { label: "40 to 49", min: 40, max: 49 },
  { label: "50 and over", min: 50, max: 200 },
];

const BAR_TONES = ["bg-primary", "bg-emerald-500", "bg-amber-500", "bg-sky-500", "bg-red-500", "bg-violet-500"];

export default function StatisticsDashboard() {
  const toast = useToast();
  const [loading, setLoading] = useState(true);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [selectedList, setSelectedList] = useState<{ title: string; employees: Employee[]; description?: string } | null>(null);
  const [showDepartments, setShowDepartments] = useState(false);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      setLoading(true);
      try {
        // R1.5: public personnel figures only. This role never loads overtime or finance data.
        const result = await api.employees.getAll();
        if (cancelled) return;
        setEmployees(unwrapPage(result));
      } catch (cause) {
        if (!cancelled) {
          toast.error(cause instanceof Error ? cause.message : "The statistics could not be loaded");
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

  const jalaliNow = currentJalali();
  const total = employees.length;
  const activeCount = employees.filter((employee) => employee.isActive).length;
  const validAgeEmployees = employees.filter(employee => employee.birthYear >= 1300 && employee.birthYear <= jalaliNow.jy);
  const ages = employees
    .map((employee) => employee.birthYear)
    .filter((year) => year >= 1300 && year <= jalaliNow.jy)
    .map((year) => jalaliNow.jy - year);
  const averageAge =
    ages.length > 0 ? Math.round(ages.reduce((sum, age) => sum + age, 0) / ages.length) : null;

  const genderRows = GENDER_OPTIONS.map((option) => ({
    label: option.label,
    count: employees.filter((employee) => employee.gender === option.value).length,
    employees: employees.filter(employee => employee.gender === option.value),
  }));

  const maritalRows = MARITAL_STATUS_OPTIONS.map((option) => ({
    label: option.label,
    count: employees.filter((employee) => employee.maritalStatus === option.value).length,
    employees: employees.filter(employee => employee.maritalStatus === option.value),
  }));

  const educationMap = new Map<number, number>();
  employees.forEach((employee) => {
    educationMap.set(employee.educationLevel, (educationMap.get(employee.educationLevel) ?? 0) + 1);
  });
  const educationRows = [...educationMap.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([value, count]) => ({ label: labelFor(EDUCATION_LEVEL_OPTIONS, value), count,
      employees: employees.filter(employee => employee.educationLevel === value) }));

  const ageRows = AGE_BRACKETS.map((bracket) => ({
    label: bracket.label,
    count: ages.filter((age) => age >= bracket.min && age <= bracket.max).length,
    employees: validAgeEmployees.filter(employee => {
      const age = jalaliNow.jy - employee.birthYear;
      return age >= bracket.min && age <= bracket.max;
    }),
  }));

  const departmentMap = new Map<string, number>();
  employees.forEach((employee) => {
    const name = employee.assignedDepartmentName;
    if (name) departmentMap.set(name, (departmentMap.get(name) ?? 0) + 1);
  });
  const departmentRows = [...departmentMap.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 10)
    .map(([label, count]) => ({ label, count, employees: employees.filter(employee => employee.assignedDepartmentName === label) }));
  const allDepartments = [...departmentMap.entries()].sort((a, b) => b[1] - a[1])
    .map(([name, count]) => ({ name, count }));
  const departmentColumns: Column<{ name: string; count: number }>[] = [
    { key: "name", label: "Unit" },
    { key: "count", label: "Employees", isFormattedNumber: true },
  ];

  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        title="Statistics"
        subtitle="Public personnel figures. Overtime and finance data are not shown for this role"
      >
        <LinkButton href="/statistics/employees" text="Detailed personnel statistics" />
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
              value={total.toLocaleString("en-GB")}
              hint={`${activeCount.toLocaleString("en-GB")} active`}
              icon={<Icon name="users" className="h-6 w-6" />}
              tone="primary"
              onClick={() => setSelectedList({ title: "All employees", employees })}
            />
            <StatCard
              title="Active employees"
              value={activeCount.toLocaleString("en-GB")}
              icon={<Icon name="user" className="h-6 w-6" />}
              tone="emerald"
              onClick={() => setSelectedList({ title: "Active employees", employees: employees.filter(employee => employee.isActive) })}
            />
            <StatCard
              title="Average age"
              value={averageAge === null ? "-" : `${averageAge.toLocaleString("en-GB")} years`}
              icon={<Icon name="chart" className="h-6 w-6" />}
              tone="sky"
              onClick={() => setSelectedList({ title: "How the average is calculated", employees: validAgeEmployees,
                description: "Only employees with a valid year of birth are included in the average." })}
              actionLabel="View the basis of the calculation"
            />
            <StatCard
              title="Units with employees"
              value={departmentMap.size.toLocaleString("en-GB")}
              icon={<Icon name="database" className="h-6 w-6" />}
              tone="amber"
              onClick={() => setShowDepartments(true)}
            />
          </div>

          <div className="grid gap-8 lg:grid-cols-2">
            <div className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm">
              <h2 className="mb-5 text-sm font-black text-gray-800">Gender</h2>
              <div className="flex flex-col gap-4">
                {genderRows.map((row) => (
                  <DistributionBar key={row.label} label={row.label} count={row.count} total={total} tone="bg-primary"
                    ariaLabel={`Show employees, gender ${row.label}`} onClick={() => setSelectedList({ title: `Gender: ${row.label}`, employees: row.employees })} />
                ))}
              </div>
            </div>

            <div className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm">
              <h2 className="mb-5 text-sm font-black text-gray-800">Marital status</h2>
              <div className="flex flex-col gap-4">
                {maritalRows.map((row) => (
                  <DistributionBar key={row.label} label={row.label} count={row.count} total={total} tone="bg-emerald-500"
                    ariaLabel={`Show employees, marital status ${row.label}`} onClick={() => setSelectedList({ title: `Marital status: ${row.label}`, employees: row.employees })} />
                ))}
              </div>
            </div>

            <div className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm">
              <h2 className="mb-5 text-sm font-black text-gray-800">Education</h2>
              <div className="flex flex-col gap-4">
                {educationRows.map((row, index) => (
                  <DistributionBar
                    key={`${row.label}-${index}`}
                    label={row.label}
                    count={row.count}
                    total={total}
                    tone={BAR_TONES[index % BAR_TONES.length]}
                    ariaLabel={`Show employees, education ${row.label}`}
                    onClick={() => setSelectedList({ title: `Education: ${row.label}`, employees: row.employees })}
                  />
                ))}
              </div>
            </div>

            <div className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm">
              <h2 className="mb-5 text-sm font-black text-gray-800">Age groups</h2>
              <div className="flex flex-col gap-4">
                {ageRows.map((row) => (
                  <DistributionBar key={row.label} label={row.label} count={row.count} total={total} tone="bg-amber-500"
                    ariaLabel={`Show employees, age ${row.label}`} onClick={() => setSelectedList({ title: `Age group: ${row.label}`, employees: row.employees })} />
                ))}
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm">
            <h2 className="mb-5 text-sm font-black text-gray-800">
              Employees by unit (top 10)
            </h2>
            {departmentRows.length === 0 ? (
              <p className="py-6 text-center text-sm text-gray-400">Nothing to show.</p>
            ) : (
              <div className="flex flex-col gap-4">
                {departmentRows.map((row, index) => (
                  <DistributionBar
                    key={row.label}
                    label={row.label}
                    count={row.count}
                    total={total}
                    tone={index % 2 === 0 ? "bg-primary" : "bg-sky-500"}
                    ariaLabel={`Show employees in unit ${row.label}`}
                    onClick={() => setSelectedList({ title: `Unit: ${row.label}`, employees: row.employees })}
                  />
                ))}
              </div>
            )}
          </div>
        </>
      )}
      <Modal open={showDepartments && selectedList === null} onClose={() => setShowDepartments(false)} title="Units with employees" size="lg"
        footer={<ExcelExportButton rows={allDepartments} kind="department" filename="department-employee-counts" />}>
        <DataTable columns={departmentColumns} data={allDepartments} getRowId={row => row.name}
          searchKeys={["name"]} searchPlaceholder="Search units..." emptyText="No unit has employees."
          rowActions={row => <MainButton size="sm" variant="outline" text="View employees"
            onClick={() => setSelectedList({ title: `Unit: ${row.name}`, employees: employees.filter(employee => employee.assignedDepartmentName === row.name) })} />} />
      </Modal>
      <PersonnelDrilldown open={selectedList !== null} onClose={() => setSelectedList(null)}
        title={selectedList?.title ?? ""} employees={selectedList?.employees ?? []} description={selectedList?.description} />
    </div>
  );
}
