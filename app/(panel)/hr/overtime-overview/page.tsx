"use client";

import { useEffect, useMemo, useState } from "react";
import type { Column } from "@/components/data-table";
import MainButton from "@/components/button";
import ExcelExportButton from "@/components/ui/excel-export-button";
import PageHeader from "@/components/page-header";
import Modal from "@/components/ui/modal";
import JalaliMonthCalendar from "@/components/ui/jalali-month-calendar";
import type { JalaliMonth } from "@/components/ui/jalali-month-picker";
import { useToast } from "@/components/ui/toast";
import { api } from "@/libs/api/services";
import {
  type Department,
  type Employee,
  type PagedResult,
  type SubDepartment,
  type ThirdDepartment,
  unwrapPage,
} from "@/libs/api/types";
import {
  overtimeLevelsApi,
  type EmployeeOvertimePolicy,
  type LevelCatalog,
} from "@/libs/api/overtime-levels";
import { dateToJalali, jalaliMonthLabel, jalaliMonthRange, toIsoDateString } from "@/libs/utils/jalali";

type Hierarchy = { id: string; name: string; departmentName: string; subDepartmentName: string };
type OvertimePerson = Employee & {
  policy: EmployeeOvertimePolicy;
  unit: Hierarchy;
  departmentName: string;
  subDepartmentName: string;
  unitName: string;
};
type Snapshot = {
  catalog: LevelCatalog;
  people: OvertimePerson[];
  departments: Department[];
  subDepartments: SubDepartment[];
  units: ThirdDepartment[];
};
type UnitSummaryRow = {
  id: string;
  name: string;
  subName: string;
  departmentName: string;
  total: number;
  assigned: number;
  missing: number;
  counts: Map<number, number>;
};
type Filters = {
  departmentId: string;
  unitId: string;
  levelId: string;
  positionId: string;
  assignment: "all" | "assigned" | "unassigned";
  status: "all" | "active" | "inactive";
  search: string;
};
type Drilldown = {
  title: string;
  description: string;
  people: OvertimePerson[];
  color: string;
};

const LEVEL_COLORS: Record<number, string> = {
  1: "#1F4E79",
  2: "#2563EB",
  3: "#7C3AED",
  4: "#D97706",
  5: "#99004E",
  6: "#475569",
};
const UNASSIGNED_COLOR = "#DC2626";

const EMPTY_FILTERS: Filters = {
  departmentId: "", unitId: "", levelId: "", positionId: "",
  assignment: "all", status: "active", search: "",
};
const number = (value: number) => value.toLocaleString("en-GB");

function monthKey(value: JalaliMonth | null): string | undefined {
  return value ? toIsoDateString(jalaliMonthRange(value.jy, value.jm).from) : undefined;
}

function periodLabel(catalog: LevelCatalog): string {
  const { jy, jm } = dateToJalali(new Date(`${catalog.period.slice(0, 10)}T12:00:00`));
  return jalaliMonthLabel(jy, jm);
}

function catalogMonth(catalog: LevelCatalog): [number, number] {
  const { jy, jm } = dateToJalali(new Date(`${catalog.period.slice(0, 10)}T12:00:00`));
  return [jy, jm];
}

async function getAllPages<T>(getPage: (pageNumber: number, pageSize: number) => Promise<PagedResult<T>>) {
  const output: T[] = [];
  const pageSize = 200;
  for (let pageNumber = 1; pageNumber <= 10000; pageNumber += 1) {
    const page = await getPage(pageNumber, pageSize);
    const items = unwrapPage(page);
    output.push(...items);
    if (!items.length || items.length < pageSize ||
      (typeof page.totalCount === "number" && output.length >= page.totalCount)) return output;
  }
  throw new Error("The organisation structure has too many pages.");
}

function csvValue(value: string | number | boolean | null | undefined): string {
  let safe = String(value ?? "");
  if (/^[\t\r ]*[=+\-@]/.test(safe)) safe = `'${safe}`;
  return `"${safe.replace(/"/g, '""')}"`;
}

async function exportCsv(
  rows: OvertimePerson[],
  summary: UnitSummaryRow[],
  catalog: LevelCatalog,
  levels: LevelCatalog["levels"],
  filters: Filters,
  filterLabels: { department: string; unit: string; level: string; position: string },
) {
  const detailHeaders = [
    "Department", "Sub-department", "Organisational unit", "First name", "Last name",
    "Employee number", "Position", "Overtime band", "Monthly cap (hours)",
    "Assignment status", "Employment status", "Reporting month", "Band effective from",
  ];
  const body = rows.map(person => [
    person.unit.departmentName, person.unit.subDepartmentName, person.unit.name,
    person.firstName, person.lastName, person.personalCode, person.assignedPositionName || "Not recorded",
    person.policy.overtimeLevelName || "Not set", person.policy.monthlyOvertimeQuota,
    person.policy.overtimeLevelId == null ? "Not assigned" : "Assigned",
    person.isActive ? "Active" : "Inactive",
    periodLabel(catalog),
    person.policy.effectiveFrom ? person.policy.effectiveFrom.slice(0, 10) : "",
  ]);
  const summaryHeaders = [
    "Department", "Sub-department", "Organisational unit", "Matching employees", "With a band",
    ...levels.map(level => level.name), "Not set",
  ];
  const summaryBody = summary.map(row => [
    row.departmentName, row.subName, row.name, row.total, row.assigned,
    ...levels.map(level => row.counts.get(level.id) ?? 0), row.missing,
  ]);
  const metadata = [
    ["Report title", `Overtime band overview`],
    ["Reporting month", periodLabel(catalog)],
    ["Department", filterLabels.department],
    ["Organisational unit", filterLabels.unit],
    ["Overtime band", filterLabels.level],
    ["Position", filterLabels.position],
    ["Assignment status", filters.assignment === "all" ? "All" : filters.assignment === "assigned" ? "Set" : "Not set"],
    ["Employee status", filters.status === "all" ? "All" : filters.status === "active" ? "Active" : "Inactive"],
    ["Search", filters.search || "No search"],
    ["Matching employees", rows.length],
  ];
  const XLSX = await import("xlsx");
  const book = XLSX.utils.book_new();
  for (const [name, data] of [["Report details", metadata], ["Unit summary", [summaryHeaders, ...summaryBody]], ["Personnel", [detailHeaders, ...body]]] as const) {
    const sheet = XLSX.utils.aoa_to_sheet(data.map(row => [...row]));
    sheet["!cols"] = Array.from({ length: Math.max(...data.map(row => row.length)) }, () => ({ wch: 24 }));
    XLSX.utils.book_append_sheet(book, sheet, name);
  }
  book.Workbook = { Views: [{ RTL: false }] };
  XLSX.writeFile(book, `overtime-level-overview-${catalog.period.slice(0, 10)}.xlsx`);
}

export default function OvertimeOverviewPage() {
  const toast = useToast();
  const [period, setPeriod] = useState<JalaliMonth | null>(null);
  const [snapshot, setSnapshot] = useState<Snapshot | null>(null);
  const [filters, setFilters] = useState<Filters>(EMPTY_FILTERS);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [reload, setReload] = useState(0);
  const [drilldown, setDrilldown] = useState<Drilldown | null>(null);
  const [drilldownSearch, setDrilldownSearch] = useState("");
  const requestedPeriod = monthKey(period);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setLoadError("");
    void (async () => {
      try {
        const catalog = await overtimeLevelsApi.catalog(requestedPeriod);
        const [employeeResult, departments, subDepartments, units, policies] = await Promise.all([
          api.employees.getAll(),
          getAllPages((pageNumber, pageSize) => api.departments.getAll({ pageNumber, pageSize })),
          getAllPages((pageNumber, pageSize) => api.subDepartments.getAll({ pageNumber, pageSize })),
          getAllPages((pageNumber, pageSize) => api.thirdDepartments.getAll({ pageNumber, pageSize })),
          overtimeLevelsApi.policies(catalog.period),
        ]);
        if (cancelled) return;
        const employees = unwrapPage(employeeResult);
        const departmentById = new Map(departments.map(item => [item.id, item]));
        const subById = new Map(subDepartments.map(item => [item.id, item]));
        const unitById = new Map(units.map(item => [item.id, item]));
        const policyById = new Map<string, EmployeeOvertimePolicy>(policies.map(item => [item.employeeId, item]));
        const missingPolicy = employees.find(employee => !policyById.has(employee.id));
        if (missingPolicy) throw new Error("Overtime bands were not returned for every employee. Try again.");
        const people: OvertimePerson[] = employees.map(employee => {
          const policy = policyById.get(employee.id)!;
          const unit = unitById.get(employee.assignedDepartmentId ?? "");
          const sub = unit ? subById.get(unit.subDepartmentId) : undefined;
          const department = sub ? departmentById.get(sub.departmentId) : undefined;
          return {
            ...employee,
            overtimeLevelId: policy.overtimeLevelId,
            overtimeLevelName: policy.overtimeLevelName,
            monthlyOvertimeQuota: policy.monthlyOvertimeQuota,
            policy,
            unit: {
              id: unit?.id ?? "",
              name: unit?.thirdDepartmentName ?? employee.assignedDepartmentName ?? "Unit not recorded",
              subDepartmentName: sub?.subDepartmentName ?? "Sub-department not recorded",
              departmentName: department?.departmentName ?? "Department not recorded",
            },
            departmentName: department?.departmentName ?? "Department not recorded",
            subDepartmentName: sub?.subDepartmentName ?? "Sub-department not recorded",
            unitName: unit?.thirdDepartmentName ?? employee.assignedDepartmentName ?? "Unit not recorded",
          };
        });
        setSnapshot({ catalog, people, departments, subDepartments, units });
      } catch (cause) {
        if (!cancelled) setLoadError(cause instanceof Error ? cause.message : "Could not load the overtime band report.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [requestedPeriod, reload]);

  const periodReady = Boolean(snapshot && (!requestedPeriod ||
    snapshot.catalog.period.slice(0, 10) === requestedPeriod));
  const departments = snapshot?.departments ?? [];
  const subDepartments = snapshot?.subDepartments ?? [];
  const units = snapshot?.units ?? [];
  const departmentById = useMemo(() => new Map(departments.map(item => [item.id, item])), [departments]);
  const subById = useMemo(() => new Map(subDepartments.map(item => [item.id, item])), [subDepartments]);
  const unitById = useMemo(() => new Map(units.map(item => [item.id, item])), [units]);
  const levels = snapshot?.catalog.levels ?? [];

  const visiblePeople = useMemo(() => (snapshot?.people ?? []).filter(person => {
    const unit = unitById.get(person.assignedDepartmentId ?? "");
    const sub = unit ? subById.get(unit.subDepartmentId) : undefined;
    if (filters.departmentId && sub?.departmentId !== filters.departmentId) return false;
    if (filters.unitId && person.assignedDepartmentId !== filters.unitId) return false;
    if (filters.levelId && String(person.policy.overtimeLevelId ?? "") !== filters.levelId) return false;
    if (filters.positionId && person.assignedPositionId !== filters.positionId) return false;
    if (filters.assignment === "assigned" && person.policy.overtimeLevelId == null) return false;
    if (filters.assignment === "unassigned" && person.policy.overtimeLevelId != null) return false;
    if (filters.status === "active" && !person.isActive) return false;
    if (filters.status === "inactive" && person.isActive) return false;
    const search = filters.search.trim().toLocaleLowerCase("en");
    if (search && ![
      person.firstName, person.lastName, person.personalCode, person.unit.name,
      person.unit.departmentName, person.unit.subDepartmentName, person.assignedPositionName,
      person.policy.overtimeLevelName,
    ].some(value => String(value ?? "").toLocaleLowerCase("en").includes(search))) return false;
    return true;
  }).sort((a, b) => a.unit.departmentName.localeCompare(b.unit.departmentName, "en")
    || a.unit.name.localeCompare(b.unit.name, "en")
    || a.lastName.localeCompare(b.lastName, "en")
    || a.firstName.localeCompare(b.firstName, "en")), [snapshot, filters, unitById, subById]);

  const assignedCount = visiblePeople.filter(person => person.policy.overtimeLevelId != null).length;
  const missingCount = visiblePeople.length - assignedCount;
  const levelCounts = useMemo(() => {
    const counts = new Map<number, number>(levels.map(level => [level.id, 0]));
    for (const person of visiblePeople) {
      const id = person.policy.overtimeLevelId;
      if (id != null) counts.set(id, (counts.get(id) ?? 0) + 1);
    }
    return counts;
  }, [levels, visiblePeople]);
  const totalForChart = visiblePeople.length;
  const drilldownPeople = useMemo(() => {
    if (!drilldown) return [];
    const search = drilldownSearch.trim().toLocaleLowerCase("en");
    if (!search) return drilldown.people;
    return drilldown.people.filter(person => [
      person.firstName, person.lastName, person.personalCode, person.nationalCode,
      person.departmentName, person.subDepartmentName, person.unitName,
      person.assignedPositionName, person.policy.overtimeLevelName,
    ].some(value => String(value ?? "").toLocaleLowerCase("en").includes(search)));
  }, [drilldown, drilldownSearch]);
  const departmentSummary = useMemo(() => {
    const groups = new Map<string, UnitSummaryRow>();
    const eligibleUnits = units.filter(unit => {
      const sub = subById.get(unit.subDepartmentId);
      return !filters.departmentId || sub?.departmentId === filters.departmentId;
    }).filter(unit => !filters.unitId || unit.id === filters.unitId);
    for (const unit of eligibleUnits) {
      const sub = subById.get(unit.subDepartmentId);
      const department = sub ? departmentById.get(sub.departmentId) : undefined;
      groups.set(unit.id, {
        id: unit.id, name: unit.thirdDepartmentName,
        subName: sub?.subDepartmentName ?? "Sub-department not recorded",
        departmentName: department?.departmentName ?? "Department not recorded",
        total: 0, assigned: 0, missing: 0, counts: new Map(),
      });
    }
    for (const person of visiblePeople) {
      const key = person.assignedDepartmentId || `missing:${person.id}`;
      let group = groups.get(key);
      if (!group) {
        group = {
          id: key, name: person.unit.name, subName: person.unit.subDepartmentName,
          departmentName: person.unit.departmentName, total: 0, assigned: 0, missing: 0, counts: new Map(),
        };
        groups.set(key, group);
      }
      group.total += 1;
      if (person.policy.overtimeLevelId == null) group.missing += 1;
      else {
        group.assigned += 1;
        group.counts.set(person.policy.overtimeLevelId, (group.counts.get(person.policy.overtimeLevelId) ?? 0) + 1);
      }
    }
    return [...groups.values()].filter(row =>
      filters.assignment === "all" ||
      (filters.assignment === "assigned" ? row.assigned > 0 : row.missing > 0)
    ).sort((a, b) => a.departmentName.localeCompare(b.departmentName, "en") || a.name.localeCompare(b.name, "en"));
  }, [units, subById, departmentById, filters.departmentId, filters.unitId, filters.assignment, visiblePeople]);
  const unitChart = useMemo(() => [...departmentSummary]
    .filter(row => row.total > 0)
    .sort((a, b) => b.total - a.total || a.name.localeCompare(b.name, "en"))
    .slice(0, 7), [departmentSummary]);

  const personColumns: Column<OvertimePerson>[] = [
    { key: "departmentName", label: "Department" },
    { key: "subDepartmentName", label: "Sub-department" },
    { key: "unitName", label: "Organisational unit" },
    { key: "firstName", label: "First name" },
    { key: "lastName", label: "Last name" },
    { key: "personalCode", label: "Employee number", align: "center" },
    { key: "assignedPositionName", label: "Position" },
    { key: "overtimeLevelName", label: "Overtime band", render: (_, person) => person.policy.overtimeLevelName
      ? person.policy.overtimeLevelName : <span className="font-semibold text-red-600">Not set</span> },
    { key: "monthlyOvertimeQuota", label: "Cap (hours)", align: "center", render: (_, person) =>
      person.policy.overtimeLevelId == null && person.policy.monthlyOvertimeQuota === 0
        ? "No cap (legacy)" : number(person.policy.monthlyOvertimeQuota) },
    { key: "isActive", label: "Status", align: "center", render: value => value ? "Active" : "Inactive" },
  ];
  function showPeople(title: string, people: OvertimePerson[], color = "#1F4E79", description = "") {
    setDrilldownSearch("");
    setDrilldown({ title, people, color, description: description || `${number(people.length)} employees in this group` });
  }
  function showLevelPeople(levelId: number | null) {
    if (levelId == null) {
      showPeople("Employees without an overtime band", visiblePeople.filter(person => person.policy.overtimeLevelId == null), UNASSIGNED_COLOR,
        "These employees have no overtime band for the reporting month.");
      return;
    }
    const level = levels.find(item => item.id === levelId);
    if (!level) return;
    showPeople(`Employees on “${level.name}”`,
      visiblePeople.filter(person => person.policy.overtimeLevelId === levelId),
      LEVEL_COLORS[levelId] ?? "#1F4E79",
      `Band ${level.name} · monthly cap ${number(level.hours)} hours`);
  }
  function showUnitPeople(unitId: string, levelId?: number | null) {
    const unit = departmentSummary.find(item => item.id === unitId);
    if (!unit) return;
    const unitPeople = visiblePeople.filter(person =>
      (person.assignedDepartmentId || `missing:${person.id}`) === unitId);
    if (levelId !== undefined) {
      const levelName = levelId == null ? "Not set" : levels.find(item => item.id === levelId)?.name ?? "";
      const color = levelId == null ? UNASSIGNED_COLOR : LEVEL_COLORS[levelId] ?? "#1F4E79";
      const people = unitPeople.filter(person => person.policy.overtimeLevelId === levelId);
      showPeople(`${unit.name} · ${levelName}`, people, color,
        `${unit.departmentName} / ${unit.subName} · ${number(people.length)} employees`);
      return;
    }
    showPeople(`Employees in “${unit.name}”`, unitPeople, "#1F4E79",
      `${unit.departmentName} / ${unit.subName} · All overtime bands`);
  }
  function update<K extends keyof Filters>(key: K, value: Filters[K]) {
    setFilters(previous => ({
      ...previous,
      [key]: value,
      ...(key === "departmentId" ? { unitId: "" } : {}),
    }));
  }
  async function exportReport() {
    if (!snapshot) return;
    await exportCsv(visiblePeople, departmentSummary, snapshot.catalog, levels, filters, {
      department: departments.find(item => item.id === filters.departmentId)?.departmentName ?? "All departments",
      unit: units.find(item => item.id === filters.unitId)?.thirdDepartmentName ?? "All units",
      level: levels.find(item => String(item.id) === filters.levelId)?.name ?? "All bands",
      position: snapshot.people.find(item => item.assignedPositionId === filters.positionId)?.assignedPositionName ?? "All positions",
    });
    toast.success(`Excel export ready for ${number(visiblePeople.length)} people.`);
  }
  function printReport() {
    if (typeof window !== "undefined") window.print();
  }
  // Sample-personnel generation intentionally disabled. The original
  // implementation remains in source history; no UI can request seeding.

  return (
    <div className="overtime-overview-print flex flex-col gap-6">
      <section className="ui-hero relative overflow-hidden rounded-[1.6rem] bg-gradient-to-l from-primary-950 via-primary-900 to-slate-900 px-6 py-7 text-white shadow-lg sm:px-8">
        <div aria-hidden="true" className="pointer-events-none absolute -left-16 -top-24 h-72 w-72 rounded-full border-[32px] border-primary-300/10" />
        <div className="relative flex flex-wrap items-end justify-between gap-6">
          <div>
            <span className="inline-flex items-center gap-2 rounded-full border border-primary-200/20 bg-white/10 px-3 py-1.5 text-xs font-bold text-primary-100">
              <span className="h-2 w-2 rounded-full bg-primary-300" /> HR report
            </span>
            <h1 className="mt-4 text-2xl font-black tracking-tight sm:text-3xl">Overtime band overview</h1>
            <p className="mt-2 max-w-2xl text-sm leading-7 text-slate-200">
              How overtime bands are spread across departments, units and employees.
              An overtime band is independent of the employee’s position.
            </p>
          </div>
          <div className="rounded-2xl border border-white/15 bg-white/10 px-5 py-4 text-right backdrop-blur-sm">
            <p className="text-xs font-semibold text-primary-100">Reporting month</p>
            <p className="mt-1 text-xl font-black">{snapshot ? periodLabel(snapshot.catalog) : "Loading"}</p>
          </div>
        </div>
      </section>

      <section aria-label="Report filters" className="rounded-2xl border border-slate-200 border-r-4 border-r-primary-700 bg-white p-5 shadow-sm sm:p-6 print-hide">
        <div className="mb-4 flex items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-black text-slate-800">Report filters</h2>
            <p className="mt-1 text-xs text-slate-500">Charts and the list update as you change the filters.</p>
          </div>
          {snapshot && <span className="rounded-full bg-slate-100 px-3 py-1.5 text-xs font-bold text-slate-600">
            {number(visiblePeople.length)} matching employees
          </span>}
        </div>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <JalaliMonthCalendar label="Reporting month" value={period ?? (snapshot ? {
            jy: catalogMonth(snapshot.catalog)[0], jm: catalogMonth(snapshot.catalog)[1],
          } : null)} disabled={loading}
            onChange={value => { setPeriod(value); setFilters(previous => ({ ...previous, unitId: "" })); }} />
          <label className="text-xs font-bold text-gray-600">Department
            <select value={filters.departmentId} disabled={loading} onChange={event => update("departmentId", event.target.value)}
              className="mt-2 block w-full rounded-xl border border-slate-200 bg-slate-50/70 p-3 text-sm font-normal text-slate-800 outline-none transition focus:border-primary-600 focus:ring-2 focus:ring-primary-600/10">
              <option value="">All departments</option>
              {departments.map(item => <option key={item.id} value={item.id}>{item.departmentName}</option>)}
            </select>
          </label>
          <label className="text-xs font-bold text-gray-600">Organisational unit
            <select value={filters.unitId} disabled={loading} onChange={event => update("unitId", event.target.value)}
              className="mt-2 block w-full rounded-xl border border-slate-200 bg-slate-50/70 p-3 text-sm font-normal text-slate-800 outline-none transition focus:border-primary-600 focus:ring-2 focus:ring-primary-600/10">
              <option value="">All units</option>
              {units.filter(unit => {
                const sub = subById.get(unit.subDepartmentId);
                return !filters.departmentId || sub?.departmentId === filters.departmentId;
              }).map(unit => <option key={unit.id} value={unit.id}>{unit.thirdDepartmentName}</option>)}
            </select>
          </label>
          <label className="text-xs font-bold text-gray-600">Overtime band
            <select value={filters.levelId} disabled={loading} onChange={event => update("levelId", event.target.value)}
              className="mt-2 block w-full rounded-xl border border-slate-200 bg-slate-50/70 p-3 text-sm font-normal text-slate-800 outline-none transition focus:border-primary-600 focus:ring-2 focus:ring-primary-600/10">
              <option value="">All bands</option>
              {levels.map(level => <option key={level.id} value={level.id}>{level.name} · {number(level.hours)} hours</option>)}
            </select>
          </label>
          <label className="text-xs font-bold text-gray-600">Position
            <select value={filters.positionId} disabled={loading} onChange={event => update("positionId", event.target.value)}
              className="mt-2 block w-full rounded-xl border border-slate-200 bg-slate-50/70 p-3 text-sm font-normal text-slate-800 outline-none transition focus:border-primary-600 focus:ring-2 focus:ring-primary-600/10">
              <option value="">All positions</option>
              {Array.from(new Map((snapshot?.people ?? []).map(person => [person.assignedPositionId, person.assignedPositionName || "Not recorded"])).entries())
                .filter(([id]) => id).sort((a, b) => a[1].localeCompare(b[1], "en"))
                .map(([id, name]) => <option key={id} value={id}>{name}</option>)}
            </select>
          </label>
          <label className="text-xs font-bold text-gray-600">Assignment status
            <select value={filters.assignment} disabled={loading} onChange={event => update("assignment", event.target.value as Filters["assignment"])}
              className="mt-2 block w-full rounded-xl border border-slate-200 bg-slate-50/70 p-3 text-sm font-normal text-slate-800 outline-none transition focus:border-primary-600 focus:ring-2 focus:ring-primary-600/10">
              <option value="all">All</option><option value="assigned">Set</option><option value="unassigned">Not set</option>
            </select>
          </label>
          <label className="text-xs font-bold text-gray-600">Employee status
            <select value={filters.status} disabled={loading} onChange={event => update("status", event.target.value as Filters["status"])}
              className="mt-2 block w-full rounded-xl border border-slate-200 bg-slate-50/70 p-3 text-sm font-normal text-slate-800 outline-none transition focus:border-primary-600 focus:ring-2 focus:ring-primary-600/10">
              <option value="all">All</option><option value="active">Active</option><option value="inactive">Inactive</option>
            </select>
          </label>
          <label className="text-xs font-bold text-gray-600">Search by name, number or unit
            <input value={filters.search} disabled={loading} onChange={event => update("search", event.target.value)}
              placeholder="Name, employee number or unit..." className="mt-2 block w-full rounded-xl border border-slate-200 bg-slate-50/70 p-3 text-sm font-normal text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-primary-600 focus:ring-2 focus:ring-primary-600/10" />
          </label>
        </div>
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
          <p className="text-sm font-semibold text-slate-600">
            {snapshot ? `Effective month: ${periodLabel(snapshot.catalog)}` : "Choose a reporting month."}
          </p>
          <div className="flex flex-wrap gap-2 print-hide">
            <MainButton variant="outline" size="sm" text="Clear filters" disabled={loading}
              onClick={() => setFilters({ ...EMPTY_FILTERS, status: "all" })} />
            <MainButton variant="outline" size="sm" text="Print / PDF" disabled={loading || !snapshot} onClick={printReport} />
            <MainButton size="sm" text="Excel export (XLSX)" disabled={loading || !snapshot} onClick={exportReport} />
          </div>
        </div>
      </section>

      {loadError ? <div role="alert" className="rounded-2xl bg-red-50 p-5 text-red-700">
        {loadError} <button type="button" className="mr-2 font-bold underline" onClick={() => setReload(value => value + 1)}>Try again</button>
      </div> : loading || !snapshot || !periodReady ? <div role="status" className="rounded-2xl border border-gray-200 bg-white py-16 text-center text-gray-500">
        {loading ? "Preparing the HR report..." : "Syncing the selected month..."}
      </div> : <>
        <dl className="grid grid-cols-2 gap-3 xl:grid-cols-4">
          {[
            { label: "Matching employees", value: visiblePeople.length, tint: "border-r-slate-500", text: "text-slate-800", icon: "P", people: visiblePeople, color: "#475569", title: "All matching employees" },
            { label: "With an overtime band", value: assignedCount, tint: "border-r-primary-600", text: "text-primary-800", icon: "✓", people: visiblePeople.filter(person => person.policy.overtimeLevelId != null), color: "#1F4E79", title: "Employees with an overtime band" },
            { label: "Band not set", value: missingCount, tint: "border-r-red-500", text: "text-red-700", icon: "!", people: visiblePeople.filter(person => person.policy.overtimeLevelId == null), color: UNASSIGNED_COLOR, title: "Employees without an overtime band" },
            { label: "Organisational units", value: new Set(visiblePeople.map(person => person.assignedDepartmentId).filter(Boolean)).size, tint: "border-r-violet-500", text: "text-violet-800", icon: "⌂", people: visiblePeople.filter(person => Boolean(person.assignedDepartmentId)), color: "#7C3AED", title: "Employees in matching units" },
          ].map(item => <button key={item.label} type="button" onClick={() => showPeople(item.title, item.people, item.color)}
            aria-label={`${item.label}: ${number(item.value)}. View employees`}
            className={`group flex cursor-pointer items-center justify-between rounded-2xl border border-slate-200 border-r-4 bg-white p-4 text-right shadow-sm transition duration-150 hover:-translate-y-0.5 hover:border-slate-300 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-600 sm:p-5 ${item.tint}`}>
            <span><span className="block text-xs font-semibold text-slate-500 sm:text-sm">{item.label}</span><span className={`mt-2 block text-2xl font-black tabular-nums sm:text-3xl ${item.text}`}>{number(item.value)}</span><span className="mt-1 block text-xs font-bold text-primary-700 opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100">View employees</span></span>
            <span aria-hidden="true" className={`grid h-11 w-11 place-items-center rounded-2xl bg-slate-50 text-lg font-black ${item.text}`}>{item.icon}</span>
          </button>)}
        </dl>

        <section className="grid gap-4 xl:grid-cols-[minmax(340px,0.84fr)_minmax(0,1.6fr)]" aria-label="Band distribution charts">
          <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
            <header className="flex items-start justify-between gap-4">
              <div><h2 className="text-base font-black text-slate-800">Share by band</h2><p className="mt-1 text-xs text-slate-500">Band mix among matching employees</p></div>
            </header>
            <div className="mt-5 flex flex-col items-center gap-5 sm:flex-row sm:justify-center xl:flex-col 2xl:flex-row">
              <div className="relative h-44 w-44 shrink-0" role="img" aria-label={`Overtime band split across ${number(totalForChart)} employees`}>
                <svg viewBox="0 0 120 120" className="h-full w-full -rotate-90">
                  <circle cx="60" cy="60" r="44" fill="none" stroke="#E2E8F0" strokeWidth="13" />
                  {(() => {
                    const circumference = 2 * Math.PI * 44;
                    let offset = 0;
                    const slices = [
                      ...levels.map(level => ({ key: level.id, value: levelCounts.get(level.id) ?? 0, color: LEVEL_COLORS[level.id] ?? "#1F4E79" })),
                      { key: -1, value: missingCount, color: UNASSIGNED_COLOR },
                    ];
                    return slices.filter(slice => slice.value > 0).map(slice => {
                      const length = totalForChart ? circumference * slice.value / totalForChart : 0;
                      const slicePeople = slice.key === -1
                        ? visiblePeople.filter(person => person.policy.overtimeLevelId == null)
                        : visiblePeople.filter(person => person.policy.overtimeLevelId === slice.key);
                      const label = slice.key === -1 ? "Not set" : levels.find(level => level.id === slice.key)?.name ?? "";
                      const node = <circle key={slice.key} cx="60" cy="60" r="44" fill="none" stroke={slice.color}
                        strokeWidth="13" strokeDasharray={`${Math.max(0, length - 1.4)} ${circumference - Math.max(0, length - 1.4)}`}
                        strokeDashoffset={-offset} strokeLinecap="round" role="button" tabIndex={0}
                        aria-label={`${label}: ${number(slice.value)} employees. View the list`}
                        className="cursor-pointer transition-[stroke-width,opacity] hover:opacity-80 focus-visible:outline-none focus-visible:opacity-80"
                        onClick={() => showLevelPeople(slice.key === -1 ? null : slice.key)}
                        onKeyDown={event => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); showLevelPeople(slice.key === -1 ? null : slice.key); } }} />;
                      offset += length;
                      return node;
                    });
                  })()}
                </svg>
                <button type="button" onClick={() => showPeople("All employees matching this report", visiblePeople, "#1F4E79")}
                  aria-label={`All matching employees: ${number(totalForChart)} people. View the list`}
                  className="absolute inset-0 grid cursor-pointer place-content-center rounded-full text-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary-700">
                  <strong className="text-2xl font-black tabular-nums text-slate-800">{number(totalForChart)}</strong>
                  <span className="mt-0.5 text-xs font-semibold text-slate-500">Employees</span>
                </button>
              </div>
              <div className="grid w-full grid-cols-2 gap-x-3 gap-y-2.5 sm:grid-cols-1">
                {levels.map(level => {
                  const count = levelCounts.get(level.id) ?? 0;
                  return <button key={level.id} type="button" onClick={() => showLevelPeople(level.id)}
                    aria-label={`${level.name}: ${number(count)} employees. View the list`}
                    className="group flex min-w-0 cursor-pointer items-center gap-2 rounded-lg px-1 py-1 text-right transition-colors hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-600">
                    <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: LEVEL_COLORS[level.id] ?? "#1F4E79" }} />
                    <span className="min-w-0 flex-1 truncate text-xs font-semibold text-slate-600 group-hover:text-slate-900">{level.name}</span>
                    <span className="text-xs font-black tabular-nums text-slate-800">{number(count)}</span>
                  </button>;
                })}
                {missingCount > 0 && <button type="button" onClick={() => showLevelPeople(null)}
                  aria-label={`Not set: ${number(missingCount)} employees. View the list`}
                  className="flex min-w-0 cursor-pointer items-center gap-2 rounded-lg px-1 py-1 text-right transition-colors hover:bg-red-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-600">
                  <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-red-600" />
                  <span className="min-w-0 flex-1 truncate text-xs font-semibold text-red-700">Not set</span>
                  <span className="text-xs font-black tabular-nums text-red-700">{number(missingCount)}</span>
                </button>}
              </div>
            </div>
          </article>

          <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
            <header className="flex flex-wrap items-start justify-between gap-4">
              <div><h2 className="text-base font-black text-slate-800">Band mix by unit</h2>
                <p className="mt-1 text-xs text-slate-500">Each band’s share in the units with the most matching employees</p></div>
              <div className="flex flex-wrap gap-x-1 gap-y-1">
                {levels.map(level => <button key={level.id} type="button" onClick={() => showLevelPeople(level.id)}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-2 py-1 text-xs font-semibold text-slate-600 transition-colors hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-600">
                  <span className="h-2 w-2 rounded-full" style={{ backgroundColor: LEVEL_COLORS[level.id] ?? "#1F4E79" }} />{level.name}
                </button>)}
                {missingCount > 0 && <button type="button" onClick={() => showLevelPeople(null)} className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-2 py-1 text-xs font-semibold text-red-700 hover:bg-red-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-600"><span className="h-2 w-2 rounded-full bg-red-600" />Not set</button>}
              </div>
            </header>
            {unitChart.length ? <div className="mt-5 space-y-4">
              {unitChart.map(row => <div key={row.id} className="grid gap-1.5 sm:grid-cols-[minmax(130px,0.75fr)_minmax(0,2fr)_3.5rem] sm:items-center sm:gap-3">
                <button type="button" onClick={() => showUnitPeople(row.id)}
                  aria-label={`${row.name}: View every employee in this unit`}
                  className="min-w-0 cursor-pointer rounded-md text-right focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-600">
                  <p className="truncate text-xs font-bold text-slate-700" title={row.name}>{row.name}</p>
                  <p className="truncate text-xs text-slate-500" title={`${row.departmentName} / ${row.subName}`}>{row.departmentName} / {row.subName}</p>
                </button>
                <div className="flex h-5 min-w-0 overflow-hidden rounded-full bg-slate-100">
                  {levels.map(level => {
                    const count = row.counts.get(level.id) ?? 0;
                    return count ? <button type="button" key={level.id} title={`${level.name}: ${number(count)}. View employees`}
                      aria-label={`${row.name} · ${level.name}: ${number(count)} employees`}
                      onClick={() => showUnitPeople(row.id, level.id)}
                      className="h-full cursor-pointer transition-[filter] hover:brightness-110 focus-visible:z-10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-slate-900"
                      style={{ width: `${count / row.total * 100}%`, backgroundColor: LEVEL_COLORS[level.id] ?? "#1F4E79" }} /> : null;
                  })}
                  {row.missing > 0 && <button type="button" title={`Not set: ${number(row.missing)}. View employees`}
                    aria-label={`${row.name} · no overtime band: ${number(row.missing)} employees`}
                    onClick={() => showUnitPeople(row.id, null)}
                    className="h-full cursor-pointer hover:brightness-110 focus-visible:z-10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-slate-900"
                    style={{ width: `${row.missing / row.total * 100}%`, backgroundColor: UNASSIGNED_COLOR }} />}
                </div>
                <button type="button" onClick={() => showUnitPeople(row.id)}
                  aria-label={`${row.name}: ${number(row.total)} employees. View the list`}
                  className="cursor-pointer rounded-md text-left text-xs font-black tabular-nums text-slate-600 hover:text-primary-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-600">{number(row.total)}</button>
              </div>)}
            </div> : <p className="mt-6 rounded-xl bg-slate-50 p-4 text-sm text-slate-500">No unit has employees matching these filters.</p>}
            {departmentSummary.length > unitChart.length && <p className="mt-4 border-t border-slate-100 pt-3 text-xs leading-5 text-slate-400">The chart shows the {number(unitChart.length)} busiest units. The full unit list is in the Excel export.</p>}
          </article>
        </section>

        <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm" aria-label="Full employee list">
          <header className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-gradient-to-l from-primary-50 via-white to-white px-5 py-5 sm:px-6">
            <div>
              <h2 className="text-base font-black text-slate-800">Full employee list</h2>
              <p className="mt-1 text-xs leading-5 text-slate-500">Every matching row is listed here. Scroll to review people. Position and overtime band are independent.</p>
            </div>
            <span className="rounded-xl bg-primary-50 px-3 py-2 text-sm font-black tabular-nums text-primary-800">{number(visiblePeople.length)} people</span>
          </header>
          {visiblePeople.length === 0 ? <p className="p-8 text-center text-sm text-slate-500">No employees match the selected filters.</p> : <div className="overtime-overview-people-scroll max-h-[72vh] overflow-auto overscroll-contain">
            <table className="w-full min-w-[920px] border-separate border-spacing-0 text-right text-sm">
              <thead className="sticky top-0 z-10 bg-slate-100/95 text-xs font-bold text-slate-600 backdrop-blur">
                <tr>
                  {personColumns.map(column => <th key={column.key} scope="col" className="whitespace-nowrap border-b border-slate-200 px-3 py-3.5 first:pr-5 last:pl-5">{column.label}</th>)}
                </tr>
              </thead>
              <tbody>{visiblePeople.map((person,index) => {
                const level = levels.find(item => item.id === person.policy.overtimeLevelId);
                return <tr key={person.id} className={`transition-colors hover:bg-primary-50/60 ${index % 2 ? "bg-slate-50/65" : "bg-white"}`}>
                  <td className="whitespace-nowrap border-b border-slate-100 px-3 py-3.5 pr-5 text-xs font-semibold text-slate-600">{person.departmentName}</td>
                  <td className="whitespace-nowrap border-b border-slate-100 px-3 py-3.5 text-xs text-slate-600">{person.subDepartmentName}</td>
                  <td className="whitespace-nowrap border-b border-slate-100 px-3 py-3.5 text-xs text-slate-600">{person.unitName}</td>
                  <td className="whitespace-nowrap border-b border-slate-100 px-3 py-3.5 font-bold text-slate-800">{person.firstName}</td>
                  <td className="whitespace-nowrap border-b border-slate-100 px-3 py-3.5 font-bold text-slate-800">{person.lastName}</td>
                  <td className="whitespace-nowrap border-b border-slate-100 px-3 py-3.5 text-center font-mono text-xs text-slate-600">{String(person.personalCode)}</td>
                  <td className="whitespace-nowrap border-b border-slate-100 px-3 py-3.5 text-xs text-slate-600">{person.assignedPositionName || "Not recorded"}</td>
                  <td className="whitespace-nowrap border-b border-slate-100 px-3 py-3.5">
                    {level ? <span className="inline-flex items-center gap-2 rounded-full px-2.5 py-1 text-xs font-bold"
                      style={{ color: LEVEL_COLORS[level.id] ?? "#1F4E79", backgroundColor: `${LEVEL_COLORS[level.id] ?? "#1F4E79"}12` }}>
                      <span className="h-2 w-2 rounded-full" style={{ backgroundColor: LEVEL_COLORS[level.id] ?? "#1F4E79" }} />{level.name}
                    </span> : <span className="inline-flex items-center rounded-full bg-red-50 px-2.5 py-1 text-xs font-bold text-red-700">Not set</span>}
                  </td>
                  <td className="whitespace-nowrap border-b border-slate-100 px-3 py-3.5 text-center">
                    <span className="rounded-lg bg-violet-50 px-2.5 py-1 font-bold tabular-nums text-violet-800">
                      {person.policy.overtimeLevelId == null && person.policy.monthlyOvertimeQuota === 0 ? "No cap" : number(person.policy.monthlyOvertimeQuota)}
                    </span>
                  </td>
                  <td className="whitespace-nowrap border-b border-slate-100 px-3 py-3.5 pl-5">
                    <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-bold ${person.isActive ? "bg-emerald-50 text-emerald-800" : "bg-slate-100 text-slate-600"}`}>
                      <span className={`h-1.5 w-1.5 rounded-full ${person.isActive ? "bg-emerald-500" : "bg-slate-400"}`} />{person.isActive ? "Active" : "Inactive"}
                    </span>
                  </td>
                </tr>;
              })}</tbody>
            </table>
          </div>}
        </section>
        <p className="text-xs leading-6 text-gray-400">
          Effective month: {periodLabel(snapshot.catalog)}. Excel and print include only the rows matching the current filters. Historical request hours are not changed by this report.
        </p>
      </>}
      <Modal open={drilldown !== null} onClose={() => setDrilldown(null)} title={drilldown?.title} size="lg"
        footer={<ExcelExportButton rows={drilldown?.people ?? []} kind="employee" filename={`hr-overview-${drilldown?.title ?? "selected"}`} />}>
        {drilldown && <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3">
            <div className="flex items-center gap-2">
              <span className="h-3 w-3 rounded-full" style={{ backgroundColor: drilldown.color }} />
              <p className="text-sm font-semibold text-slate-600">{drilldown.description}</p>
            </div>
            <span className="rounded-full bg-white px-3 py-1.5 text-xs font-black tabular-nums text-slate-700">{number(drilldownPeople.length)} people</span>
          </div>
          <label className="block text-xs font-bold text-slate-600">
            Search this list
            <input value={drilldownSearch} onChange={event => setDrilldownSearch(event.target.value)}
              placeholder="Name, employee number, department or unit..."
              className="mt-2 block w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-normal text-slate-800 outline-none focus:border-primary-600 focus:ring-2 focus:ring-primary-600/10" />
          </label>
          {drilldownPeople.length === 0 ? <p className="rounded-xl bg-slate-50 p-8 text-center text-sm text-slate-500">
            {drilldown.people.length ? "No one matches that search." : "There are no employees in this group."}
          </p> : <div className="max-h-[55vh] overflow-auto rounded-xl border border-slate-200">
            <table className="w-full min-w-[820px] border-separate border-spacing-0 text-right text-sm">
              <thead className="sticky top-0 z-10 bg-slate-100 text-xs font-bold text-slate-600">
                <tr>{["Department", "Sub-department", "Organisational unit", "First name", "Last name", "Employee number", "Position", "Overtime band", "Hour cap", "Status"].map(label =>
                  <th key={label} scope="col" className="whitespace-nowrap border-b border-slate-200 px-3 py-3 first:pr-4 last:pl-4">{label}</th>)}</tr>
              </thead>
              <tbody>{drilldownPeople.map((person, index) => {
                const level = levels.find(item => item.id === person.policy.overtimeLevelId);
                const color = level ? LEVEL_COLORS[level.id] ?? "#1F4E79" : UNASSIGNED_COLOR;
                return <tr key={person.id} className={index % 2 ? "bg-slate-50/70" : "bg-white"}>
                  <td className="whitespace-nowrap border-b border-slate-100 px-3 py-3 text-xs text-slate-600">{person.departmentName}</td>
                  <td className="whitespace-nowrap border-b border-slate-100 px-3 py-3 text-xs text-slate-600">{person.subDepartmentName}</td>
                  <td className="whitespace-nowrap border-b border-slate-100 px-3 py-3 text-xs text-slate-600">{person.unitName}</td>
                  <td className="whitespace-nowrap border-b border-slate-100 px-3 py-3 font-bold text-slate-800">{person.firstName}</td>
                  <td className="whitespace-nowrap border-b border-slate-100 px-3 py-3 font-bold text-slate-800">{person.lastName}</td>
                  <td className="whitespace-nowrap border-b border-slate-100 px-3 py-3 text-center font-mono text-xs text-slate-600">{String(person.personalCode)}</td>
                  <td className="whitespace-nowrap border-b border-slate-100 px-3 py-3 text-xs text-slate-600">{person.assignedPositionName || "Not recorded"}</td>
                  <td className="whitespace-nowrap border-b border-slate-100 px-3 py-3">
                    <span className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-bold"
                      style={{ color, backgroundColor: `${color}12` }}>
                      <span className="h-2 w-2 rounded-full" style={{ backgroundColor: color }} />
                      {level?.name ?? "Not set"}
                    </span>
                  </td>
                  <td className="whitespace-nowrap border-b border-slate-100 px-3 py-3 text-center font-bold tabular-nums text-violet-800">
                    {person.policy.overtimeLevelId == null && person.policy.monthlyOvertimeQuota === 0 ? "No cap" : number(person.policy.monthlyOvertimeQuota)}
                  </td>
                  <td className="whitespace-nowrap border-b border-slate-100 px-3 py-3 text-xs text-slate-600">{person.isActive ? "Active" : "Inactive"}</td>
                </tr>;
              })}</tbody>
            </table>
          </div>}
        </div>}
      </Modal>
    </div>
  );
}
