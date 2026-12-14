"use client";

import { useI18n } from "@/context/language-context";

/** Two-step sign-in indicator (1: account, 2: one-time code) */
export default function AuthSteps({ current }: { current: 1 | 2 }) {
  const { t } = useI18n();
  const labels = [t("auth.account"), t("auth.code")];
  return (
    <div className="mb-6" role="group" aria-label={t("auth.step", { n: current })}>
      <div className="flex gap-2" aria-hidden>
        {[1, 2].map((step) => (
          <span
            key={step}
            className={`h-1 flex-1 rounded-full transition-colors ${step <= current ? "bg-primary" : "bg-gray-200"}`}
          />
        ))}
      </div>
      <p className="mt-2 text-xs font-medium text-gray-500">
        {t("auth.step", { n: current })} — {labels[current - 1]}
      </p>
    </div>
  );
}
