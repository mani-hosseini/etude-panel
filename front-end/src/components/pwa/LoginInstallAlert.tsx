"use client";

import { useEffect, useState } from "react";
import { Download, Share, Smartphone, X } from "lucide-react";

import { EtudeLogo } from "@/components/brand/EtudeLogo";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { useHydrated } from "@/hooks/useHydrated";
import { useI18n } from "@/i18n/I18nProvider";
import {
  isIosBrowser,
  isStandaloneApp,
  type BeforeInstallPromptEvent,
} from "@/lib/pwa/install";

const DISMISS_KEY = "etude-login-install-dismissed";

export function LoginInstallAlert() {
  const { tx } = useI18n();
  const hydrated = useHydrated();
  const [open, setOpen] = useState(false);
  const [installEvent, setInstallEvent] =
    useState<BeforeInstallPromptEvent | null>(null);
  const iosHelp = hydrated && isIosBrowser();
  const [hint, setHint] = useState("");

  useEffect(() => {
    if (isStandaloneApp()) return;
    if (window.sessionStorage.getItem(DISMISS_KEY) === "1") return;

    const onPrompt = (event: Event) => {
      event.preventDefault();
      setInstallEvent(event as BeforeInstallPromptEvent);
    };
    window.addEventListener("beforeinstallprompt", onPrompt);
    const timer = window.setTimeout(() => setOpen(true), 450);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("beforeinstallprompt", onPrompt);
    };
  }, []);

  const dismiss = () => {
    window.sessionStorage.setItem(DISMISS_KEY, "1");
    setOpen(false);
    setHint("");
  };

  const download = async () => {
    if (installEvent) {
      await installEvent.prompt();
      const choice = await installEvent.userChoice;
      if (choice.outcome === "accepted") {
        setOpen(false);
        return;
      }
      setInstallEvent(null);
      setHint(
        tx(
          "نصب انجام نشد. هر وقت خواستید دوباره دانلود مستقیم را بزنید.",
          "Install was cancelled. Tap direct download whenever you want.",
        ),
      );
      return;
    }
    if (iosHelp) {
      setHint(
        tx(
          "در آیفون دکمه اشتراک‌گذاری را بزنید و Add to Home Screen را انتخاب کنید.",
          "On iPhone, tap Share, then choose Add to Home Screen.",
        ),
      );
      return;
    }
    setHint(
      tx(
        "اگر پنجره نصب باز نشد، از منوی مرورگر گزینه نصب برنامه را انتخاب کنید.",
        "If the install window does not open, use Install app in the browser menu.",
      ),
    );
  };

  return (
    <AlertDialog
      open={open}
      onOpenChange={(next) => {
        if (!next) dismiss();
      }}
    >
      <AlertDialogContent className="max-w-[440px] gap-0 overflow-hidden rounded-[2rem] border-0 bg-white p-0 shadow-[0_40px_90px_-48px_rgba(7,20,51,0.65)] ring-1 ring-white">
        <div className="relative overflow-hidden bg-[#071433] px-7 pt-7 pb-5 text-white sm:px-8">
          <div
            aria-hidden
            className="pointer-events-none absolute -top-16 end-6 size-40 rounded-full bg-brand/40 blur-3xl"
          />
          <AlertDialogCancel
            className="absolute end-4 top-4 size-8 rounded-full border-0 bg-white/10 p-0 text-white/80 shadow-none hover:bg-white/20 hover:text-white"
            aria-label={tx("بستن", "Dismiss")}
          >
            <X className="size-4" />
          </AlertDialogCancel>

          <div className="relative flex items-center gap-3 pe-10">
            <EtudeLogo
              size={48}
              priority
              className="size-12 shrink-0 rounded-full"
            />
            <div className="min-w-0 text-start">
              <p className="font-display text-[11px] font-semibold tracking-[0.22em] text-white/55">
                ETUDE APP
              </p>
              <p className="text-sm font-medium text-white/90">
                {tx("نصب مستقیم پنل", "Direct panel install")}
              </p>
            </div>
          </div>

          <AlertDialogTitle className="relative mt-5 text-start text-[1.65rem] leading-tight font-bold text-white">
            {tx("اپ اتود را داشته باش", "Get the ETUDE app")}
          </AlertDialogTitle>
          <AlertDialogDescription className="relative mt-2 max-w-sm text-start text-sm leading-6 text-white/70">
            {tx(
              "پنل را روی گوشی یا کامپیوتر نصب کنید تا مثل یک اپ واقعی باز شود.",
              "Install the panel on your phone or computer so it opens like a real app.",
            )}
          </AlertDialogDescription>
        </div>

        <div className="space-y-3 bg-white px-7 py-6 sm:px-8">
          <div className="flex items-center gap-3 rounded-2xl bg-[#f3f6fb] px-3.5 py-3">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-white text-brand shadow-sm ring-1 ring-slate-200/80">
              <Smartphone className="size-4" strokeWidth={1.75} />
            </span>
            <p className="text-sm font-medium text-navy">
              {tx("دسترسی سریع از صفحه اصلی", "Quick access from the home screen")}
            </p>
          </div>
          <div className="flex items-center gap-3 rounded-2xl bg-[#f3f6fb] px-3.5 py-3">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-white text-brand shadow-sm ring-1 ring-slate-200/80">
              <Download className="size-4" strokeWidth={1.75} />
            </span>
            <p className="text-sm font-medium text-navy">
              {tx("دانلود مستقیم، بدون فروشگاه", "Direct download, no app store")}
            </p>
          </div>
          {iosHelp ? (
            <div className="flex items-center gap-3 rounded-2xl bg-[#f3f6fb] px-3.5 py-3">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-white text-brand shadow-sm ring-1 ring-slate-200/80">
                <Share className="size-4" strokeWidth={1.75} />
              </span>
              <p className="text-sm font-medium text-navy">
                {tx("در آیفون از Share نصب کنید", "On iPhone, install from Share")}
              </p>
            </div>
          ) : null}

          <Button
            type="button"
            size="lg"
            className="mt-1 h-[3.25rem] w-full rounded-2xl bg-gradient-to-l from-brand-700 to-brand text-base shadow-[0_16px_32px_-18px_rgba(0,71,255,0.9)]"
            onClick={() => void download()}
          >
            <Download className="size-4" />
            {tx("دانلود مستقیم", "Direct download")}
          </Button>
          <AlertDialogCancel className="h-auto w-full rounded-none border-0 bg-transparent p-0 text-sm font-medium text-slate-500 shadow-none hover:bg-transparent hover:text-brand">
            {tx("بعداً وارد می‌شوم", "I'll sign in later")}
          </AlertDialogCancel>
          {hint ? (
            <p className="rounded-2xl bg-brand-50 px-3 py-2 text-xs leading-6 text-brand-700">
              {hint}
            </p>
          ) : null}
        </div>
      </AlertDialogContent>
    </AlertDialog>
  );
}
