"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";

import { EtudeLogo } from "@/components/brand/EtudeLogo";
import { TeacherShell } from "@/components/teacher/TeacherShell";
import { SessionProvider } from "@/components/panel/SessionProvider";
import { useI18n } from "@/i18n/I18nProvider";
import { api } from "@/lib/api/client";
import {
  getServerSession,
  getSession,
  isTeacherSession,
  saveSession,
  sessionHome,
  subscribeSession,
} from "@/lib/auth";
import { localizedPersonName } from "@/lib/teacher-studio";
import { routes } from "@/lib/routes";

export function TeacherAuthGate({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const { tx, locale } = useI18n();
  const [hydrated, setHydrated] = useState(false);
  const session = useSyncExternalStore(
    subscribeSession,
    getSession,
    getServerSession,
  );

  useEffect(() => {
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    if (!session) {
      router.replace(routes.login);
      return;
    }
    if (!isTeacherSession(session)) {
      router.replace(sessionHome(session));
    }
  }, [hydrated, session, router]);

  useEffect(() => {
    if (!hydrated || !session || !isTeacherSession(session)) return;
    let cancelled = false;
    api
      .me()
      .then((me) => {
        if (cancelled) return;
        const next = me.session;
        if (
          (next.firstNameEn ?? null) === (session.firstNameEn ?? null) &&
          (next.lastNameEn ?? null) === (session.lastNameEn ?? null) &&
          next.displayName === session.displayName
        ) {
          return;
        }
        saveSession({
          ...session,
          firstName: next.firstName,
          lastName: next.lastName,
          firstNameEn: next.firstNameEn ?? null,
          lastNameEn: next.lastNameEn ?? null,
          displayName: next.displayName,
          studentCode: next.studentCode,
        });
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [hydrated, session]);

  if (!hydrated || !session || !isTeacherSession(session)) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-background">
        <div className="flex flex-col items-center gap-3">
          <EtudeLogo size={72} />
          <p className="text-sm text-muted-foreground">
            {tx("در حال بارگذاری پنل استاد…", "Loading the teacher panel…")}
          </p>
        </div>
      </div>
    );
  }

  return (
    <SessionProvider session={session}>
      <TeacherShell teacherName={localizedPersonName(session, locale)}>
        {children}
      </TeacherShell>
    </SessionProvider>
  );
}
