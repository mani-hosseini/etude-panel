"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import {
  Bell,
  BookOpen,
  CalendarDays,
  MessageCircle,
  ShieldCheck,
} from "lucide-react";

import { EtudeLogo } from "@/components/brand/EtudeLogo";
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { useHydrated } from "@/hooks/useHydrated";
import { useI18n } from "@/i18n/I18nProvider";
import { getAdminAccessToken } from "@/lib/api/admin-tokens";
import { getStoredAccessToken } from "@/lib/api/student-tokens";
import { isIosBrowser, isLoginPath, isStandaloneApp } from "@/lib/pwa/install";
import {
  currentPushSubscription,
  getNotificationStatus,
  pushSupported,
  subscribeCurrentDevice,
  syncCurrentDeviceSubscription,
  type NotificationDeviceStatus,
} from "@/lib/pwa/push";

const LATER_PREFIX = "etude-notification-later:";

function panelKey(pathname: string) {
  return pathname.startsWith("/admin") ? "admin" : "student";
}

function isSignedInPanel(pathname: string) {
  if (isLoginPath(pathname)) return false;
  if (pathname.startsWith("/admin")) return Boolean(getAdminAccessToken());
  return (
    (pathname.startsWith("/dashboard") || pathname.startsWith("/teacher")) &&
    Boolean(getStoredAccessToken())
  );
}

function laterStorageKey(pathname: string) {
  const token = pathname.startsWith("/admin")
    ? getAdminAccessToken()
    : getStoredAccessToken();
  return `${LATER_PREFIX}${panelKey(pathname)}:${token?.slice(-12) ?? "anon"}`;
}

export function NotificationPermissionPrompt() {
  const { tx } = useI18n();
  const pathname = usePathname();
  const hydrated = useHydrated();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [denied, setDenied] = useState(false);
  const [needsInstall, setNeedsInstall] = useState(false);
  const [status, setStatus] = useState<NotificationDeviceStatus | null>(null);
  const signedIn = hydrated && isSignedInPanel(pathname);

  useEffect(() => {
    if (!signedIn) return;

    let cancelled = false;
    const timer = window.setTimeout(() => {
      void (async () => {
        const iosNeedsInstall = isIosBrowser() && !isStandaloneApp();
        if (!pushSupported() && !iosNeedsInstall) return;

        try {
          if (pushSupported() && Notification.permission === "granted") {
            const existing = await currentPushSubscription();
            if (existing) {
              await syncCurrentDeviceSubscription();
              return;
            }
            await subscribeCurrentDevice();
            return;
          }
        } catch {
          // Fall through to the permission sheet if silent subscribe fails.
        }

        if (cancelled) return;
        if (window.sessionStorage.getItem(laterStorageKey(pathname)) === "1") {
          return;
        }

        const subscription = pushSupported()
          ? await currentPushSubscription().catch(() => null)
          : null;
        const nextStatus = await getNotificationStatus(
          subscription?.endpoint,
        ).catch(() => null);
        if (cancelled) return;

        setStatus(nextStatus);
        setDenied(pushSupported() && Notification.permission === "denied");
        setNeedsInstall(iosNeedsInstall);
        setError("");
        setOpen(true);
      })();
    }, 700);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [pathname, signedIn]);

  const dismissLater = () => {
    window.sessionStorage.setItem(laterStorageKey(pathname), "1");
    setOpen(false);
  };

  const enable = async () => {
    setBusy(true);
    setError("");
    try {
      await subscribeCurrentDevice();
      setOpen(false);
    } catch (caught) {
      setDenied(pushSupported() && Notification.permission === "denied");
      setError(
        caught instanceof Error
          ? caught.message
          : tx("فعال‌سازی اعلان انجام نشد.", "Could not enable alerts."),
      );
    } finally {
      setBusy(false);
    }
  };

  const otherDevices = (status?.deviceCount ?? 0) > 0;
  const hasHistory = (status?.inboxCount ?? 0) > 0;

  const benefits = [
    {
      icon: CalendarDays,
      title: tx("یادآوری کلاس", "Class reminders"),
      text: tx("قبل از شروع جلسه خبرتان می‌کنیم.", "We remind you before class."),
    },
    {
      icon: BookOpen,
      title: tx("تکلیف جدید", "New assignments"),
      text: tx("تمرین و فایل جلسه را از دست نمی‌دهید.", "You will not miss practice or session files."),
    },
    {
      icon: MessageCircle,
      title: tx("پیام استاد", "Teacher notes"),
      text: tx("بازخورد و اطلاعیه‌ها همان لحظه می‌رسند.", "Feedback and academy notes arrive right away."),
    },
  ];

  return (
    <AlertDialog
      open={open && signedIn}
      onOpenChange={(next) => {
        if (!next) dismissLater();
      }}
    >
      <AlertDialogContent className="flex max-h-[min(92dvh,640px)] w-[calc(100%-1.25rem)] max-w-[420px] flex-col gap-0 overflow-hidden rounded-[1.6rem] border-0 bg-white p-0 shadow-[0_50px_120px_-48px_rgba(7,20,51,0.78)] ring-1 ring-white/80 sm:rounded-[2rem]">
        <div className="relative shrink-0 overflow-hidden bg-[#071433] px-5 pt-5 pb-5 text-white sm:px-7 sm:pt-6">
          <div
            aria-hidden
            className="pointer-events-none absolute -top-16 end-0 size-40 rounded-full bg-brand/45 blur-3xl"
          />
          <div className="relative flex items-center gap-3">
            <span className="flex size-11 items-center justify-center rounded-2xl bg-white shadow-[0_12px_28px_-16px_rgba(0,0,0,0.7)] sm:size-12">
              <EtudeLogo size={36} priority />
            </span>
            <div className="min-w-0 text-start">
              <p className="font-display text-[11px] font-semibold tracking-[0.22em] text-white/55">
                ETUDE ALERTS
              </p>
              <p className="text-sm font-medium text-white/90">
                {tx("اجازه اعلان برای این دستگاه", "Allow alerts on this device")}
              </p>
            </div>
          </div>
          <AlertDialogTitle className="relative mt-4 text-start text-[1.35rem] leading-snug font-bold text-white sm:text-[1.55rem]">
            {tx("اعلان‌های اتود را روشن کنید", "Turn on ETUDE alerts")}
          </AlertDialogTitle>
          <AlertDialogDescription className="relative mt-1.5 text-start text-sm leading-6 text-white/70">
            {otherDevices
              ? tx(
                  "اعلان حساب شما روی دستگاه دیگری فعال است. تاریخچه پیام‌ها همین‌جا می‌ماند؛ برای دریافت روی این دستگاه هم اجازه بدهید.",
                  "Your account already has alerts on another device. History stays here; allow this device too so messages can arrive.",
                )
              : tx(
                  "بعد از ورود، اجازه اعلان را بگیرید تا کلاس، تکلیف و پیام استاد را به‌موقع ببینید.",
                  "After sign-in, allow alerts so class, assignment, and teacher messages arrive on time.",
                )}
          </AlertDialogDescription>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4 sm:px-7 sm:py-5">
          {hasHistory ? (
            <p className="mb-3 rounded-2xl bg-brand-50 px-3.5 py-2.5 text-xs leading-6 text-brand-700">
              {tx(
                "اعلان‌های قبلی شما در پنل محفوظ است و با ورود از این دستگاه هم نمایش داده می‌شود.",
                "Your earlier alerts stay in the panel and still appear after signing in on this device.",
              )}
            </p>
          ) : null}

          <ul className="space-y-2">
            {benefits.map((item) => (
              <li
                key={item.title}
                className="flex items-start gap-3 rounded-2xl bg-[#f4f7fc] px-3 py-3"
              >
                <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-white text-brand shadow-sm ring-1 ring-slate-200/80">
                  <item.icon className="size-4" strokeWidth={1.8} />
                </span>
                <span className="min-w-0">
                  <span className="block text-sm font-semibold text-navy">
                    {item.title}
                  </span>
                  <span className="mt-0.5 block text-xs leading-5 text-slate-500">
                    {item.text}
                  </span>
                </span>
              </li>
            ))}
          </ul>

          <div className="mt-3 flex items-start gap-3 rounded-2xl border border-slate-200 px-3 py-3">
            <ShieldCheck className="mt-0.5 size-4 shrink-0 text-brand" />
            <p className="text-xs leading-5 text-slate-500">
              {needsInstall
                ? tx(
                    "در آیفون اول اپ را به صفحه اصلی اضافه کنید، بعد اجازه اعلان را بدهید.",
                    "On iPhone, add the app to the Home Screen first, then allow notifications.",
                  )
                : denied
                  ? tx(
                      "اجازه اعلان در مرورگر بسته شده. از تنظیمات سایت، Notifications را Allow کنید و دوباره تلاش کنید.",
                      "Notifications are blocked in the browser. Allow them in site settings, then try again.",
                    )
                  : tx(
                      "مرورگر یک پنجره اجازه نشان می‌دهد. با تأیید آن، همین دستگاه هم به حساب شما وصل می‌شود.",
                      "The browser will ask for permission. After you allow it, this device is linked to your account.",
                    )}
            </p>
          </div>

          {error ? (
            <p className="mt-3 rounded-2xl bg-rose-50 px-3 py-2 text-xs leading-6 text-rose-600">
              {error}
            </p>
          ) : null}
        </div>

        <div className="shrink-0 border-t border-slate-100 px-5 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))] sm:px-7 sm:pb-5">
          <Button
            type="button"
            size="lg"
            className="h-12 w-full rounded-2xl bg-gradient-to-l from-brand-700 to-brand text-base shadow-[0_18px_36px_-16px_rgba(0,71,255,0.95)] sm:h-[3.15rem]"
            disabled={busy || needsInstall}
            onClick={() => void enable()}
          >
            <Bell className="size-4" />
            {busy
              ? tx("در حال فعال‌سازی…", "Enabling…")
              : tx("اجازه می‌دهم و فعال شود", "Allow and enable")}
          </Button>
          <button
            type="button"
            className="mt-2 w-full border-0 bg-transparent p-0 text-center text-sm font-medium text-slate-500 shadow-none outline-none ring-0 hover:bg-transparent hover:text-brand focus:outline-none focus-visible:outline-none"
            onClick={dismissLater}
          >
            {tx("بعداً یادآوری کن", "Remind me later")}
          </button>
        </div>
      </AlertDialogContent>
    </AlertDialog>
  );
}
