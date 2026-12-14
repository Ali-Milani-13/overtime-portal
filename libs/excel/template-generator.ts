// Builds the employee import workbook — R2.3 (option A: Excel data validation).
// exceljs is used because the community build of xlsx
// cannot write data-validation lists.

import ExcelJS from "exceljs";
import { triggerBlobDownload } from "@/libs/utils/download";

export interface TemplateListRefs {
  /** Position names — source of the assigned/official position dropdown. */
  positions: string[];
  /** Unit names — source of the assigned/official unit dropdown. */
  departments: string[];
}

/** Template headings. libs/excelMapping reads these keys. */
export const TEMPLATE_COLUMNS = {
  rowNumber: "Row",
  personnelCode: "Employee number",
  nationalId: "Employee reference",
  firstName: "First name",
  lastName: "Last name",
  phone: "Phone",
  gender: "Gender",
  birthDate: "Date of birth",
  childrenCount: "Number of children",
  employmentType: "Employment status",
  educationLevel: "Education level",
  officialRank: "Official rank",
  maritalStatus: "Marital status",
  positionLevel: "Position level",
  veteranStatus: "Service recognition",
  veteranRelation: "Service recognition relationship",
  hireDate: "Hire date",
  assignedPosition: "Assigned position",
  officialPosition: "Official position",
  assignedDepartment: "Assigned unit",
  officialDepartment: "Official unit",
  workLocation: "Place of work",
  overtimeHourlyRate: "Hourly overtime rate (EUR)",
  monthlyOvertimeQuota: "Monthly overtime hours",
} as const;

const DATA_SHEET_NAME = "Sheet1";
// A plain ASCII name so validation formulae stay simple.
const LISTS_SHEET_NAME = "Lists";
const GUIDE_SHEET_NAME = "Guide";
const MAX_DATA_ROWS = 2000;

const HEADER_FILL = "FF1F4E79"; // Header fill

function makeListValidation(formula: string) {
  return {
    type: "list" as const,
    allowBlank: true,
    formulae: [formula],
    showErrorMessage: true,
    errorStyle: "stop" as const,
    errorTitle: "Invalid value",
    error: "Choose a value from the list.",
  };
}

export async function generateEmployeeImportTemplate(lists: TemplateListRefs): Promise<void> {
  if (lists.positions.length === 0 || lists.departments.length === 0) {
    throw new Error("Positions and units must already exist before the template can be created.");
  }

  const workbook = new ExcelJS.Workbook();
  workbook.creator = "Meridian";

  // ---------------- Data sheet ----------------
  const dataSheet = workbook.addWorksheet(DATA_SHEET_NAME, {
    views: [{ state: "frozen", ySplit: 1, rightToLeft: true }],
  });

  const headers = Object.values(TEMPLATE_COLUMNS);
  const columnWidths = [9, 16, 16, 18, 22, 18, 14, 16, 14, 25, 20, 18, 16, 16, 23, 23, 16, 35, 35, 40, 40, 20, 23, 23];

  headers.forEach((header, index) => {
    const cell = dataSheet.getCell(1, index + 1);
    cell.value = header;
    cell.font = { bold: true, color: { argb: "FFFFFFFF" } };
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: HEADER_FILL } };
    cell.alignment = { horizontal: "center", vertical: "middle" };
    cell.border = { bottom: { style: "thin", color: { argb: "FF9CA3AF" } } };
    dataSheet.getColumn(index + 1).width = columnWidths[index] ?? 22;
  });
  dataSheet.getRow(1).height = 26;

  // ---------------- Hidden lists sheet ----------------
  const listsSheet = workbook.addWorksheet(LISTS_SHEET_NAME);
  listsSheet.getCell("A1").value = "Positions";
  listsSheet.getCell("B1").value = "Units";
  lists.positions.forEach((name, index) => {
    listsSheet.getCell(index + 2, 1).value = name;
  });
  lists.departments.forEach((name, index) => {
    listsSheet.getCell(index + 2, 2).value = name;
  });
  listsSheet.getColumn(1).width = 30;
  listsSheet.getColumn(2).width = 30;
  listsSheet.state = "hidden";

  // Excel does not consistently accept a direct cross-sheet reference in list
  // validation. Defined names work with Excel, LibreOffice and ExcelJS.
  workbook.definedNames.add(`${LISTS_SHEET_NAME}!$A$2:$A$${lists.positions.length + 1}`, "PersonnelPositionList");
  workbook.definedNames.add(`${LISTS_SHEET_NAME}!$B$2:$B$${lists.departments.length + 1}`, "PersonnelDepartmentList");
  const positionFormula = "PersonnelPositionList";
  const departmentFormula = "PersonnelDepartmentList";

  // ---------------- Validation on data rows ----------------
  // Text-like columns (employee reference, employee number, phone) are stored as text so a leading zero is kept.
  const textFormatColumns = [2, 3, 6, 8, 17];

  for (let rowNumber = 2; rowNumber <= MAX_DATA_ROWS; rowNumber += 1) {
    const row = dataSheet.getRow(rowNumber);

    textFormatColumns.forEach((columnNumber) => {
      row.getCell(columnNumber).numFmt = "@";
    });

    // R2.3 — option A: dropdown lists inside the file.
    row.getCell(18).dataValidation = makeListValidation(positionFormula); // Assigned position
    row.getCell(19).dataValidation = makeListValidation(positionFormula); // Official position
    row.getCell(20).dataValidation = makeListValidation(departmentFormula); // Assigned unit
    row.getCell(21).dataValidation = makeListValidation(departmentFormula); // Official unit

    row.getCell(3).dataValidation = {
      type: "textLength",
      operator: "equal",
      formulae: [10],
      allowBlank: true,
      showErrorMessage: true,
      errorStyle: "stop",
      errorTitle: "Invalid employee reference",
      error: "Employee reference must be exactly 10 characters.",
    };

    row.getCell(2).dataValidation = {
      type: "whole",
      operator: "greaterThan",
      formulae: [0],
      allowBlank: true,
      showErrorMessage: true,
      errorStyle: "stop",
      errorTitle: "Invalid employee number",
      error: "Employee number must be a whole number greater than zero.",
    };

    row.getCell(6).dataValidation = {
      type: "textLength",
      operator: "equal",
      formulae: [11],
      allowBlank: true,
      showErrorMessage: true,
      errorStyle: "stop",
      errorTitle: "Invalid phone number",
      error: "Phone number must be 11 digits.",
    };
  }

  // ---------------- Guide sheet ----------------
  const guideSheet = workbook.addWorksheet(GUIDE_SHEET_NAME, {
    views: [{ rightToLeft: true }],
  });
  guideSheet.getColumn(1).width = 100;
  const guideLines = [
    "How to complete the employee import template",
    "1) Sheet1 is the 24-column reference layout. Row 1 holds the headings.",
    "2) Positions and units must already exist in reference data. The assigned unit is optional.",
    "3) Employee reference must be exactly 10 characters, with no hyphen. Employee number must be a whole number greater than zero.",
    "4) Phone is optional. If you enter one, use 11 digits. Date of birth and hire date use yyyy/mm/dd.",
    "5) A duplicate employee reference, in the file or already on the system, is not imported.",
    "6) Completely empty rows are ignored.",
    "7) Date of birth, hire date, positions and the official unit are required. Phone is optional. Incomplete rows are flagged in the preview.",
    "8) The Lists sheet is hidden and supplies the dropdowns. Do not delete it.",
  ];
  guideLines.forEach((line, index) => {
    const cell = guideSheet.getCell(index + 1, 1);
    cell.value = line;
    cell.alignment = { wrapText: true, vertical: "top" };
    if (index === 0) cell.font = { bold: true, size: 12 };
  });

  const buffer = await workbook.xlsx.writeBuffer();
  triggerBlobDownload(
    new Blob([buffer as unknown as ArrayBuffer], {
      type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    }),
    "employee-import-template.xlsx"
  );
}
