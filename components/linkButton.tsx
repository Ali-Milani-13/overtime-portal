"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import {
  buttonBase,
  buttonSizes,
  buttonVariants,
  type ButtonSize,
  type ButtonVariant,
} from "@/components/button-styles";
import { useI18n } from "@/context/language-context";

interface LinkButtonProps {
  href: string;
  text?: ReactNode;
  variant?: ButtonVariant;
  size?: ButtonSize;
  className?: string;
}

export default function LinkButton({
  href,
  text,
  variant = "primary",
  size = "md",
  className = "",
}: LinkButtonProps) {
  const { tx } = useI18n();
  return (
    <Link
      href={href}
      className={`${buttonBase} ${buttonVariants[variant]} ${buttonSizes[size]} ${className}`}
    >
      {typeof text === "string" ? tx(text) : text}
    </Link>
  );
}
