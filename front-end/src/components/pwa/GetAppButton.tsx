"use client";

import { Download } from "lucide-react";

import { usePwaInstall } from "@/hooks/usePwaInstall";
import { useI18n } from "@/i18n/I18nProvider";
import { openInstallPrompt } from "@/lib/pwa/install";
import { cn } from "@/lib/utils";

export function GetAppButton({ className }: { className?: string }) {
  const { tx } = useI18n();
  const { canOffer } = usePwaInstall();

  if (!canOffer) return null;

  return (
    <button
      type="button"
      onClick={openInstallPrompt}
      className={cn(
        "group mx-auto mt-4 flex w-full max-w-[440px] items-center justify-center gap-2.5 rounded-2xl border border-white/70 bg-white/75 px-4 py-3 text-sm font-semibold text-navy shadow-[0_18px_40px_-28px_rgba(7,20,51,0.55)] backdrop-blur-md transition duration-200 hover:-translate-y-px hover:border-brand/25 hover:bg-white hover:text-brand",
        className,
      )}
    >
      <span className="flex size-8 items-center justify-center rounded-xl bg-brand text-white shadow-[0_10px_20px_-12px_rgba(0,71,255,0.9)] transition group-hover:bg-brand-600">
        <Download className="size-4" strokeWidth={1.9} />
      </span>
      <span>{tx("دریافت اپ", "Get the app")}</span>
    </button>
  );
}
