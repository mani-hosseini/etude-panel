"use client";

import { Suspense, useEffect, type ReactNode } from "react";

import { SessionKeeper } from "@/components/auth/SessionKeeper";
import { NotificationClickTracker } from "@/components/notifications/NotificationClickTracker";
import { NotificationPermissionPrompt } from "@/components/notifications/NotificationPermissionPrompt";
import { InstallPrompt } from "@/components/pwa/InstallPrompt";
import { syncCurrentDeviceSubscription } from "@/lib/pwa/push";

export function PWAProvider({ children }: { children: ReactNode }) {
  useEffect(() => {
    const local =
      window.location.hostname === "localhost" ||
      window.location.hostname === "127.0.0.1";
    if (process.env.NODE_ENV !== "production" && !local) return;
    if (!("serviceWorker" in navigator)) return;

    const hadController = Boolean(navigator.serviceWorker.controller);
    navigator.serviceWorker
      .register("/sw.js", { scope: "/", updateViaCache: "none" })
      .then((registration) => {
        void registration.update();
      })
      .catch(() => {
        // A failed registration leaves the site as a normal website.
      });

    const onMessage = (event: MessageEvent) => {
      if (event.data?.type === "SW_UPDATED" && hadController) {
        window.location.reload();
      }
      if (event.data?.type === "PUSH_SUBSCRIPTION_CHANGE") {
        void syncCurrentDeviceSubscription().catch(() => undefined);
      }
    };
    navigator.serviceWorker.addEventListener("message", onMessage);
    return () => {
      navigator.serviceWorker.removeEventListener("message", onMessage);
    };
  }, []);

  return (
    <>
      {children}
      <SessionKeeper />
      <InstallPrompt />
      <NotificationPermissionPrompt />
      <Suspense fallback={null}>
        <NotificationClickTracker />
      </Suspense>
    </>
  );
}
