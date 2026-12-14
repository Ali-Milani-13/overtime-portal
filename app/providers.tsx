"use client";

import type { ReactNode } from "react";
import AuthProvider from "@/context/auth-context";
import { LanguageProvider } from "@/context/language-context";
import ToastProvider from "@/components/ui/toast";

export default function Providers({ children }: { children: ReactNode }) {
  return (
    <LanguageProvider>
      <ToastProvider>
        <AuthProvider>{children}</AuthProvider>
      </ToastProvider>
    </LanguageProvider>
  );
}
