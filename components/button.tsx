"use client";

import type { ButtonHTMLAttributes, ReactNode } from "react";
import LoadingSpinner from "@/components/ui/loading-spinner";
import {
  buttonBase,
  buttonSizes,
  buttonVariants,
  type ButtonSize,
  type ButtonVariant,
} from "@/components/button-styles";
import { useI18n } from "@/context/language-context";

interface MainButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  text?: ReactNode;
  variant?: ButtonVariant;
  size?: ButtonSize;
  /** Shows a spinner and disables the button until the action finishes */
  loading?: boolean;
}

export default function MainButton({
  text,
  variant = "primary",
  size = "md",
  loading = false,
  className = "",
  children,
  disabled,
  ...rest
}: MainButtonProps) {
  const { tx } = useI18n();
  const content = text ?? children;
  return (
    <button
      {...rest}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={`${buttonBase} ${buttonVariants[variant]} ${buttonSizes[size]} ${className}`}
    >
      {loading && <LoadingSpinner className="h-4 w-4" />}
      {typeof content === "string" ? tx(content) : content}
    </button>
  );
}
