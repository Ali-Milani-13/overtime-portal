"use client";

import { useId, type ChangeEvent, type SelectHTMLAttributes } from "react";
import { controlClass, errorClass, hintClass, labelClass } from "@/components/ui/field-styles";
import { useI18n } from "@/context/language-context";

interface SelectFieldProps extends Omit<SelectHTMLAttributes<HTMLSelectElement>, "onChange"> {
  label: string;
  options: { value: string; label: string }[];
  placeholder?: string;
  error?: string;
  hint?: string;
  onChange: (event: ChangeEvent<HTMLSelectElement>) => void;
}

export default function SelectField({
  label,
  options,
  placeholder,
  error,
  hint,
  required,
  className = "",
  onChange,
  ...rest
}: SelectFieldProps) {
  const { tx } = useI18n();
  const generatedId = useId();
  const selectId = rest.id ?? rest.name ?? `select-${generatedId}`;
  const messageId = selectId ? `${selectId}-message` : undefined;

  return (
    <div className="w-full">
      <label htmlFor={selectId} className={labelClass}>
        {tx(label)}
        {required && <span aria-hidden="true" className="ms-1 text-red-500">*</span>}
      </label>
      <select
        {...rest}
        id={selectId}
        required={required}
        onChange={onChange}
        aria-invalid={error ? true : undefined}
        aria-describedby={error || hint ? messageId : undefined}
        className={`${controlClass({ error: Boolean(error) })} ${className}`}
      >
        {placeholder !== undefined && <option value="">{tx(placeholder)}</option>}
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {tx(option.label)}
          </option>
        ))}
      </select>
      {error ? (
        <p id={messageId} className={errorClass}>{tx(error)}</p>
      ) : hint ? (
        <p id={messageId} className={hintClass}>{tx(hint)}</p>
      ) : null}
    </div>
  );
}
