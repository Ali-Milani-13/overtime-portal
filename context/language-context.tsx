"use client";

import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { applyI18n, syncNode } from "@/libs/i18n/apply-dom";
import { LANGS, messages, type Lang } from "@/libs/i18n/messages";
import { translatePhrase } from "@/libs/i18n/translate";

const STORAGE_KEY = "meridian-lang";

type LanguageContextValue = {
  lang: Lang;
  setLang: (lang: Lang) => void;
  t: (key: string, vars?: Record<string, string | number>) => string;
  tx: (text: string) => string;
};

const LanguageContext = createContext<LanguageContextValue | null>(null);

function readStored(): Lang {
  if (typeof window === "undefined") return "en";
  const stored = window.localStorage.getItem(STORAGE_KEY);
  return stored === "ru" || stored === "uk" || stored === "en" ? stored : "en";
}

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>("en");

  useEffect(() => {
    const next = readStored();
    setLangState(next);
    document.documentElement.lang = next;
  }, []);

  useEffect(() => {
    document.documentElement.lang = lang;
    let applying = false;
    const run = (work: () => void) => {
      if (applying) return;
      applying = true;
      try {
        work();
      } finally {
        applying = false;
      }
    };

    run(() => applyI18n(document.body, lang));

    const observer = new MutationObserver((records) => {
      run(() => {
        for (const record of records) {
          if (record.type === "attributes" && record.target instanceof Element) {
            syncNode(record.target, lang);
          } else if (record.type === "characterData") {
            syncNode(record.target, lang);
          } else if (record.type === "childList") {
            record.addedNodes.forEach((node) => syncNode(node, lang));
          }
        }
      });
    });

    observer.observe(document.body, {
      subtree: true,
      childList: true,
      characterData: true,
      attributes: true,
      attributeFilter: ["placeholder", "aria-label", "title", "alt"],
    });

    return () => observer.disconnect();
  }, [lang]);

  function setLang(next: Lang) {
    setLangState(next);
    window.localStorage.setItem(STORAGE_KEY, next);
    document.documentElement.lang = next;
  }

  const value = useMemo<LanguageContextValue>(() => ({
    lang,
    setLang,
    t: (key, vars) => {
      const template = messages[lang][key] ?? messages.en[key] ?? key;
      if (!vars) return template;
      return Object.entries(vars).reduce(
        (text, [name, replacement]) => text.replaceAll(`{${name}}`, String(replacement)),
        template
      );
    },
    tx: (text) => translatePhrase(text, lang),
  }), [lang]);

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useI18n() {
  const value = useContext(LanguageContext);
  if (!value) throw new Error("useI18n must be used inside LanguageProvider");
  return value;
}

export { LANGS };
