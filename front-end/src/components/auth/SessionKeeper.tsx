"use client";

import { useEffect } from "react";

import { adminApi } from "@/lib/api/admin-client";
import { getAdminRefreshToken } from "@/lib/api/admin-tokens";
import { api } from "@/lib/api/client";
import { getStoredRefreshToken } from "@/lib/api/student-tokens";
import { startSessionSyncBus } from "@/lib/api/session-sync";

async function resumeSessions() {
  startSessionSyncBus();
  const path = window.location.pathname;
  const tasks: Promise<unknown>[] = [];

  if (
    getStoredRefreshToken() &&
    (path.startsWith("/dashboard") || path.startsWith("/teacher"))
  ) {
    tasks.push(api.me());
  }
  if (getAdminRefreshToken() && path.startsWith("/admin") && path !== "/admin/login") {
    tasks.push(adminApi.me());
  }

  await Promise.allSettled(tasks);
}

export function SessionKeeper() {
  useEffect(() => {
    const onResume = () => {
      if (document.visibilityState === "hidden") return;
      void resumeSessions();
    };

    startSessionSyncBus();
    void resumeSessions();
    document.addEventListener("visibilitychange", onResume);
    window.addEventListener("pageshow", onResume);
    window.addEventListener("online", onResume);
    window.addEventListener("focus", onResume);
    return () => {
      document.removeEventListener("visibilitychange", onResume);
      window.removeEventListener("pageshow", onResume);
      window.removeEventListener("online", onResume);
      window.removeEventListener("focus", onResume);
    };
  }, []);

  return null;
}
