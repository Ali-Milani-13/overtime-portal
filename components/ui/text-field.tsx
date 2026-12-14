"use client";

import { useId, type ChangeEvent, type InputHTMLAttributes, type ReactNode } from "react";
import { controlClass, errorClass, hintClass, labelClass } from "@/components/ui/field-styles";
import { useI18n } from "@/context/language-context";

interface TextFieldProps extends Omit<InputHTMLAttributes<HTMLInputElement>, "onChange"> {
  label: string;
  error?: string;
  hint?: string;
  /** Trailing control (for example a show-password button) */
  endAdornment?: ReactNode;
  onChange: (event: ChangeEvent<HTMLInputElement>) => void;
}

export default function TextField({
  label,
  error,
  hint,
  required,
  className = "",
  endAdornment,
  onChange,
  placeholder,
  ...rest
}: TextFieldProps) {
  const { tx } = useI18n();
  const generatedId = useId();
  const inputId = rest.id ?? rest.name ?? `field-${generatedId}`;
  const messageId = inputId ? `${inputId}-message` : undefined;

  return (
    <div className="w-full">
      <label htmlFor={inputId} className={labelClass}>
        {tx(label)}
        {required && <span aria-hidden="true" className="ms-1 text-red-500">*</span>}
      </label>
      <div className="relative" dir={rest.dir === "ltr" || rest.dir === "rtl" ? rest.dir : undefined}>
        <input
          {...rest}
          id={inputId}
          required={required}
          placeholder={placeholder ? tx(placeholder) : placeholder}
          onChange={onChange}
          aria-invalid={error ? true : undefined}
          aria-describedby={error || hint ? messageId : undefined}
          className={`${controlClass({ error: Boolean(error) })} ${endAdornment ? "pe-11" : ""} ${className}`}
        />
        {endAdornment && (
          <div className="absolute inset-y-0 end-1.5 flex items-center">{endAdornment}</div>
        )}
      </div>
      {error ? (
        <p id={messageId} className={errorClass}>{tx(error)}</p>
      ) : hint ? (
        <p id={messageId} className={hintClass}>{tx(hint)}</p>
      ) : null}
    </div>
  );
}
