"use client";

import type { ReactNode } from "react";
import BrandLogo from "@/components/brand-logo";
import LanguageSwitch from "@/components/language-switch";
import ThemeToggle from "@/components/theme-toggle";
import Icon from "@/components/ui/icon";
import { useI18n } from "@/context/language-context";

const FLOW = [
  { title: "auth.flow1", text: "auth.flow1text" },
  { title: "auth.flow2", text: "auth.flow2text" },
  { title: "auth.flow3", text: "auth.flow3text" },
];

export default function AuthLayout({ children }: { children: ReactNode }) {
  const { t } = useI18n();
  return (
    <div className="ui-auth-shell grid min-h-dvh lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
      {/* Organisation panel (desktop only) */}
      <aside
        className="ui-auth-aside relative hidden flex-col justify-between overflow-hidden bg-ink p-12 text-white lg:flex"
        style={{
          backgroundImage:
            "linear-gradient(to right, rgb(255 255 255 / 0.035) 1px, transparent 1px), linear-gradient(to bottom, rgb(255 255 255 / 0.035) 1px, transparent 1px)",
          backgroundSize: "56px 56px",
        }}
      >
        <div className="flex items-center gap-3">
          <span className="grid h-12 w-12 place-items-center rounded-xl bg-white">
            <BrandLogo size={32} />
          </span>
          <span className="text-lg font-semibold">{t("auth.brand")}</span>
        </div>

        <div className="max-w-md">
          <h2 className="text-3xl font-bold leading-snug">
            {t("auth.asideTitle")}
          </h2>
          <ol className="mt-10 space-y-6">
            {FLOW.map((step, index) => (
              <li key={step.title} className="relative flex gap-4">
                {index < FLOW.length - 1 && (
                  <span aria-hidden className="absolute start-4 top-9 -bottom-6 w-px bg-white/15" />
                )}
                <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full border border-white/25 bg-ink-soft text-sm font-semibold tabular-nums">
                  {(index + 1).toLocaleString("en-GB")}
                </span>
                <div>
                  <p className="font-semibold">{t(step.title)}</p>
                  <p className="mt-1 text-sm leading-7 text-white/65">{t(step.text)}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>

        <ul className="space-y-2 text-sm text-white/65">
          <li className="flex items-center gap-2.5">
            <Icon name="shield" className="h-4 w-4 shrink-0" />
            {t("auth.twoStep")}
          </li>
          <li className="flex items-center gap-2.5">
            <Icon name="lock" className="h-4 w-4 shrink-0" />
            {t("auth.roleAccess")}
          </li>
        </ul>
      </aside>

      <main className="ui-auth-main relative flex flex-col items-center justify-center px-4 py-10 sm:px-8">
        <div className="absolute end-4 top-4 flex items-center gap-2"><LanguageSwitch /><ThemeToggle /></div>
        <div className="mb-8 flex items-center gap-3 lg:hidden">
          <span className="grid h-11 w-11 place-items-center rounded-xl border border-gray-200 bg-white shadow-xs">
            <BrandLogo size={28} />
          </span>
          <span className="text-base font-semibold text-gray-900">{t("auth.brand")}</span>
        </div>
        <div className="ui-auth-card w-full max-w-[29rem] rounded-3xl border border-white p-6 sm:p-9">{children}</div>
      </main>
    </div>
  );
}
