export const LOCALES = ["fa", "en"] as const;

export type Locale = (typeof LOCALES)[number];

export const LOCALE_COOKIE = "etude_locale";

export function resolveLocale(value: string | undefined | null): Locale {
  return value === "en" ? "en" : "fa";
}

export function localeDir(locale: Locale): "rtl" | "ltr" {
  return locale === "en" ? "ltr" : "rtl";
}

export function localeLang(locale: Locale): "fa" | "en" {
  return locale === "en" ? "en" : "fa";
}

export type Widen<T> = T extends string
  ? string
  : T extends number
    ? number
    : T extends boolean
      ? boolean
      : { [K in keyof T]: Widen<T[K]> };
