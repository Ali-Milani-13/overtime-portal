"use client";

import { LANGS } from "@/libs/i18n/messages";
import { useI18n } from "@/context/language-context";

export default function LanguageSwitch() {
  const { lang, setLang, t } = useI18n();
  return (
    <div className="flex items-center rounded-lg border border-gray-200 bg-white p-0.5" role="group" aria-label={t("common.language")}>
      {LANGS.map(item => (
        <button
          key={item.id}
          type="button"
          onClick={() => setLang(item.id)}
          aria-pressed={lang === item.id}
          className={`h-8 min-w-9 rounded-md px-2 text-xs font-bold tracking-wide ${lang === item.id ? "bg-primary text-white" : "text-gray-600 hover:bg-gray-100"}`}
        >
          {item.label}
        </button>
      ))}
    </div>
  );
}
