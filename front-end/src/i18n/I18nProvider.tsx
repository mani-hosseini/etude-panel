"use client";

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
} from "react";

import { enMessages, faMessages, type Messages } from "@/i18n/messages";
import {
  LOCALE_COOKIE,
  localeDir,
  localeLang,
  type Locale,
} from "@/i18n/types";
import { toFa } from "@/lib/format";

export type Translate = (fa: string, en: string) => string;

type I18nValue = {
  locale: Locale;
  dir: "rtl" | "ltr";
  setLocale: (locale: Locale) => void;
  m: Messages;
  tx: Translate;
  fill: (template: string, vars: Record<string, string | number>) => string;
  digits: (value: string | number) => string;
};

const I18nContext = createContext<I18nValue | null>(null);

function fillTemplate(
  template: string,
  vars: Record<string, string | number>,
) {
  return template.replace(/\{(\w+)\}/g, (_, key: string) =>
    vars[key] == null ? "" : String(vars[key]),
  );
}

export function I18nProvider({
  initialLocale,
  children,
}: {
  initialLocale: Locale;
  children: React.ReactNode;
}) {
  const [locale, setLocaleState] = useState<Locale>(initialLocale);

  const setLocale = useCallback((next: Locale) => {
    document.cookie = `${LOCALE_COOKIE}=${next}; Path=/; Max-Age=31536000; SameSite=Lax`;
    document.documentElement.lang = localeLang(next);
    document.documentElement.dir = localeDir(next);
    setLocaleState(next);
  }, []);

  const value = useMemo<I18nValue>(() => {
    const m = locale === "en" ? enMessages : faMessages;
    const tx: Translate = (fa, en) => (locale === "en" ? en : fa);
    return {
      locale,
      dir: localeDir(locale),
      setLocale,
      m,
      tx,
      fill: fillTemplate,
      digits: (value) => (locale === "en" ? String(value) : toFa(value)),
    };
  }, [locale, setLocale]);

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n() {
  const value = useContext(I18nContext);
  if (!value) {
    throw new Error("useI18n must be used within I18nProvider");
  }
  return value;
}
