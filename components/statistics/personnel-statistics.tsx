"use client";

import SearchableSelect from "@/components/ui/searchable-select";

import { useEffect, useMemo, useState } from "react";
import PageHeader from "@/components/page-header";
import MainButton from "@/components/button";
import DataTable, { type Column } from "@/components/data-table";
import StatusBadge from "@/components/ui/status-badge";
import Icon from "@/components/ui/icon";
import DistributionBar from "@/components/ui/distribution-bar";
import PersonnelDrilldown from "@/components/dashboard/personnel-drilldown";
import { useToast } from "@/components/ui/toast";
import { api } from "@/libs/api/services";
import { unwrapPage, type Employee } from "@/libs/api/types";
import { formatJalali } from "@/libs/utils/jalali";
import {
  EDUCATION_LEVEL_OPTIONS,
  EMPLOYMENT_STATUS_OPTIONS,
  GENDER_OPTIONS,
  MARITAL_STATUS_OPTIONS,
  labelFor,
} from "@/libs/enums/employee-labels";
import {
  AGE_BRACKETS,
  ageOf,
  exportPersonnelStatistics,
  type PersonnelStatsFilterNote,
} from "@/libs/excel/personnel-stats-export";

const BAR_TONES = ["bg-primary", "bg-emerald-500", "bg-amber-500", "bg-sky-500", "bg-red-500", "bg-violet-500"];

export default function PersonnelStatistics() {
  const toast = useToast();
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [department, setDepartment] = useState("");
  const [gender, setGender] = useState("");
  const [maritalStatus, setMaritalStatus] = useState("");
  const [educationLevel, setEducationLevel] = useState("");
  const [employmentStatus, setEmploymentStatus] = useState("");
  const [ageBracket, setAgeBracket] = useState("");
  const [search, setSearch] = useState("");
  const [selectedList, setSelectedList] = useState<{ title: string; employees: Employee[] } | null>(null);

  useEffect(() => {
    let cancelled = false;
    // Statistics come from EmployeeResponseDto; the same records also fill the finance columns of the export template.
    api.employees
      .getAll()
      .then((result) => {
        if (cancelled) return;
        setEmployees(unwrapPage(result));
        setLoading(false);
      })
      .catch((cause: Error) => {
        if (!cancelled) toast.error(cause.message || "Could not load personnel statistics.");
        setLoading(false);
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const term = search.trim().toLowerCase();

  const departmentOptions = useMemo(() => {
    const names = new Set<string>();
    employees.forEach((employee) => {
      if (employee.assignedDepartmentName) names.add(employee.assignedDepartmentName);
    });
    return [...names].sort().map((name) => ({ value: name, label: name }));
  }, [employees]);

  const filtered = employees.filter((employee) => {
    if (department && employee.assignedDepartmentName !== department) return false;
    if (gender && String(employee.gender) !== gender) return false;
    if (maritalStatus && String(employee.maritalStatus) !== maritalStatus) return false;
    if (educationLevel && String(employee.educationLevel) !== educationLevel) return false;
    if (employmentStatus && String(employee.emolymentStatus) !== employmentStatus) return false;
    if (ageBracket) {
      const age = ageOf(employee);
      if (age === null) return false;
      const bracket = AGE_BRACKETS.find((item) => item.value === ageBracket);
      if (!bracket || age < bracket.min || age > bracket.max) return false;
    }
    if (term) {
      const haystack =
        `${employee.firstName} ${employee.lastName} ${employee.nationalCode ?? ""} ${employee.personalCode ?? ""} ${employee.mobile ?? ""}`.toLowerCase();
      if (!haystack.includes(term)) return false;
    }
    return true;
  });

  const total = filtered.length;
  const activeCount = filtered.filter((employee) => employee.isActive).length;
  const ages = filtered.map(ageOf).filter((age): age is number => age !== null);
  const averageAge =
    ages.length > 0 ? Math.round(ages.reduce((sum, age) => sum + age, 0) / ages.length) : null;

  const genderRows = GENDER_OPTIONS.map((option) => ({
    label: option.label,
    count: filtered.filter((employee) => employee.gender === option.value).length,
    employees: filtered.filter(employee => employee.gender === option.value),
  }));
  const maritalRows = MARITAL_STATUS_OPTIONS.map((option) => ({
    label: option.label,
    count: filtered.filter((employee) => employee.maritalStatus === option.value).length,
    employees: filtered.filter(employee => employee.maritalStatus === option.value),
  }));
  const employmentRows = EMPLOYMENT_STATUS_OPTIONS.map((option) => ({
    label: option.label,
    count: filtered.filter((employee) => employee.emolymentStatus === option.value).length,
    employees: filtered.filter(employee => employee.emolymentStatus === option.value),
  }));
  const ageRows = AGE_BRACKETS.map((bracket) => ({
    label: bracket.label,
    count: ages.filter((age) => age >= bracket.min && age <= bracket.max).length,
    employees: filtered.filter(employee => {
      const age = ageOf(employee);
      return age !== null && age >= bracket.min && age <= bracket.max;
    }),
  }));

  const educationMap = new Map<number, number>();
  filtered.forEach((employee) => {
    educationMap.set(employee.educationLevel, (educationMap.get(employee.educationLevel) ?? 0) + 1);
  });
  const educationRows = [...educationMap.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([value, count]) => ({ label: labelFor(EDUCATION_LEVEL_OPTIONS, value), count,
      employees: filtered.filter(employee => employee.educationLevel === value) }));

  const departmentMap = new Map<string, number>();
  filtered.forEach((employee) => {
    const name = employee.assignedDepartmentName;
    if (name) departmentMap.set(name, (departmentMap.get(name) ?? 0) + 1);
  });
  const departmentRows = [...departmentMap.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 10)
    .map(([label, count]) => ({ label, count, employees: filtered.filter(employee => employee.assignedDepartmentName === label) }));

  const filterNotes: PersonnelStatsFilterNote[] = [];
  if (department) filterNotes.push({ label: "Unit", value: department });
  if (gender) filterNotes.push({ label: "Gender", value: labelFor(GENDER_OPTIONS, Number(gender)) });
  if (maritalStatus)
    filterNotes.push({ label: "Marital status", value: labelFor(MARITAL_STATUS_OPTIONS, Number(maritalStatus)) });
  if (educationLevel)
    filterNotes.push({ label: "Education level", value: labelFor(EDUCATION_LEVEL_OPTIONS, Number(educationLevel)) });
  if (employmentStatus)
    filterNotes.push({ label: "Employment status", value: labelFor(EMPLOYMENT_STATUS_OPTIONS, Number(employmentStatus)) });
  if (ageBracket)
    filterNotes.push({
      label: "Age group",
      value: AGE_BRACKETS.find((bracket) => bracket.value === ageBracket)?.label ?? ageBracket,
    });
  if (term) filterNotes.push({ label: "Search", value: term });

  const resetFilters = () => {
    setDepartment("");
    setGender("");
    setMaritalStatus("");
    setEducationLevel("");
    setEmploymentStatus("");
    setAgeBracket("");
    setSearch("");
  };

  const hasActiveFilters =
    Boolean(department || gender || maritalStatus || educationLevel || employmentStatus || ageBracket || term);

  const handleExport = async () => {
    if (filtered.length === 0) {
      toast.error("There are no records to export.");
      return;
    }
    setExporting(true);
    try {
      await exportPersonnelStatistics(filtered, filterNotes);
      toast.success("The personnel statistics workbook has been downloaded.");
    } catch (cause) {
      toast.error(cause instanceof Error ? cause.message : "Could not export the workbook.");
    } finally {
      setExporting(false);
    }
  };

  const selectClass =
    "w-full rounded-xl border border-gray-200 bg-white px-3 py-2.5 text-sm text-gray-900 focus:border-primary focus:outline-none";
  const labelClass = "mb-1.5 block text-xs font-bold text-gray-600";

  const columns: Column<Employee>[] = [
    { key: "firstName", label: "First name" },
    { key: "lastName", label: "Last name" },
    {
      key: "nationalCode",
      label: "Employee reference",
      align: "center",
      render: (value) => <span dir="ltr">{String(value ?? "")}</span>,
    },
    { key: "personalCode", label: "Employee number", align: "center" },
    { key: "assignedDepartmentName", label: "Assigned unit" },
    { key: "assignedPositionName", label: "Assigned position" },
    {
      key: "gender",
      label: "Gender",
      align: "center",
      hiddenByDefault: true,
      render: (value) => labelFor(GENDER_OPTIONS, typeof value === "number" ? value : null),
    },
    {
      key: "maritalStatus",
      label: "Marital status",
      align: "center",
      hiddenByDefault: true,
      render: (value) => labelFor(MARITAL_STATUS_OPTIONS, typeof value === "number" ? value : null),
    },
    {
      key: "educationLevel",
      label: "Education level",
      align: "center",
      hiddenByDefault: true,
      render: (value) => labelFor(EDUCATION_LEVEL_OPTIONS, typeof value === "number" ? value : null),
    },
    {
      key: "emolymentStatus",
      label: "Employment status",
      align: "center",
      hiddenByDefault: true,
      render: (value) => labelFor(EMPLOYMENT_STATUS_OPTIONS, typeof value === "number" ? value : null),
    },
    {
      key: "birthDate",
      label: "Date of birth",
      align: "center",
      hiddenByDefault: true,
      render: (value) => <span dir="ltr">{formatJalali(String(value ?? ""))}</span>,
    },
    {
      key: "hireDate",
      label: "Hire date",
      align: "center",
      hiddenByDefault: true,
      render: (value) => <span dir="ltr">{formatJalali(String(value ?? ""))}</span>,
    },
    {
      key: "age",
      label: "Age",
      align: "center",
      render: (_value, row) => {
        const age = ageOf(row);
        return age === null ? "-" : age.toLocaleString("en-GB");
      },
    },
    {
      key: "isActive",
      label: "Status",
      align: "center",
      render: (value) => <StatusBadge status={value ? "active" : "inactive"} />,
    },
  ];

  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        title="Personnel statistics"
        subtitle="Custom filters, distributions and a 24-column Excel export matching the statistics and overtime template."
      >
        <MainButton
          variant="outline"
          onClick={handleExport}
          disabled={exporting || loading}
          text={
            <>
              <Icon name="download" className="h-4 w-4" />
              {exporting ? "Preparing..." : "Export report"}
            </>
          }
        />
      </PageHeader>

      {/* Custom filters — R1.5 */}
      <div className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
        <div className="grid gap-4 md:grid-cols-3 xl:grid-cols-4">
          <SearchableSelect label="Unit" compact value={department}
            onChange={setDepartment} placeholder="All units" options={departmentOptions} />
          <div>
            <label className={labelClass}>Gender</label>
            <select value={gender} onChange={(event) => setGender(event.target.value)} className={selectClass}>
              <option value="">All</option>
              {GENDER_OPTIONS.map((option) => (
                <option key={option.value} value={String(option.value)}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className={labelClass}>Marital status</label>
            <select value={maritalStatus} onChange={(event) => setMaritalStatus(event.target.value)} className={selectClass}>
              <option value="">All</option>
              {MARITAL_STATUS_OPTIONS.map((option) => (
                <option key={option.value} value={String(option.value)}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className={labelClass}>Education level</label>
            <select value={educationLevel} onChange={(event) => setEducationLevel(event.target.value)} className={selectClass}>
              <option value="">All</option>
              {EDUCATION_LEVEL_OPTIONS.map((option) => (
                <option key={option.value} value={String(option.value)}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className={labelClass}>Employment status</label>
            <select value={employmentStatus} onChange={(event) => setEmploymentStatus(event.target.value)} className={selectClass}>
              <option value="">All</option>
              {EMPLOYMENT_STATUS_OPTIONS.map((option) => (
                <option key={option.value} value={String(option.value)}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className={labelClass}>Age group</label>
            <select value={ageBracket} onChange={(event) => setAgeBracket(event.target.value)} className={selectClass}>
              <option value="">All</option>
              {AGE_BRACKETS.map((bracket) => (
                <option key={bracket.value} value={bracket.value}>
                  {bracket.label}
                </option>
              ))}
            </select>
          </div>
          <div className="md:col-span-2">
            <label className={labelClass}>Search</label>
            <div className="relative">
              <svg
                className="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                strokeWidth={2}
              >
                <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-4.35-4.35M17 10a7 7 0 11-14 0 7 7 0 0114 0z" />
              </svg>
              <input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Name, employee reference, employee number or phone..."
                className="w-full rounded-xl border border-gray-200 bg-white py-2.5 pl-4 pr-10 text-sm focus:border-primary focus:outline-none"
              />
            </div>
          </div>
        </div>
        {hasActiveFilters && (
          <div className="mt-4 flex items-center justify-between border-t border-gray-100 pt-4">
            <p className="text-xs text-gray-400">
              {filterNotes.map((note) => `${note.label}: ${note.value}`).join(" — ")}
            </p>
            <button
              type="button"
              onClick={resetFilters}
              className="text-xs font-bold text-primary hover:underline"
            >
              Clear all filters
            </button>
          </div>
        )}
      </div>

      {loading ? (
        <div className="flex items-center justify-center rounded-2xl border border-gray-200 bg-white py-24 text-sm text-gray-500">
          Loading...
        </div>
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-3">
            <button type="button" onClick={() => setSelectedList({ title: "Filtered employees", employees: filtered })}
              aria-haspopup="dialog" aria-label="View employees matching the filter"
              className="cursor-pointer rounded-full bg-gray-100 px-4 py-1.5 text-xs font-bold text-gray-600 transition hover:bg-gray-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40">
              Result: {total.toLocaleString("en-GB")} people
              <span className="mr-2 text-primary">View list</span>
            </button>
            <button type="button" onClick={() => setSelectedList({ title: "Active employees matching the filter", employees: filtered.filter(employee => employee.isActive) })}
              aria-haspopup="dialog" aria-label="View active employees matching the filter"
              className="cursor-pointer rounded-full bg-emerald-50 px-4 py-1.5 text-xs font-bold text-emerald-700 transition hover:bg-emerald-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40">
              Active: {activeCount.toLocaleString("en-GB")}
              <span className="mr-2">View list</span>
            </button>
            <button type="button" onClick={() => setSelectedList({ title: "Employees included in the average age", employees: filtered.filter(employee => ageOf(employee) !== null) })}
              aria-haspopup="dialog" aria-label="View employees included in the average age"
              className="cursor-pointer rounded-full bg-primary/10 px-4 py-1.5 text-xs font-bold text-primary transition hover:bg-primary/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40">
              Average age: {averageAge === null ? "-" : averageAge.toLocaleString("en-GB")} years
              <span className="mr-2">View list</span>
            </button>
          </div>

          <div className="grid gap-8 lg:grid-cols-2 xl:grid-cols-3">
            {[
              { title: "Gender distribution", rows: genderRows, tone: "bg-primary" },
              { title: "Marital status", rows: maritalRows, tone: "bg-emerald-500" },
              { title: "Employment status", rows: employmentRows, tone: "bg-sky-500" },
              { title: "Age groups", rows: ageRows, tone: "bg-amber-500" },
              { title: "Education level", rows: educationRows, tone: undefined },
              { title: "Units (top 10)", rows: departmentRows, tone: undefined },
            ].map((card) => (
              <div key={card.title} className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm">
                <h2 className="mb-5 text-sm font-black text-gray-800">{card.title}</h2>
                {card.rows.length === 0 ? (
                  <p className="py-4 text-center text-sm text-gray-400">No data.</p>
                ) : (
                  <div className="flex flex-col gap-4">
                    {card.rows.map((row, index) => (
                      <DistributionBar
                        key={`${row.label}-${index}`}
                        label={row.label}
                        count={row.count}
                        total={total}
                        tone={card.tone ?? BAR_TONES[index % BAR_TONES.length]}
                        ariaLabel={`Show employees for ${card.title}: ${row.label}`}
                        onClick={() => setSelectedList({ title: `${card.title}: ${row.label}`, employees: row.employees })}
                      />
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>

          <DataTable
            columns={columns}
            data={filtered}
            getRowId={(row) => row.id}
            emptyText="No records match the filters."
            pageSize={20}
          />
        </>
      )}
      <PersonnelDrilldown open={selectedList !== null} onClose={() => setSelectedList(null)}
        title={selectedList?.title ?? ""} employees={selectedList?.employees ?? []} />
    </div>
  );
}
