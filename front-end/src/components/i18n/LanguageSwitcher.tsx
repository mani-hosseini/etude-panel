"use client";

import { useI18n } from "@/i18n/I18nProvider";
import { cn } from "@/lib/utils";

type LanguageSwitcherProps = {
  className?: string;
};

export function LanguageSwitcher({ className }: LanguageSwitcherProps) {
  const { locale, setLocale, m } = useI18n();

  return (
    <div
      role="group"
      aria-label={m.language}
      className={cn(
        "inline-flex items-center rounded-full bg-slate-100 p-0.5 text-[11px] font-semibold",
        className,
      )}
    >
      <button
        type="button"
        aria-pressed={locale === "fa"}
        onClick={() => setLocale("fa")}
        className={cn(
          "rounded-full px-2 py-1 transition-colors sm:px-2.5",
          locale === "fa"
            ? "bg-white text-navy shadow-sm"
            : "text-slate-500 hover:text-slate-800",
        )}
      >
        فا
      </button>
      <button
        type="button"
        aria-pressed={locale === "en"}
        onClick={() => setLocale("en")}
        className={cn(
          "rounded-full px-2 py-1 font-display tracking-wide transition-colors sm:px-2.5",
          locale === "en"
            ? "bg-white text-navy shadow-sm"
            : "text-slate-500 hover:text-slate-800",
        )}
      >
        EN
      </button>
    </div>
  );
}
