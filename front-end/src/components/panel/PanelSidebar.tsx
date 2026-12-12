"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { LogOut } from "lucide-react";

import { EtudeLogo } from "@/components/brand/EtudeLogo";
import { StudentLevelBadge } from "@/components/ui/student-level-badge";
import { panelNavItems } from "@/constants/panel-nav";
import { useI18n } from "@/i18n/I18nProvider";
import { useDashboardQuery, useSupportTicketsQuery } from "@/lib/api/queries";
import { unreadStudentTickets } from "@/lib/support-tickets";
import { UserAvatar } from "@/components/ui/user-avatar";
import { parseStudentLevel, STUDENT_LEVEL_STYLE, studentLevelEdgeGlow } from "@/lib/student-level";
import { logoutWithApi } from "@/lib/auth";
import { isNavActive, routes } from "@/lib/routes";
import { cn } from "@/lib/utils";

type PanelSidebarProps = {
  studentName: string;
  className?: string;
  onNavigate?: () => void;
};

export function PanelSidebar({
  studentName,
  className,
  onNavigate,
}: PanelSidebarProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { m, digits } = useI18n();
  const dashboard = useDashboardQuery();
  const unreadSupport = unreadStudentTickets(
    useSupportTicketsQuery().data ?? [],
  ).length;
  const level = parseStudentLevel(dashboard.data?.student.level);
  const levelStyle = STUDENT_LEVEL_STYLE[level];
  const glowReady = Boolean(dashboard.data);

  const logout = () => {
    void logoutWithApi().then(() => {
      router.replace(routes.login);
    });
  };

  return (
    <aside className={cn("flex h-full flex-col navy-gradient text-white", className)}>
      <div className="flex items-center gap-3 border-b border-white/10 px-5 py-5">
        <EtudeLogo
          size={48}
          priority
          className="rounded-full bg-white p-0.5 shadow-sm"
        />
        <div className="min-w-0">
          <p className="font-display text-lg font-bold tracking-[0.2em]">
            {m.brand}
          </p>
          <p className="truncate text-xs text-white/65">{m.tagline}</p>
        </div>
      </div>

      <nav className="flex-1 space-y-1 p-3">
        <p className="px-3 pb-2 pt-1 text-[11px] font-medium tracking-wide text-white/45">
          {m.mainMenu}
        </p>
        {panelNavItems.map((item) => {
          const Icon = item.icon;
          const active = isNavActive(pathname, item.href);

          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={onNavigate}
              className={cn(
                "flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-[background-color,color,box-shadow,transform] duration-200 ease-out active:scale-[0.98]",
                active
                  ? "bg-white text-navy shadow-sm"
                  : "text-white/80 hover:bg-white/10 hover:text-white",
              )}
            >
              <Icon
                className={cn(
                  "size-4 shrink-0 transition-transform duration-200",
                  active && "scale-105",
                )}
                strokeWidth={1.75}
              />
              <span className="min-w-0 flex-1 truncate">{m.nav[item.labelKey]}</span>
              {item.href === routes.support && unreadSupport > 0 ? (
                <span
                  className={cn(
                    "rounded-full px-1.5 py-0.5 text-[10px] font-bold",
                    active
                      ? "bg-brand/10 text-brand"
                      : "bg-white/15 text-white",
                  )}
                >
                  {digits(unreadSupport)}
                </span>
              ) : null}
            </Link>
          );
        })}
      </nav>

      <div className="border-t border-white/10 p-4">
        <div className="relative mb-3 rounded-2xl bg-white px-3 py-3">
          <div className="flex items-center gap-3">
            <div
              className="size-14 shrink-0 rounded-full"
              style={
                glowReady
                  ? { boxShadow: studentLevelEdgeGlow(levelStyle.color) }
                  : undefined
              }
            >
              <UserAvatar
                avatarUrl={dashboard.data?.student.avatarUrl}
                alt={studentName}
                className="size-full ring-0"
              />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-[11px] text-slate-500">{m.student}</p>
              <p className="mt-0.5 truncate text-sm font-semibold text-navy">
                {studentName}
              </p>
            </div>
            <StudentLevelBadge level={level} layout="stack" className="ms-auto" />
          </div>
        </div>
        <button
          type="button"
          onClick={logout}
          className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm text-white/80 transition-colors hover:bg-white/10 hover:text-white"
        >
          <LogOut className="size-4" strokeWidth={1.75} />
          {m.logout}
        </button>
      </div>
    </aside>
  );
}
