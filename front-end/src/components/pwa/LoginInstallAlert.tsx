"use client";

import { useEffect, useState } from "react";
import {
  Bell,
  Download,
  Share,
  ShieldCheck,
  X,
  Zap,
} from "lucide-react";

import { EtudeLogo } from "@/components/brand/EtudeLogo";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { usePwaInstall } from "@/hooks/usePwaInstall";
import { useI18n } from "@/i18n/I18nProvider";
import { OPEN_INSTALL_EVENT } from "@/lib/pwa/install";

const DISMISS_KEY = "etude-login-install-dismissed";

export function LoginInstallAlert() {
  const { tx } = useI18n();
  const { canOffer, ios, promptInstall } = usePwaInstall();
  const [open, setOpen] = useState(false);
  const [hint, setHint] = useState("");

  useEffect(() => {
    if (!canOffer) return;

    const openFromButton = () => {
      setHint("");
      setOpen(true);
    };
    window.addEventListener(OPEN_INSTALL_EVENT, openFromButton);

    const alreadyDismissed = window.sessionStorage.getItem(DISMISS_KEY) === "1";
    const timer = alreadyDismissed
      ? null
      : window.setTimeout(() => setOpen(true), 450);

    return () => {
      if (timer) window.clearTimeout(timer);
      window.removeEventListener(OPEN_INSTALL_EVENT, openFromButton);
    };
  }, [canOffer]);

  const dismiss = () => {
    window.sessionStorage.setItem(DISMISS_KEY, "1");
    setOpen(false);
    setHint("");
  };

  const download = async () => {
    const outcome = await promptInstall();
    if (outcome === "accepted") {
      setOpen(false);
      return;
    }
    if (outcome === "dismissed") {
      setHint(
        tx(
          "نصب انجام نشد. هر وقت خواستید دوباره دریافت اپ را بزنید.",
          "Install was cancelled. Tap Get the app whenever you want.",
        ),
      );
      return;
    }
    if (ios) {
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

  if (!canOffer) return null;

  const benefits = [
    {
      icon: Zap,
      title: tx("ورود فوری", "Instant access"),
      text: tx("از صفحه اصلی", "From the home screen"),
    },
    {
      icon: Bell,
      title: tx("اعلان کلاس", "Class alerts"),
      text: tx("تکلیف و جلسه", "Homework and sessions"),
    },
    {
      icon: ShieldCheck,
      title: tx("بدون فروشگاه", "No app store"),
      text: tx("نصب مستقیم", "Direct install"),
    },
  ];

  return (
    <AlertDialog
      open={open}
      onOpenChange={(next) => {
        if (!next) dismiss();
      }}
    >
      <AlertDialogContent className="flex max-h-[min(92dvh,640px)] w-[calc(100%-1.25rem)] max-w-[420px] flex-col gap-0 overflow-hidden rounded-[1.6rem] border-0 bg-white p-0 shadow-[0_50px_120px_-48px_rgba(7,20,51,0.78)] ring-1 ring-white/80 sm:rounded-[2rem]">
        <div className="relative shrink-0 overflow-hidden bg-[#071433] px-5 pt-5 pb-5 text-white sm:px-7 sm:pt-6">
          <div
            aria-hidden
            className="pointer-events-none absolute -top-16 end-0 size-40 rounded-full bg-brand/45 blur-3xl"
          />
          <AlertDialogCancel
            className="absolute end-3 top-3 size-8 rounded-full border-0 bg-white/10 p-0 text-white/80 shadow-none hover:bg-white/20 hover:text-white sm:end-4 sm:top-4"
            aria-label={tx("بستن", "Dismiss")}
          >
            <X className="size-4" />
          </AlertDialogCancel>

          <div className="relative flex items-center gap-3 pe-10">
            <span className="flex size-11 items-center justify-center rounded-2xl bg-white shadow-[0_12px_28px_-16px_rgba(0,0,0,0.7)] sm:size-12">
              <EtudeLogo size={36} priority />
            </span>
            <div className="min-w-0 text-start">
              <p className="font-display text-[11px] font-semibold tracking-[0.22em] text-white/55">
                ETUDE APP
              </p>
              <p className="text-sm font-medium text-white/90">
                {tx("نسخه اختصاصی هنرجویان", "The academy companion app")}
              </p>
            </div>
          </div>

          <AlertDialogTitle className="relative mt-4 text-start text-[1.35rem] leading-snug font-bold text-white sm:text-[1.55rem]">
            {tx("اپ اتود را دریافت کنید", "Get the ETUDE app")}
          </AlertDialogTitle>
          <AlertDialogDescription className="relative mt-1.5 text-start text-sm leading-6 text-white/70">
            {tx(
              "یک‌بار نصب کنید تا پنل مثل یک اپ واقعی، سریع و تمام‌صفحه باز شود.",
              "Install once so the panel opens fast, full-screen, and like a real app.",
            )}
          </AlertDialogDescription>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4 sm:px-7 sm:py-5">
          <div className="grid grid-cols-3 gap-2">
            {benefits.map((item) => (
              <div
                key={item.title}
                className="rounded-2xl bg-[#f4f7fc] px-2 py-3 text-center"
              >
                <span className="mx-auto flex size-9 items-center justify-center rounded-xl bg-white text-brand shadow-sm ring-1 ring-slate-200/80">
                  <item.icon className="size-4" strokeWidth={1.8} />
                </span>
                <p className="mt-2 text-[11px] leading-4 font-semibold text-navy sm:text-xs">
                  {item.title}
                </p>
                <p className="mt-0.5 hidden text-[10px] leading-4 text-slate-500 sm:block">
                  {item.text}
                </p>
              </div>
            ))}
          </div>

          {ios ? (
            <div className="mt-3 flex items-center gap-3 rounded-2xl bg-[#f4f7fc] px-3.5 py-3">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-white text-brand shadow-sm ring-1 ring-slate-200/80">
                <Share className="size-4" strokeWidth={1.8} />
              </span>
              <p className="text-xs leading-5 text-navy">
                {tx(
                  "در آیفون از Share و Add to Home Screen نصب کنید.",
                  "On iPhone, use Share, then Add to Home Screen.",
                )}
              </p>
            </div>
          ) : null}

          {hint ? (
            <p className="mt-3 rounded-2xl bg-brand-50 px-3 py-2 text-xs leading-6 text-brand-700">
              {hint}
            </p>
          ) : null}
        </div>

        <div className="shrink-0 border-t border-slate-100 px-5 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))] sm:px-7 sm:pb-5">
          <Button
            type="button"
            size="lg"
            className="h-12 w-full rounded-2xl bg-gradient-to-l from-brand-700 to-brand text-base shadow-[0_18px_36px_-16px_rgba(0,71,255,0.95)] sm:h-[3.15rem]"
            onClick={() => void download()}
          >
            <Download className="size-4" />
            {tx("دریافت اپ", "Get the app")}
          </Button>
          <p className="mt-2 text-center text-[11px] font-medium text-slate-400">
            {tx("رایگان · چند ثانیه · گوشی و کامپیوتر", "Free · seconds · phone and desktop")}
          </p>
          <button
            type="button"
            className="mt-2 w-full border-0 bg-transparent p-0 text-center text-sm font-medium text-slate-500 shadow-none outline-none ring-0 hover:bg-transparent hover:text-brand focus:outline-none focus-visible:outline-none"
            onClick={dismiss}
          >
            {tx("بعداً وارد می‌شوم", "I'll sign in later")}
          </button>
        </div>
      </AlertDialogContent>
    </AlertDialog>
  );
}
