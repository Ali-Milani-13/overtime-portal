// Compatibility layer for the supplied 24-column Sheet1, legacy 9-column
// employee template and the alternative Sheet2 personnel layout.
import { toGregorian, jalaliMonthLength } from "@/libs/utils/jalali";
import type { EmployeeImportRow } from "@/types/Overtime.type";
import {
  EDUCATION_LEVEL_OPTIONS, OFFICIAL_RANK_OPTIONS, MARITAL_STATUS_OPTIONS,
  POSITION_LEVEL_OPTIONS, VETERAN_STATUS_OPTIONS, VETERAN_RELATION_OPTIONS,
} from "@/libs/enums/employee-labels";

export interface ImportValidationContext {
  validPositions: Set<string>;
  validDepartments: Set<string>;
  existingNationalIds: Set<string>;
}

const ARABIC_NUMBERS = "0123456789";
const PERSIAN_NUMBERS = "0123456789";
export const persianDigitsToAscii = (v: unknown): string => String(v ?? "").replace(/[0-90-9]/g, c => {
  const a = ARABIC_NUMBERS.indexOf(c);
  return String(a >= 0 ? a : PERSIAN_NUMBERS.indexOf(c));
});

export function normalizePersonnelText(v: unknown): string {
  return persianDigitsToAscii(v).replace(/[\u064A\u0649]/g, "\u06CC").replace(/\u0643/g, "\u06A9")
    .replace(/[\u200c\u200d\u200e\u200f]/g, " ")
    .replace(/[\s\u00a0]+/g, " ").trim();
}

export const normalizePersonnelHeader = (v: unknown): string =>
  normalizePersonnelText(v).replace(/^_+/, "").replace(/[\s_\-\/]+/g, "");

const COLUMN_ALIASES: Record<string, string[]> = {
  firstName: ["First name", "Employee first name"],
  lastName: ["Last name", "Surname", "Employee last name"],
  nationalId: ["Employee reference", "Reference"],
  personnelCode: ["Employee number", "Personnel number"],
  phone: ["Phone", "Mobile", "Mobile number"],
  gender: ["Gender"],
  birthDate: ["Date of birth", "Birth date"],
  childrenCount: ["Number of children", "Children"],
  employmentType: ["Employment status", "Employment type"],
  educationLevel: ["Education level", "Qualification"],
  officialRank: ["Official rank", "Professional rank"],
  maritalStatus: ["Marital status"],
  positionLevel: ["Position level", "Post type"],
  veteranStatus: ["Service recognition", "Service recognition status"],
  veteranRelation: ["Relationship to service recognition", "Service recognition relationship"],
  hireDate: ["Hire date", "Start date"],
  assignedPosition: ["Assigned position"],
  officialPosition: ["Official position"],
  assignedDepartment: ["Assigned unit"],
  officialDepartment: ["Official unit"],
  workLocation: ["Work location", "Operational units"],
  overtimeHourlyRate: ["Hourly overtime rate", "Overtime hourly rate"],
  monthlyOvertimeQuota: ["Monthly overtime hours", "Monthly overtime cap"],
};

const canon = (row: Record<string, unknown>) =>
  new Map(Object.entries(row).map(([k, v]) => [normalizePersonnelHeader(k), v]));

function fromColumn(row: Map<string, unknown>, field: string): string {
  for (const key of COLUMN_ALIASES[field] ?? []) {
    const val = row.get(normalizePersonnelHeader(key));
    if (val != null && String(val).trim() !== "") return normalizePersonnelText(val);
  }
  return "";
}

/** Header-based selection also works when the original workbook changes column order. */
export function personnelSheetScore(headers: string[]): number {
  const h = new Set(headers.map(normalizePersonnelHeader));
  return ["nationalId", "firstName", "lastName", "personnelCode", "assignedPosition", "assignedDepartment", "officialDepartment"]
    .reduce((score, field) => score + Number(COLUMN_ALIASES[field].some(alias => h.has(normalizePersonnelHeader(alias)))), 0);
}

export function mapExcelToImportRow(row: Record<string, unknown>, index: number): EmployeeImportRow {
  const mapped = canon(row);
  const read = (field: string) => fromColumn(mapped, field);
  const digits = (field: string) => persianDigitsToAscii(read(field)).replace(/\D/g, "");
  return {
    rowNumber: index + 2,
    data: {
      firstName: read("firstName"), lastName: read("lastName"),
      nationalId: digits("nationalId").padStart(digits("nationalId") ? 10 : 0, "0"),
      personnelCode: digits("personnelCode"), phone: digits("phone"),
      assignedPosition: read("assignedPosition"), officialPosition: read("officialPosition"),
      assignedDepartment: read("assignedDepartment"), officialDepartment: read("officialDepartment"),
      gender: read("gender"), birthDate: read("birthDate"), childrenCount: read("childrenCount"),
      employmentType: read("employmentType"), educationLevel: read("educationLevel"),
      officialRank: read("officialRank"), maritalStatus: read("maritalStatus"),
      positionLevel: read("positionLevel"), veteranStatus: read("veteranStatus"),
      veteranRelation: read("veteranRelation"), hireDate: read("hireDate"),
      workLocation: read("workLocation"), overtimeHourlyRate: read("overtimeHourlyRate"),
      monthlyOvertimeQuota: read("monthlyOvertimeQuota"),
    },
    errors: [],
  };
}

export function isEmptyImportRow(data: EmployeeImportRow["data"]): boolean {
  return !data.firstName && !data.lastName && !data.nationalId && !data.personnelCode &&
    !data.assignedPosition && !data.officialPosition && !data.assignedDepartment &&
    !data.officialDepartment && !data.phone;
}

export function excelDateToIso(value: string): string | null {
  const text = persianDigitsToAscii(value).trim();
  if (!text || text === "-") return null;
  const m = /^(\d{4})[-\/.](\d{1,2})[-\/.](\d{1,2})$/.exec(text);
  if (m) {
    const year = Number(m[1]), monthNum = Number(m[2]), day = Number(m[3]);
    if (monthNum < 1 || monthNum > 12 || day < 1 || day > jalaliMonthLength(year, monthNum)) return null;
    const d = new Date(year, monthNum - 1, day, 12);
    if (Number.isNaN(d.valueOf())) return null;
    return `${year}-${String(monthNum).padStart(2, "0")}-${String(day).padStart(2, "0")}T12:00:00`;
  }
  // Excel numeric serial dates, including a serial returned as a formatted string.
  if (/^\d{5}$/.test(text)) {
    const d = new Date(Date.UTC(1899, 11, 30) + Number(text) * 86400000);
    return Number.isNaN(d.valueOf()) ? null : d.toISOString();
  }
  const eu = /^(\d{1,2})[-\/.](\d{1,2})[-\/.](\d{4})$/.exec(text);
  if (eu) {
    const day = Number(eu[1]), month = Number(eu[2]), year = Number(eu[3]);
    if (month < 1 || month > 12 || day < 1 || day > jalaliMonthLength(year, month)) return null;
    return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}T12:00:00`;
  }
  return null;
}

const ENUM_ALIASES: Record<string, Record<string, number>> = {
  educationLevel: {
    "No schooling": 0, "Illiterate": 0, "Associate degree": 3, "Higher diploma": 3,
    "Bachelor": 4, "Bachelor's degree": 4, "Master's degree": 5, "Masters": 5,
    "Doctorate": 6, "PhD": 6,
  },
  maritalStatus: { "Married": 1 },
};
const ENUM_OPTIONS: Record<string, { value: number; label: string }[]> = {
  educationLevel: EDUCATION_LEVEL_OPTIONS,
  officialRank: OFFICIAL_RANK_OPTIONS,
  maritalStatus: MARITAL_STATUS_OPTIONS,
  positionLevel: POSITION_LEVEL_OPTIONS,
  veteranStatus: VETERAN_STATUS_OPTIONS,
  veteranRelation: VETERAN_RELATION_OPTIONS,
};

export function personnelEnumValue(field: string, value: string): number | null {
  if (!value) return null;
  const normalized = normalizePersonnelText(value);
  if (ENUM_ALIASES[field] && normalized in ENUM_ALIASES[field]) return ENUM_ALIASES[field][normalized];
  const found = ENUM_OPTIONS[field]?.find(option => normalizePersonnelText(option.label) === normalized);
  return found?.value ?? null;
}

export function validateImportRow(row: EmployeeImportRow, context: ImportValidationContext): string[] {
  const errors: string[] = [];
  const d = row.data;
  if (!d.firstName) errors.push("First name is required.");
  if (!d.lastName) errors.push("Last name is required.");
  if (!/^[A-Za-z0-9]{4,20}$/.test(d.nationalId)) errors.push("Employee reference must be 4–20 letters or digits.");
  if (!/^\d+$/.test(d.personnelCode) || Number(d.personnelCode) <= 0 || !Number.isSafeInteger(Number(d.personnelCode)))
    errors.push("Employee number must be a whole number greater than zero.");
  if (d.phone && !/^\+?[0-9][0-9 \-]{6,20}$/.test(d.phone)) errors.push("Phone is optional. Use a country code, or leave it blank.");
  const gender = normalizePersonnelText(d.gender).toLowerCase();
  if (!["male", "female"].includes(gender))
    errors.push("Gender must be Male or Female.");
  if (!excelDateToIso(d.birthDate)) errors.push("Date of birth is missing or not valid.");
  if (!excelDateToIso(d.hireDate)) errors.push("Hire date is missing or not valid.");
  if (d.childrenCount && (!Number.isInteger(Number(d.childrenCount)) || Number(d.childrenCount) < 0 || Number(d.childrenCount) > 30))
    errors.push("Number of children is not valid.");
  for (const field of ["educationLevel", "officialRank", "maritalStatus", "positionLevel", "veteranStatus", "veteranRelation"] as const) {
    if (d[field] && personnelEnumValue(field, d[field]) === null)
      errors.push(`"${d[field]}" is not a valid value for ${field}.`);
  }
  if (d.overtimeHourlyRate && (!Number.isFinite(Number(d.overtimeHourlyRate)) || Number(d.overtimeHourlyRate) < 0))
    errors.push("The hourly amount is not valid.");
  if (d.monthlyOvertimeQuota && (!Number.isInteger(Number(d.monthlyOvertimeQuota)) || Number(d.monthlyOvertimeQuota) < 0 || Number(d.monthlyOvertimeQuota) > 744))
    errors.push("The monthly cap is not valid.");
  const match = (value: string, valid: Set<string>) => valid.has(normalizePersonnelText(value));
  if (!d.assignedPosition || !match(d.assignedPosition, context.validPositions))
    errors.push(`Assigned position "${d.assignedPosition || "blank"}" was not found in the reference data.`);
  if (!d.officialPosition || !match(d.officialPosition, context.validPositions))
    errors.push(`Official position "${d.officialPosition || "blank"}" was not found in the reference data.`);
  // The assigned department is intentionally optional.
  if (d.assignedDepartment && !match(d.assignedDepartment, context.validDepartments))
    errors.push(`Assigned unit "${d.assignedDepartment}" was not found in the reference data.`);
  if (!d.officialDepartment || !match(d.officialDepartment, context.validDepartments))
    errors.push(`Official unit "${d.officialDepartment || "blank"}" was not found in the reference data.`);
  if (d.nationalId && context.existingNationalIds.has(d.nationalId)) errors.push("This employee reference is already recorded.");
  return errors;
}
