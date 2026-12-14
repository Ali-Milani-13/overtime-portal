"use client";

import { ChangeEvent, useEffect, useRef, useState } from "react";
import * as XLSX from "xlsx";
import DataTable, { type Column } from "@/components/data-table";
import PageHeader from "@/components/page-header";
import MainButton from "@/components/button";
import Icon from "@/components/ui/icon";
import { useToast } from "@/components/ui/toast";
import { api } from "@/libs/api/services";
import {
  unwrapPage,
  type CreateEmployeePayload,
  type Employee,
  type Position,
  type ThirdDepartment,
} from "@/libs/api/types";
import { generateEmployeeImportTemplate } from "@/libs/excel/template-generator";
import {
  excelDateToIso, isEmptyImportRow, mapExcelToImportRow,
  normalizePersonnelText, persianDigitsToAscii, personnelEnumValue, personnelSheetScore, validateImportRow,
} from "@/libs/excelMapping";
import type { EmployeeImportRow } from "@/types/Overtime.type";

interface ImportResult {
  added: number;
  failed: number;
  messages: string[];
}

export default function ImportPage() {
  const toast = useToast();
  const inputRef = useRef<HTMLInputElement>(null);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [positions, setPositions] = useState<Position[]>([]);
  const [departments, setDepartments] = useState<ThirdDepartment[]>([]);
  const [baseLoading, setBaseLoading] = useState(true);
  const [rows, setRows] = useState<EmployeeImportRow[]>([]);
  const [fileName, setFileName] = useState("");
  const [sheetName, setSheetName] = useState("");
  const [processed, setProcessed] = useState(0);
  const [generatingTemplate, setGeneratingTemplate] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<ImportResult | null>(null);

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
        setBaseLoading(false);
      })
      .catch((cause: Error) => {
        if (!cancelled) toast.error(cause.message || "Reference data could not be loaded from the server");
        setBaseLoading(false);
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ---------- Dynamic template with dropdown lists (R2.3) ----------
  const handleDownloadTemplate = async () => {
    if (positions.length === 0 || departments.length === 0) {
      toast.error("Add posts and units under Reference data before building the template");
      return;
    }
    setGeneratingTemplate(true);
    try {
      await generateEmployeeImportTemplate({
        positions: positions.map((position) => position.positionName.trim()),
        departments: departments.map((department) => department.thirdDepartmentName.trim()),
      });
      toast.success("The Excel template, including dropdown lists, has been downloaded");
    } catch (cause) {
      toast.error(cause instanceof Error ? cause.message : "The template could not be built");
    } finally {
      setGeneratingTemplate(false);
    }
  };

  // ---------- Read the file and validate it ----------
  const handleFile = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setResult(null);
    setFileName(file.name);

    const reader = new FileReader();
    reader.onload = (loadEvent) => {
      const data = loadEvent.target?.result;
      if (!data) return;
      try {
        const workbook = XLSX.read(data, { type: "array" });
        const candidateSheets = workbook.SheetNames.map((name) => {
          const sheet = workbook.Sheets[name];
          const firstRow = XLSX.utils.sheet_to_json<unknown[]>(sheet, { header: 1, range: 0, blankrows: false })[0] || [];
          return { name, sheet, score: personnelSheetScore(firstRow.map(String)) };
        }).sort((a, b) => b.score - a.score);
        const selected = candidateSheets[0];
        if (!selected || selected.score < 4) throw new Error("The file does not contain the expected employee columns");
        setSheetName(selected.name);
        const json = XLSX.utils.sheet_to_json<Record<string, unknown>>(selected.sheet, {
          defval: "", raw: false, blankrows: false,
        });
        const mapped = json.map((record, index) => {
          const data = mapExcelToImportRow(record, index);
          // SheetJS exposes the actual zero-based Excel row index here.
          const actualRow = (record as Record<string, unknown> & { __rowNum__?: number }).__rowNum__;
          if (typeof actualRow === "number") data.rowNumber = actualRow + 1;
          return data;
        }).filter((row) => !isEmptyImportRow(row.data));

        const validPositions = new Set(positions.map((position) => normalizePersonnelText(position.positionName)));
        const validDepartments = new Set(
          departments.map((department) => normalizePersonnelText(department.thirdDepartmentName))
        );
        const existingIds = new Set(employees.map((employee) => employee.nationalCode));

        const seenIds = new Set<string>();
        mapped.forEach((row) => {
          row.errors = validateImportRow(row, {
            validPositions,
            validDepartments,
            existingNationalIds: existingIds,
          });
          if (row.data.nationalId) {
            if (seenIds.has(row.data.nationalId)) {
              row.errors.push("This employee reference is duplicated in the file");
            } else {
              seenIds.add(row.data.nationalId);
            }
          }
        });

        setRows(mapped);
        if (mapped.length === 0) {
          toast.error("The file is empty, or its columns do not match the template");
        }
      } catch (cause) {
        setRows([]);
        toast.error(cause instanceof Error ? cause.message : "The file could not be read");
      }
    };
    reader.readAsArrayBuffer(file);
    event.target.value = "";
  };

  // ---------- Final save ----------
  const handleSubmit = async () => {
    const submittable = rows.filter((row) => row.errors.length === 0);
    if (submittable.length === 0) return;
    if (positions.length === 0 || departments.length === 0) {
      toast.error("Posts or units have not been set up in Meridian");
      return;
    }

    setSubmitting(true);
    setProcessed(0);
    const positionMap = new Map(
      positions.map((position) => [normalizePersonnelText(position.positionName), position.id])
    );
    const departmentMap = new Map(
      departments.map((department) => [normalizePersonnelText(department.thirdDepartmentName), department.id])
    );

    let added = 0;
    let failed = 0;
    const messages: string[] = [];

    for (const row of submittable) {
      const birthDate = excelDateToIso(row.data.birthDate)!;
      const hireDate = excelDateToIso(row.data.hireDate)!;
      const birthParts = persianDigitsToAscii(row.data.birthDate).replace(/[^\d]+/g, "/").split("/").map(Number);
      const safeInt = (text: string, fallback: number) => text.trim() === "" ? fallback : Number(text);
      const option = (field: string, text: string, fallback: number) => personnelEnumValue(field, text) ?? fallback;


      const payload: CreateEmployeePayload = {
        firstName: row.data.firstName,
        lastName: row.data.lastName,
        nationalCode: row.data.nationalId,
        personalCode: Number(row.data.personnelCode),
        mobile: row.data.phone,
        gender: normalizePersonnelText(row.data.gender).toLowerCase() === "female" ? 1 : 0,
        birthDate,
        birthMonth: birthParts.length === 3 ? birthParts[1] - 1 : 0,
        birthYear: birthParts.length === 3 ? birthParts[0] : 0,
        childrenCount: safeInt(row.data.childrenCount, 0),
        emolymentStatus: 0, // workflow status; workbook employment type is separate
        employmentType: row.data.employmentType || null,
        educationLevel: option("educationLevel", row.data.educationLevel, 0),
        officialRank: option("officialRank", row.data.officialRank, 0),
        maritalStatus: option("maritalStatus", row.data.maritalStatus, 0),
        positionLevel: option("positionLevel", row.data.positionLevel, 1),
        veteranStatus: row.data.veteranStatus ? personnelEnumValue("veteranStatus", row.data.veteranStatus) : null,
        veteranRelation: row.data.veteranRelation ? personnelEnumValue("veteranRelation", row.data.veteranRelation) : null,
        hireDate,
        overtimeHourlyRate: safeInt(row.data.overtimeHourlyRate, 0),
        monthlyOvertimeQuota: safeInt(row.data.monthlyOvertimeQuota, 60),
        workLocation: row.data.workLocation || null,
        assignedPositionId: positionMap.get(normalizePersonnelText(row.data.assignedPosition)) ?? "",
        officialPositionId: positionMap.get(normalizePersonnelText(row.data.officialPosition)) ?? "",
        assignedDepartmentId: row.data.assignedDepartment
          ? departmentMap.get(normalizePersonnelText(row.data.assignedDepartment)) ?? null : null,
        officialDepartmentId: departmentMap.get(normalizePersonnelText(row.data.officialDepartment)) ?? "",
      };

      try {
        await api.employees.create(payload);
        added += 1;
      } catch (cause) {
        failed += 1;
        messages.push(`Row ${row.rowNumber}: ${cause instanceof Error ? cause.message : "could not be saved"}`);
      }
      setProcessed(added + failed);
    }

    setSubmitting(false);
    setResult({ added, failed, messages });
    setRows([]);
    setFileName("");
    if (failed) toast.error(`${failed.toLocaleString("en-GB")} records were not saved. Review the details below`);
    else toast.success(`${added.toLocaleString("en-GB")} new employees were saved`);

    // Refresh the list so the next import does not create duplicates
    api.employees
      .getAll()
      .then((refreshed) => setEmployees(unwrapPage(refreshed)))
      .catch(() => undefined);
  };

  const validRows = rows.filter((row) => row.errors.length === 0);
  const invalidCount = rows.length - validRows.length;

  const columns: Column<EmployeeImportRow>[] = [
    { key: "rowNumber", label: "File row", align: "center" },
    { key: "firstName", label: "First name", render: (_value, row) => row.data.firstName || "-" },
    { key: "lastName", label: "Last name", render: (_value, row) => row.data.lastName || "-" },
    {
      key: "nationalId",
      label: "Employee reference",
      align: "center",
      render: (_value, row) => <span dir="ltr">{row.data.nationalId || "-"}</span>,
    },
    {
      key: "personnelCode",
      label: "Employee number",
      align: "center",
      render: (_value, row) => <span dir="ltr">{row.data.personnelCode || "-"}</span>,
    },
    { key: "assignedPosition", label: "Assigned post", render: (_value, row) => row.data.assignedPosition || "-" },
    { key: "officialPosition", label: "Official post", render: (_value, row) => row.data.officialPosition || "-" },
    { key: "assignedDepartment", label: "Assigned unit (optional)", render: (_value, row) => row.data.assignedDepartment || "-" },
    { key: "officialDepartment", label: "Official unit", render: (_value, row) => row.data.officialDepartment || "-" },
    {
      key: "phone",
      label: "Phone",
      align: "center",
      render: (_value, row) => <span dir="ltr">{row.data.phone || "-"}</span>,
    },
    { key: "errors", label: "Why it was rejected", render: (_value, row) => (
      <span className="text-xs text-red-700">{row.errors.join("; ") || "-"}</span>
    ) },
    {
      key: "status",
      label: "Status",
      align: "center",
      render: (_value, row) =>
        row.errors.length > 0 ? (
          <span
            className="inline-flex items-center gap-1 text-xs font-bold text-red-600"
            title={row.errors.join("; ")}
          >
            <Icon name="close" className="h-4 w-4" />
            Invalid
          </span>
        ) : (
          <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-600">
            <Icon name="approve" className="h-4 w-4" />
            Valid
          </span>
        ),
    },
  ];

  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        title="Import employees"
        subtitle="Sheet1 and Sheet2 of the personnel workbook, with a preview and validation"
      >
        <MainButton
          variant="outline"
          text={
            <>
              <Icon name="download" className="h-4 w-4" />
              {generatingTemplate ? "Building..." : "Download Excel template"}
            </>
          }
          onClick={handleDownloadTemplate}
          disabled={generatingTemplate || baseLoading}
        />
      </PageHeader>

      {result && (
        <div className="flex items-start gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-6">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-emerald-600">
            <Icon name="approve" className="h-5 w-5" />
          </span>
          <div>
            <p className="font-bold text-emerald-800">Import result</p>
            <p className="mt-1 text-sm text-emerald-700">
              {result.added.toLocaleString("en-GB")} people were added.
              {result.failed > 0 && ` ${result.failed.toLocaleString("en-GB")} could not be saved.`}
            </p>
            {result.messages.length > 0 && <div className="mt-3 max-h-44 overflow-auto text-sm text-red-700">
              {result.messages.map((message, index) => <p key={index}>{message}</p>)}
            </div>}
          </div>
        </div>
      )}

      <div className="rounded-2xl border border-primary/20 bg-primary/5 p-6">
        <h2 className="mb-3 text-sm font-black text-primary">Before you start</h2>
        <ul className="grid gap-2 text-sm leading-7 text-gray-600 md:grid-cols-2">
          <li>Post and unit columns must match Reference data. <b>The assigned unit is optional.</b></li>
          <li>Employee reference: 4–20 letters or digits. Phone is optional.</li>
          <li>A duplicate employee reference, in the file or already on record, is not imported.</li>
          <li>Date of birth and start date are required. Missing values are shown as errors you can review. Phone may be left blank.</li>
        </ul>
      </div>

      <div className="rounded-2xl border-2 border-dashed border-gray-300 bg-white p-10 text-center transition-colors hover:border-primary/50 hover:bg-primary/5">
        <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-primary/10 text-primary">
          <svg className="h-8 w-8" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" />
          </svg>
        </div>
        <h3 className="text-lg font-bold text-gray-900">Upload the employee file</h3>
        <p className="mt-1 text-sm text-gray-500">Choose the personnel workbook (Sheet1 or Sheet2) or the template generated by Meridian (.xlsx)</p>

        <div className="mt-8 flex flex-col items-center gap-4">
          <input type="file" hidden ref={inputRef} onChange={handleFile} accept=".xlsx,.xls" />
          <MainButton
            text="Choose a file"
            onClick={() => inputRef.current?.click()}
            disabled={submitting}
          />
          {fileName && (
            <span className="rounded-full border border-primary/20 bg-primary/10 px-4 py-1.5 text-sm font-bold text-primary">
              {fileName}{sheetName ? ` — ${sheetName}` : ""}
            </span>
          )}
        </div>
      </div>

      {rows.length > 0 && (
        <div className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-100 bg-gray-50/50 px-6 py-4">
            <div className="flex flex-wrap items-center gap-3">
              <h3 className="font-bold text-gray-800">Preview</h3>
              <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-700">
                {validRows.length.toLocaleString("en-GB")} valid rows
              </span>
              {invalidCount > 0 && (
                <span className="rounded-full bg-red-50 px-3 py-1 text-xs font-bold text-red-700">
                  {invalidCount.toLocaleString("en-GB")} invalid rows
                </span>
              )}
            </div>
          </div>
          <div className="p-6">
            <DataTable
              columns={columns}
              data={rows}
              getRowId={(row) => String(row.rowNumber)}
              rowClassName={(row) => (row.errors.length > 0 ? "bg-red-50/60" : "")}
              emptyText="There are no rows to show"
              pageSize={20}
            />
          </div>
          <div className="flex justify-end border-t border-gray-100 px-6 py-4">
            <MainButton
              text={submitting ? `Saving ${processed.toLocaleString("en-GB")} of ${validRows.length.toLocaleString("en-GB")}...` : "Confirm and save"}
              onClick={handleSubmit}
              disabled={validRows.length === 0 || submitting}
            />
          </div>
        </div>
      )}
    </div>
  );
}
