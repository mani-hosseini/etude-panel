"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { Download, Share, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { useHydrated } from "@/hooks/useHydrated";
import { useI18n } from "@/i18n/I18nProvider";
import {
  isIosBrowser,
  isLoginPath,
  isStandaloneApp,
  type BeforeInstallPromptEvent,
} from "@/lib/pwa/install";

const DISMISS_KEY = "etude-pwa-install-dismissed";
const DISMISS_FOR_MS = 14 * 24 * 60 * 60 * 1000;

function dismissedRecently() {
  const raw = window.localStorage.getItem(DISMISS_KEY);
  if (!raw) return false;
  const at = Number(raw);
  return Number.isFinite(at) && Date.now() - at < DISMISS_FOR_MS;
}

export function InstallPrompt() {
  const { tx } = useI18n();
  const pathname = usePathname();
  const hydrated = useHydrated();
  const [installEvent, setInstallEvent] = useState<BeforeInstallPromptEvent | null>(
    null,
  );
  const [iosDismissed, setIosDismissed] = useState(false);
  const showIosHelp =
    hydrated &&
    isIosBrowser() &&
    !iosDismissed &&
    !isLoginPath(pathname) &&
    !isStandaloneApp() &&
    !dismissedRecently();

  useEffect(() => {
    if (isLoginPath(pathname) || isStandaloneApp() || dismissedRecently()) return;

    const onPrompt = (event: Event) => {
      event.preventDefault();
      setInstallEvent(event as BeforeInstallPromptEvent);
    };
    const onInstalled = () => {
      setInstallEvent(null);
      setIosDismissed(true);
    };

    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);

    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, [pathname]);

  const visible =
    !isLoginPath(pathname) && (Boolean(installEvent) || showIosHelp);
  if (!visible) return null;

  const dismiss = () => {
    window.localStorage.setItem(DISMISS_KEY, String(Date.now()));
    setInstallEvent(null);
    setIosDismissed(true);
  };

  const install = async () => {
    if (!installEvent) return;
    await installEvent.prompt();
    const choice = await installEvent.userChoice;
    if (choice.outcome === "dismissed") dismiss();
    setInstallEvent(null);
  };

  return (
    <div className="fixed inset-x-3 bottom-[calc(5.5rem+env(safe-area-inset-bottom))] z-40 lg:bottom-4 lg:left-auto lg:right-4 lg:max-w-sm">
      <div className="rounded-2xl border border-brand/20 bg-white p-4 shadow-lift">
        <div className="flex items-start gap-3">
          <Image
            src="/icons/icon-192.png"
            alt=""
            width={44}
            height={44}
            className="size-11 shrink-0 rounded-xl"
          />
          <div className="min-w-0 flex-1">
            <p className="text-sm font-bold text-slate-900">
              {tx("نصب اپ اتود", "Install ETUDE")}
            </p>
            <p className="mt-1 text-xs leading-6 text-slate-500">
              {showIosHelp
                ? tx(
                    "در آیفون دکمهٔ اشتراک‌گذاری را بزنید و Add to Home Screen را انتخاب کنید.",
                    "On iPhone, tap Share, then choose Add to Home Screen.",
                  )
                : tx(
                    "اتود را روی صفحهٔ اصلی گوشی بگذارید تا مثل اپ باز شود.",
                    "Add ETUDE to your home screen so it opens like an app.",
                  )}
            </p>
          </div>
          <button
            type="button"
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            aria-label={tx("بستن", "Dismiss")}
            onClick={dismiss}
          >
            <X className="size-4" />
          </button>
        </div>
        {installEvent ? (
          <Button type="button" className="mt-3 w-full rounded-xl" onClick={install}>
            <Download className="size-4" />
            {tx("نصب", "Install")}
          </Button>
        ) : (
          <p className="mt-3 flex items-center gap-2 text-xs font-semibold text-brand">
            <Share className="size-4" />
            {tx("Share ← Add to Home Screen", "Share → Add to Home Screen")}
          </p>
        )}
      </div>
    </div>
  );
}
