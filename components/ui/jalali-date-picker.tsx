"use client";

import { useMemo } from "react";
import DatePicker from "react-multi-date-picker";
import DateObject from "react-date-object";
import gregorian from "react-date-object/calendars/gregorian";
import gregorian_en from "react-date-object/locales/gregorian_en";
import Icon from "@/components/ui/icon";
import { controlClass, errorClass, hintClass, labelClass } from "@/components/ui/field-styles";

interface JalaliDatePickerProps {
  label?: string;
  name?: string;
  /** Civil date. Stored and sent to the API as a Gregorian instant. */
  value: Date | null;
  onChange: (date: Date | null) => void;
  error?: string;
  hint?: string;
  placeholder?: string;
  disabled?: boolean;
  required?: boolean;
  minDate?: Date;
  maxDate?: Date;
}

export default function JalaliDatePicker({
  label,
  name,
  value,
  onChange,
  error,
  hint,
  placeholder = "DD/MM/YYYY",
  disabled,
  required,
  minDate,
  maxDate,
}: JalaliDatePickerProps) {
  const dateObject = useMemo(
    () => (value ? new DateObject({ date: value, calendar: gregorian, locale: gregorian_en }) : ""),
    [value]
  );
  const min = useMemo(
    () => (minDate ? new DateObject({ date: minDate, calendar: gregorian }) : undefined),
    [minDate]
  );
  const max = useMemo(
    () => (maxDate ? new DateObject({ date: maxDate, calendar: gregorian }) : undefined),
    [maxDate]
  );

  return (
    <div className="w-full">
      {label && (
        <label htmlFor={name} className={labelClass}>
          {label}
          {required && <span aria-hidden="true" className="ms-1 text-red-500">*</span>}
        </label>
      )}
      <div className="relative">
        <DatePicker
          id={name}
          name={name}
          containerStyle={{ width: "100%" }}
          zIndex={30}
          calendar={gregorian}
          locale={gregorian_en}
          format="DD/MM/YYYY"
          onOpenPickNewDate={false}
          value={dateObject}
          onChange={(date) => {
            const single = Array.isArray(date) ? date[0] : date;
            onChange(single?.isValid ? single.toDate() : null);
          }}
          disabled={disabled}
          placeholder={placeholder}
          editable
          calendarPosition="bottom-left"
          minDate={min}
          maxDate={max}
          weekStartDayIndex={1}
          inputClass={`${controlClass({ error: Boolean(error) })} ${value && !disabled ? "pe-10" : ""}`}
        />
        {value && !disabled && (
          <button
            type="button"
            aria-label="Clear date"
            onClick={() => onChange(null)}
            className="absolute end-2 top-1/2 grid h-7 w-7 -translate-y-1/2 place-items-center rounded-md text-gray-400 transition-colors hover:bg-red-50 hover:text-red-600"
          >
            <Icon name="close" className="h-4 w-4" />
          </button>
        )}
      </div>
      {error ? <p className={errorClass}>{error}</p> : hint ? <p className={hintClass}>{hint}</p> : null}
    </div>
  );
}
