"use client";

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import Icon, { type IconName } from "@/components/ui/icon";
import { useI18n } from "@/context/language-context";

type ToastType = "success" | "error" | "info";

interface ToastItem {
  id: number;
  type: ToastType;
  message: string;
}

interface ToastContextValue {
  success: (message: string) => void;
  error: (message: string) => void;
  info: (message: string) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

export function useToast(): ToastContextValue {
  const context = useContext(ToastContext);
  if (!context) throw new Error("useToast must be used within ToastProvider.");
  return context;
}

const TOAST_ACCENT: Record<ToastType, string> = {
  success: "bg-emerald-50 text-emerald-600",
  error: "bg-red-50 text-red-600",
  info: "bg-sky-50 text-sky-600",
};

const TOAST_ICONS: Record<ToastType, IconName> = {
  success: "approve",
  error: "x-circle",
  info: "info",
};

// Errors stay a little longer so they can be read
const TOAST_DURATION: Record<ToastType, number> = { success: 4500, info: 4500, error: 7000 };

export default function ToastProvider({ children }: { children: ReactNode }) {
  const { tx } = useI18n();
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const counterRef = useRef(0);

  const remove = useCallback((id: number) => {
    setToasts((current) => current.filter((toast) => toast.id !== id));
  }, []);

  const push = useCallback(
    (type: ToastType, message: string) => {
      const id = (counterRef.current += 1);
      setToasts((current) => [...current.slice(-3), { id, type, message }]);
      window.setTimeout(() => remove(id), TOAST_DURATION[type]);
    },
    [remove]
  );

  const value = useMemo<ToastContextValue>(
    () => ({
      success: (message: string) => push("success", message),
      error: (message: string) => push("error", message),
      info: (message: string) => push("info", message),
    }),
    [push]
  );

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div className="pointer-events-none fixed inset-x-4 bottom-4 z-[999] flex flex-col gap-2.5 sm:inset-x-auto sm:left-5 sm:w-[24rem]">
        {toasts.map((toast) => (
          <div
            key={toast.id}
            role={toast.type === "error" ? "alert" : "status"}
            className="ui-toast pointer-events-auto flex items-start gap-3 rounded-xl border border-gray-200 bg-white p-3.5 shadow-lg motion-safe:animate-toast-in"
          >
            <span className={`grid h-8 w-8 shrink-0 place-items-center rounded-full ${TOAST_ACCENT[toast.type]}`}>
              <Icon name={TOAST_ICONS[toast.type]} className="h-[18px] w-[18px]" />
            </span>
            <p className="flex-1 pt-1 text-sm leading-6 text-gray-800">{tx(toast.message)}</p>
            <button
              type="button"
              onClick={() => remove(toast.id)}
              aria-label={tx("Close")}
              className="grid h-7 w-7 shrink-0 place-items-center rounded-md text-gray-400 transition-colors hover:bg-gray-100 hover:text-gray-700"
            >
              <Icon name="close" className="h-4 w-4" />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}
