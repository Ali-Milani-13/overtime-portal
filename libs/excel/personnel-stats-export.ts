// Personnel statistics export, matching the 24-column Sheet1 layout.
// One sheet, columns in the same order as the reference workbook.
// Values come from the existing Employee response. No new API is required.

import ExcelJS from "exceljs";
import { triggerBlobDownload } from "@/libs/utils/download";
import type { Employee } from "@/libs/api/types";
import {
  EDUCATION_LEVEL_OPTIONS,
  EMPLOYMENT_STATUS_OPTIONS,
  GENDER_OPTIONS,
  MARITAL_STATUS_OPTIONS,
  OFFICIAL_RANK_OPTIONS,
  POSITION_LEVEL_OPTIONS,
  VETERAN_RELATION_OPTIONS,
  VETERAN_STATUS_OPTIONS,
  labelFor,
} from "@/libs/enums/employee-labels";
import { currentJalali, formatJalali } from "@/libs/utils/jalali";

export interface PersonnelStatsFilterNote {
  label: string;
  value: string;
}

export const AGE_BRACKETS = [
  { value: "under30", label: "Under 30", min: 0, max: 29 },
  { value: "30to40", label: "30 to 39", min: 30, max: 39 },
  { value: "40to50", label: "40 to 49", min: 40, max: 49 },
  { value: "over50", label: "50 and over", min: 50, max: 200 },
] as const;

/** Age from the civil year of birth. An implausible year returns null. */
export function ageOf(employee: Employee): number | null {
  const year = employee.birthYear;
  const currentYear = currentJalali().jy;
  if (!year || year < 1300 || year > currentYear) return null;
  return currentYear - year;
}

/**
 * Column order is fixed. Headers are the English names for this workbook.
 * Trailing spaces from the old reference file are not preserved.
 * Keep the order stable so downstream tools can still read the sheet by column.
 */
export const PERSONNEL_TEMPLATE_HEADERS = [
  "Row",
  "Employee number",
  "Employee reference",
  "First name",
  "Last name",
  "Phone",
  "Gender",
  "Date of birth",
  "Children",
  "Employment status",
  "Education",
  "Official rank",
  "Marital status",
  "Post level",
  "Service recognition",
  "Family relationship",
  "Start date",
  "Assigned post",
  "Official post",
  "Assigned unit",
  "Official unit",
  "Place of work",
  "Hourly overtime rate (EUR)",
  "Monthly overtime hours",
] as const;

type ExcelField = string | number;
const displayText = (value: string | null | undefined): string =>
  value?.trim() || "";

const displayNumber = (value: number | null | undefined): ExcelField =>
  typeof value === "number" && Number.isFinite(value) ? value : "";

/** Keep codes as text so Excel does not drop leading zeros. */
const displayCode = (value: number | string | null | undefined): string =>
  value == null || value === "" ? "" : String(value);

/** Each EmployeeResponseDto becomes a row matching the supplied 24-column Sheet1. */
export function personnelTemplateRow(employee: Employee, index: number): ExcelField[] {
  return [
    index + 1,                                                        // A - row
    displayCode(employee.personalCode).padStart(10, "0"),                               // B - employee number
    displayCode(employee.nationalCode),                               // C - employee reference
    displayText(employee.firstName),                                  // D - first name
    displayText(employee.lastName),                                   // E - last name
    displayCode(employee.mobile),                                     // F - phone
    labelFor(GENDER_OPTIONS, employee.gender),                         // G - gender
    formatJalali(employee.birthDate),                                 // H - date of birth
    displayNumber(employee.childrenCount),                            // I - children
    displayText(employee.employmentType) || labelFor(EMPLOYMENT_STATUS_OPTIONS, employee.emolymentStatus), // J - employment status
    ({0:"No formal qualifications",1:"Below upper secondary",2:"Upper secondary",3:"Short-cycle higher education",4:"Bachelor's degree",5:"Master's degree",6:"Doctorate",7:"Professional doctorate"} as Record<number, string>)[employee.educationLevel] ?? "", // K
    labelFor(OFFICIAL_RANK_OPTIONS, employee.officialRank),           // L - official rank
    labelFor(MARITAL_STATUS_OPTIONS, employee.maritalStatus),         // M - marital status
    labelFor(POSITION_LEVEL_OPTIONS, employee.positionLevel),         // N - post level
    labelFor(VETERAN_STATUS_OPTIONS, employee.veteranStatus),         // O - service recognition
    labelFor(VETERAN_RELATION_OPTIONS, employee.veteranRelation),     // P - family relationship
    formatJalali(employee.hireDate),                                  // Q - start date
    displayText(employee.assignedPositionName),                       // R - assigned post
    displayText(employee.officialPositionName),                       // S - official post
    displayText(employee.assignedDepartmentName),                     // T - assigned unit
    displayText(employee.officialDepartmentName),                     // U - official unit
    displayText(employee.workLocation),                               // V - place of work
    displayNumber(employee.overtimeHourlyRate),                       // W - hourly rate (EUR)
    displayNumber(employee.monthlyOvertimeQuota),                     // X - hour cap
  ];
}

/** The sample file is a header row plus data. The summary sheet is intentionally omitted. */
export async function exportPersonnelStatistics(
  employees: Employee[],
  filters: PersonnelStatsFilterNote[]
): Promise<void> {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = "Meridian";
  workbook.subject = filters.length
    ? filters.map(({ label, value }) => `${label}: ${value}`).join(" | ")
    : "All employees";

  // Layout mirrors the reference sheet: Sheet1, left to right, text-formatted identifiers.
  // No extra table, chart, title row, background colour or summary sheet.
  const sheet = workbook.addWorksheet("Sheet1", {
    views: [{ rightToLeft: false }],
    properties: { defaultRowHeight: 15 },
    pageSetup: {
      orientation: "portrait",
      margins: { left: 0.7, right: 0.7, top: 0.75, bottom: 0.75, header: 0.3, footer: 0.3 },
    },
  });

  for (let col = 1; col <= PERSONNEL_TEMPLATE_HEADERS.length; col += 1) {
    const column = sheet.getColumn(col);
    column.width = 20.7109375;
    column.alignment = { horizontal: "center", vertical: "middle" };
  }

  const headerRow = sheet.addRow([...PERSONNEL_TEMPLATE_HEADERS]);
  sheet.views = [{ rightToLeft: false, state: "frozen", ySplit: 1 }];
  headerRow.font = { name: "Calibri", size: 11 };

  employees.forEach((employee, index) => {
    const row = sheet.addRow(personnelTemplateRow(employee, index));
    row.font = { name: "Calibri", size: 11 };
    // Excel must show identifier codes exactly as text.
    for (const col of [2, 3, 6]) row.getCell(col).numFmt = "@";
    for (let col = 1; col <= 24; col += 1) {
      const cell = row.getCell(col);
      if (typeof cell.value === "string" && /^[=+@\-]/.test(cell.value)) cell.value = `'${cell.value}`;
    }
  });

  const buffer = await workbook.xlsx.writeBuffer();
  triggerBlobDownload(
    new Blob([buffer as unknown as ArrayBuffer], {
      type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    }),
    `personnel-statistics-${Date.now()}.xlsx`
  );
}
