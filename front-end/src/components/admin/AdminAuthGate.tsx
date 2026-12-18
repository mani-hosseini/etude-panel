"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { usePathname, useRouter } from "next/navigation";

import { EtudeLogo } from "@/components/brand/EtudeLogo";
import { useI18n } from "@/i18n/I18nProvider";
import { adminApi } from "@/lib/api/admin-client";
import { saveAdminSession } from "@/lib/auth/admin-auth";
import { localizedPersonName } from "@/lib/teacher-studio";
import { AdminShell } from "@/components/admin/AdminShell";
import {
  getAdminSession,
  getServerAdminSession,
  subscribeAdminSession,
} from "@/lib/auth/admin-auth";
import { adminRoutes } from "@/lib/routes";

export function AdminAuthGate({ children }: { children: React.ReactNode }) {
  const { m, tx, locale } = useI18n();
  const router = useRouter();
  const pathname = usePathname();
  const [hydrated, setHydrated] = useState(false);
  const session = useSyncExternalStore(
    subscribeAdminSession,
    getAdminSession,
    getServerAdminSession,
  );
  const isLoginPage = pathname === adminRoutes.login;

  useEffect(() => {
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    if (!session && !isLoginPage) {
      router.replace(adminRoutes.login);
    }
    if (session && isLoginPage) {
      router.replace(adminRoutes.root);
    }
  }, [hydrated, session, isLoginPage, router]);

  useEffect(() => {
    if (!hydrated || !session) return;
    let cancelled = false;
    adminApi
      .me()
      .then((me) => {
        if (cancelled || !me.session) return;
        const next = me.session;
        if (
          (next.firstNameEn ?? null) === (session.firstNameEn ?? null) &&
          (next.lastNameEn ?? null) === (session.lastNameEn ?? null) &&
          next.displayName === session.displayName
        ) {
          return;
        }
        saveAdminSession({
          ...session,
          firstName: next.firstName,
          lastName: next.lastName,
          firstNameEn: next.firstNameEn ?? null,
          lastNameEn: next.lastNameEn ?? null,
          displayName: next.displayName || session.displayName,
        });
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [hydrated, session]);

  if (!hydrated) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-[#eef1f8]">
        <div className="flex flex-col items-center gap-3">
          <EtudeLogo size={72} />
          <p className="text-sm text-slate-500">{m.action.loading}</p>
        </div>
      </div>
    );
  }

  if (isLoginPage) {
    return <>{children}</>;
  }

  if (!session) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-[#eef1f8]">
        <div className="flex flex-col items-center gap-3">
          <EtudeLogo size={72} />
          <p className="text-sm text-slate-500">
            {tx("در حال انتقال به ورود…", "Taking you to sign in…")}
          </p>
        </div>
      </div>
    );
  }

  return (
    <AdminShell adminName={localizedPersonName(session, locale)}>
      {children}
    </AdminShell>
  );
}
