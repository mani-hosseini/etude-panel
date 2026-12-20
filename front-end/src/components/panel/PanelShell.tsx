"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, X } from "lucide-react";
import { useEffect, useLayoutEffect, useRef, useState } from "react";

import { EtudeLogo } from "@/components/brand/EtudeLogo";
import { IranClock } from "@/components/calendar/IranClock";
import { LanguageSwitcher } from "@/components/i18n/LanguageSwitcher";
import { PanelSidebar } from "@/components/panel/PanelSidebar";
import { NotificationBell } from "@/components/notifications/NotificationBell";
import { mobileNavItems, panelNavItems } from "@/constants/panel-nav";
import { useI18n } from "@/i18n/I18nProvider";
import { useDashboardQuery } from "@/lib/api/queries";
import { presentText } from "@/lib/format";
import { isNavActive, routes } from "@/lib/routes";
import { cn } from "@/lib/utils";

type PanelShellProps = {
  studentName: string;
  children: React.ReactNode;
};

export function PanelShell({ studentName, children }: PanelShellProps) {
  const pathname = usePathname();
  const { m, fill, locale } = useI18n();
  const scrollerRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [pathForMenu, setPathForMenu] = useState(pathname);
  const dashboard = useDashboardQuery();
  const nextLesson = dashboard.data?.nextLesson;

  if (pathname !== pathForMenu) {
    setPathForMenu(pathname);
    if (open) setOpen(false);
  }

  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [open]);

  useLayoutEffect(() => {
    scrollerRef.current?.scrollTo(0, 0);
  }, [pathname]);

  const activeNav = panelNavItems.find((item) =>
    isNavActive(pathname, item.href),
  );
  const title = pathname.startsWith(routes.notifications)
    ? m.nav.notifications
    : activeNav
      ? m.nav[activeNav.labelKey]
      : m.nav.home;

  return (
    <div className="h-dvh overflow-hidden bg-background">
      <div className="mx-auto flex h-full max-w-360">
        <div className="hidden h-full w-68 shrink-0 lg:block xl:w-72">
          <PanelSidebar studentName={studentName} className="h-full" />
        </div>

        <div
          ref={scrollerRef}
          className="flex min-h-0 min-w-0 flex-1 flex-col overflow-y-auto"
        >
          <header className="sticky top-0 z-30 border-b border-border/80 bg-white">
            <div className="flex items-center justify-between gap-2 px-3 py-2.5 sm:gap-3 sm:px-5 sm:py-3 lg:px-8">
              <div className="flex min-w-0 items-center gap-2 sm:gap-3">
                <button
                  type="button"
                  className="inline-flex size-9 shrink-0 items-center justify-center rounded-xl border border-border bg-white text-navy shadow-sm sm:size-10 lg:hidden"
                  onClick={() => setOpen(true)}
                  aria-label={m.openMenu}
                >
                  <Menu className="size-5" strokeWidth={1.75} />
                </button>
                <div className="flex min-w-0 items-center gap-2 lg:hidden">
                  <EtudeLogo size={32} priority />
                  <div className="min-w-0">
                    <p className="whitespace-nowrap font-display text-xs font-bold tracking-[0.16em] text-brand">
                      {m.brand}
                    </p>
                    <p className="hidden truncate text-[11px] text-muted-foreground min-[400px]:block">
                      {title}
                    </p>
                  </div>
                </div>
                <div className="hidden lg:block">
                  <p className="text-xs text-muted-foreground">{m.studentPanel}</p>
                  <h1 key={title} className="page-title-in text-lg font-bold text-navy">
                    {title}
                  </h1>
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
                <LanguageSwitcher className="max-sm:text-[10px]" />
                <IranClock
                  audience="panel"
                  className="px-2 py-1 sm:px-3 sm:py-1.5"
                />
                {nextLesson ? (
                  <div className="hidden max-w-[min(100%,18rem)] items-center gap-2 rounded-full bg-brand-50 px-3 py-1.5 text-xs font-medium text-brand-700 ring-1 ring-brand-100 sm:flex">
                    <span className="size-1.5 shrink-0 animate-pulse rounded-full bg-brand" />
                    <span className="truncate">
                      {fill(m.nextClass, {
                        title: presentText(nextLesson.title, locale),
                      })}
                    </span>
                  </div>
                ) : null}
                <NotificationBell includeSupport />
              </div>
            </div>
          </header>

          <main className="min-w-0 flex-1 px-3 py-4 pb-[calc(5.75rem+env(safe-area-inset-bottom))] sm:px-5 sm:py-6 lg:px-8 lg:py-8 lg:pb-8">
            <div key={pathname} className="page-enter">
              {children}
            </div>
          </main>

          <footer className="hidden border-t border-border/70 px-8 py-4 text-center text-xs text-muted-foreground lg:block">
            {m.copyright}
          </footer>

          <nav className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-white px-2 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] lg:hidden">
            <div className="grid w-full grid-cols-4">
              {mobileNavItems.map((item) => {
                const Icon = item.icon;
                const active = isNavActive(pathname, item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={cn(
                      "flex w-full flex-col items-center justify-center gap-1 px-2 py-1.5 text-[10px] font-medium transition-colors duration-200 active:scale-[0.98]",
                      active ? "text-brand" : "text-muted-foreground",
                    )}
                  >
                    <Icon
                      className={cn(
                        "size-4 transition-transform duration-200",
                        active && "scale-105",
                      )}
                      strokeWidth={active ? 2 : 1.75}
                    />
                    <span className="truncate">{m.nav[item.labelKey]}</span>
                  </Link>
                );
              })}
            </div>
          </nav>
        </div>
      </div>

      {open ? (
        <div className="fixed inset-0 z-50 lg:hidden">
          <button
            type="button"
            className="fade-in absolute inset-0 bg-navy/45"
            aria-label={m.closeMenu}
            onClick={() => setOpen(false)}
          />
          <div className="drawer-in absolute inset-y-0 start-0 flex w-[min(88vw,300px)] flex-col overflow-hidden shadow-2xl">
            <div className="absolute end-3 top-3 z-10">
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="rounded-lg bg-white/10 p-2 text-white/90 ring-1 ring-white/15 backdrop-blur"
                aria-label={m.close}
              >
                <X className="size-5" />
              </button>
            </div>
            <PanelSidebar
              studentName={studentName}
              className="min-h-0 flex-1"
              onNavigate={() => setOpen(false)}
            />
          </div>
        </div>
      ) : null}
    </div>
  );
}
