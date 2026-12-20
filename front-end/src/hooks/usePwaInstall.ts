"use client";

import { useEffect, useState } from "react";

import { useHydrated } from "@/hooks/useHydrated";
import {
  isIosBrowser,
  isStandaloneApp,
  type BeforeInstallPromptEvent,
} from "@/lib/pwa/install";

export function usePwaInstall() {
  const hydrated = useHydrated();
  const [installEvent, setInstallEvent] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [installed, setInstalled] = useState(false);

  const standalone = hydrated && (installed || isStandaloneApp());
  const ios = hydrated && isIosBrowser();
  const canOffer = hydrated && !standalone;

  useEffect(() => {
    if (isStandaloneApp()) return;

    const onPrompt = (event: Event) => {
      event.preventDefault();
      setInstallEvent(event as BeforeInstallPromptEvent);
    };
    const onInstalled = () => {
      setInstallEvent(null);
      setInstalled(true);
    };

    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  const promptInstall = async () => {
    if (!installEvent) return "unavailable" as const;
    await installEvent.prompt();
    const choice = await installEvent.userChoice;
    setInstallEvent(null);
    return choice.outcome;
  };

  return {
    hydrated,
    canOffer,
    standalone,
    ios,
    installEvent,
    promptInstall,
  };
}
