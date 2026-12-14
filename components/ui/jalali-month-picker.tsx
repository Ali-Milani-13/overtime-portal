"use client";

import { JALALI_MONTHS, currentJalali, jalaliYearOptions } from "@/libs/utils/jalali";

export interface JalaliMonth {
  jy: number;
  jm: number;
}

interface JalaliMonthPickerProps {
  label?: string;
  value: JalaliMonth | null;
  onChange: (value: JalaliMonth | null) => void;
  /** Filters may offer an "All months" option */
  allowEmpty?: boolean;
  emptyLabel?: string;
  error?: string;
  hint?: string;
  disabled?: boolean;
  yearFrom?: number;
  yearTo?: number;
}

export default function JalaliMonthPicker({
  label,
  value,
  onChange,
  allowEmpty = false,
  emptyLabel = "All months",
  error,
  hint,
  disabled,
  yearFrom,
  yearTo,
}: JalaliMonthPickerProps) {
  const current = currentJalali();
  const years = jalaliYearOptions(yearFrom ?? current.jy - 10, yearTo ?? current.jy);
  const selectedYear = value?.jy ?? current.jy;
  const selectedMonth = value?.jm ?? 0;

  const handleMonth = (raw: string): void => {
    if (!raw) {
      onChange(null);
      return;
    }
    onChange({ jy: selectedYear, jm: Number(raw) });
  };

  const handleYear = (raw: string): void => {
    if (selectedMonth === 0) {
      onChange(null);
      return;
    }
    onChange({ jy: Number(raw), jm: selectedMonth });
  };

  const selectClass =
    "w-full min-w-0 flex-1 rounded-2xl border bg-white px-4 py-3.5 text-sm text-gray-900 focus:outline-none";

  return (
    <div className="w-full">
      {label && <p className="mb-2 block text-[15px] font-bold text-gray-800">{label}</p>}
      <div className="flex gap-3">
        <select
          value={selectedMonth || ""}
          onChange={(event) => handleMonth(event.target.value)}
          disabled={disabled}
          className={`${selectClass} ${
            error ? "border-red-300 focus:border-red-500" : "border-gray-200 focus:border-primary"
          }`}
        >
          {allowEmpty && <option value="">{emptyLabel}</option>}
          {JALALI_MONTHS.map((month, index) => (
            <option key={index + 1} value={index + 1}>
              {month}
            </option>
          ))}
        </select>
        <select
          value={selectedYear}
          onChange={(event) => handleYear(event.target.value)}
          disabled={disabled}
          className={`${selectClass} ${
            error ? "border-red-300 focus:border-red-500" : "border-gray-200 focus:border-primary"
          }`}
        >
          {years.map((year) => (
            <option key={year} value={year}>
              {year}
            </option>
          ))}
        </select>
      </div>
      {error ? (
        <p className="mt-1.5 text-xs font-bold text-red-600">{error}</p>
      ) : hint ? (
        <p className="mt-1.5 text-xs text-gray-400">{hint}</p>
      ) : null}
    </div>
  );
}
