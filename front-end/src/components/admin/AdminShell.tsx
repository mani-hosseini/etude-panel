"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BookOpen,
  ClipboardCheck,
  LayoutDashboard,
  ListTodo,
  Menu,
  PhoneCall,
  ScrollText,
  Users,
  X,
} from "lucide-react";
import { useEffect, useLayoutEffect, useRef, useState } from "react";

import { AdminSidebar } from "@/components/admin/AdminSidebar";
import { IranClock } from "@/components/calendar/IranClock";
import { EtudeLogo } from "@/components/brand/EtudeLogo";
import { toFa } from "@/lib/format";
import { useAdminSupportStatsQuery } from "@/lib/api/admin-queries";
import { adminRoutes, isNavActive } from "@/lib/routes";
import { cn } from "@/lib/utils";

const mobileNav = [
  { href: adminRoutes.root, label: "صفحه اصلی", icon: LayoutDashboard },
  { href: adminRoutes.courses, label: "دوره‌ها", icon: BookOpen },
  { href: adminRoutes.exams, label: "آزمون‌ها", icon: ClipboardCheck },
  { href: adminRoutes.users, label: "کاربران", icon: Users },
  { href: adminRoutes.logs, label: "لاگ", icon: ScrollText },
  { href: adminRoutes.registrations, label: "CRM", icon: PhoneCall },
  { href: adminRoutes.tasks, label: "تسک‌ها", icon: ListTodo },
] as const;

function resolveTitle(pathname: string) {
  if (pathname.startsWith(adminRoutes.courses)) {
    if (pathname.includes("/sessions/")) return "محتوای جلسه";
    if (pathname.endsWith("/new")) return "دوره جدید";
    if (pathname !== adminRoutes.courses) return "جزئیات دوره";
    return "دوره‌ها";
  }
  if (pathname.startsWith(adminRoutes.exams)) {
    if (pathname.endsWith("/new")) return "آزمون جدید";
    if (pathname !== adminRoutes.exams) return "جزئیات آزمون";
    return "آزمون‌ها";
  }
  if (pathname.startsWith(adminRoutes.registrations)) {
    if (pathname !== adminRoutes.registrations) return "پرونده CRM";
    return "CRM";
  }
  if (pathname.startsWith(adminRoutes.tasks)) return "تسک‌ها";
  if (pathname.startsWith(adminRoutes.support)) {
    if (pathname !== adminRoutes.support) return "تیکت پشتیبانی";
    return "پشتیبانی";
  }
  if (pathname.startsWith(adminRoutes.logs)) return "لاگ";
  if (pathname.startsWith(adminRoutes.calendar)) return "تقویم";
  if (pathname.startsWith(adminRoutes.sales)) return "فروش";
  return (
    mobileNav.find((item) => isNavActive(pathname, item.href))?.label ??
    "صفحه اصلی"
  );
}

type AdminShellProps = {
  adminName: string;
  children: React.ReactNode;
};

export function AdminShell({ adminName, children }: AdminShellProps) {
  const pathname = usePathname();
  const scrollerRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [pathForMenu, setPathForMenu] = useState(pathname);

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

  const title = resolveTitle(pathname);
  const pendingSupport = useAdminSupportStatsQuery().data?.pending ?? 0;

  return (
    <div dir="rtl" className="h-dvh overflow-hidden bg-[#eef1f8] text-slate-900">
      <div className="mx-auto flex h-full max-w-360 flex-row">
        <div className="hidden h-full w-64 shrink-0 lg:block xl:w-72">
          <AdminSidebar adminName={adminName} className="h-full" />
        </div>

        <div
          ref={scrollerRef}
          className="flex min-h-0 min-w-0 flex-1 flex-col overflow-y-auto"
        >
          <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white">
            <div className="flex items-center justify-between gap-3 px-3 py-3 sm:px-5 lg:px-8">
              <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
                <button
                  type="button"
                  className="inline-flex size-10 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 shadow-sm transition hover:bg-slate-50 lg:hidden"
                  onClick={() => setOpen(true)}
                  aria-label="باز کردن منو"
                >
                  <Menu className="size-5" strokeWidth={1.75} />
                </button>
                <div className="flex min-w-0 items-center gap-2 lg:hidden">
                  <EtudeLogo size={34} />
                  <div className="min-w-0">
                    <p className="font-display text-xs font-bold tracking-[0.18em] text-brand">
                      ETUDE
                    </p>
                    <p className="truncate text-[11px] text-slate-500">{title}</p>
                  </div>
                </div>
                <div className="hidden lg:block">
                  <p className="text-xs font-medium text-slate-400">
                    پنل مدیریت
                  </p>
                  <h1
                    key={title}
                    className="page-title-in text-lg font-bold tracking-tight text-slate-900"
                  >
                    {title}
                  </h1>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <IranClock audience="admin" />
                {pendingSupport > 0 ? (
                  <Link
                    href={adminRoutes.support}
                    className="hidden items-center gap-1.5 rounded-full bg-amber-50 px-3 py-1.5 text-xs font-medium text-amber-800 ring-1 ring-amber-100 sm:flex"
                  >
                    {toFa(pendingSupport)} تیکت منتظر پاسخ
                  </Link>
                ) : null}
                <div className="hidden items-center gap-2 rounded-full border border-brand/15 bg-brand/5 px-3 py-1.5 text-xs font-medium text-brand sm:flex">
                  <span className="size-1.5 rounded-full bg-brand" />
                  آنلاین
                </div>
              </div>
            </div>
          </header>

          <main className="flex-1 px-3 py-5 pb-24 text-right sm:px-5 sm:py-6 lg:px-8 lg:py-8 lg:pb-8">
            <div key={pathname} className="page-enter">
              {children}
            </div>
          </main>

          <nav className="fixed inset-x-0 bottom-0 z-30 border-t border-slate-200 bg-white px-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] pt-2 lg:hidden">
            <div className="mx-auto grid max-w-lg grid-cols-7 gap-1">
              {mobileNav.map((item) => {
                const Icon = item.icon;
                const active = isNavActive(pathname, item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={cn(
                      "flex flex-col items-center gap-1 rounded-2xl px-1 py-2 text-[10px] font-medium transition-colors duration-200 active:scale-[0.98]",
                      active
                        ? "bg-brand/10 text-brand"
                        : "text-slate-500 hover:bg-slate-100",
                    )}
                  >
                    <Icon
                      className={cn(
                        "size-4 transition-transform duration-200",
                        active && "scale-105",
                      )}
                      strokeWidth={1.75}
                    />
                    <span className="truncate">{item.label}</span>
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
            className="fade-in absolute inset-0 bg-slate-900/40"
            aria-label="بستن منو"
            onClick={() => setOpen(false)}
          />
          <div className="drawer-in absolute inset-y-0 right-0 w-[min(18rem,85vw)] shadow-2xl">
            <AdminSidebar
              adminName={adminName}
              className="h-full"
              onNavigate={() => setOpen(false)}
            />
            <button
              type="button"
              className="absolute left-3 top-3 inline-flex size-9 items-center justify-center rounded-xl bg-slate-100 text-slate-700"
              onClick={() => setOpen(false)}
              aria-label="بستن"
            >
              <X className="size-4" />
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
