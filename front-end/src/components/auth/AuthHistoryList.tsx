"use client";

import { LogIn, LogOut, ShieldAlert } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { useI18n } from "@/i18n/I18nProvider";
import {
  describeUserAgent,
  type AuthHistoryEvent,
} from "@/lib/api/auth-history";
import { formatDateTimeFa } from "@/lib/format";
import { cn } from "@/lib/utils";

type AuthHistoryListProps = {
  events: AuthHistoryEvent[];
  loading?: boolean;
  error?: string | null;
  showUser?: boolean;
  emptyLabel?: string;
  className?: string;
};

function eventLabel(
  type: AuthHistoryEvent["type"],
  tx: (fa: string, en: string) => string,
) {
  if (type === "LOGIN") return tx("ورود", "Sign in");
  if (type === "LOGOUT") return tx("خروج", "Sign out");
  return tx("ورود ناموفق", "Failed sign in");
}

function roleLabel(
  role: AuthHistoryEvent["role"],
  tx: (fa: string, en: string) => string,
) {
  if (role === "TEACHER") return tx("استاد", "Teacher");
  if (role === "ADMIN") return tx("مدیر", "Admin");
  if (role === "STUDENT") return tx("هنرجو", "Student");
  return tx("نامشخص", "Unknown");
}

export function AuthHistoryList({
  events,
  loading,
  error,
  showUser = false,
  emptyLabel,
  className,
}: AuthHistoryListProps) {
  const { tx, locale } = useI18n();

  if (loading) {
    return (
      <div className={cn("space-y-3", className)}>
        <Skeleton className="h-16 rounded-2xl" />
        <Skeleton className="h-16 rounded-2xl" />
        <Skeleton className="h-16 rounded-2xl" />
      </div>
    );
  }

  if (error) {
    return (
      <p className={cn("py-8 text-center text-sm text-destructive", className)}>
        {error}
      </p>
    );
  }

  if (events.length === 0) {
    return (
      <p className={cn("py-8 text-center text-sm text-muted-foreground", className)}>
        {emptyLabel ?? tx("هنوز ورود یا خروجی ثبت نشده است.", "No sign-in activity yet.")}
      </p>
    );
  }

  return (
    <ul className={cn("divide-y divide-border", className)}>
      {events.map((event) => {
        const Icon =
          event.type === "LOGIN"
            ? LogIn
            : event.type === "LOGOUT"
              ? LogOut
              : ShieldAlert;
        return (
          <li
            key={event.id}
            className="flex flex-col gap-2 px-1 py-3.5 sm:flex-row sm:items-center sm:justify-between"
          >
            <div className="flex min-w-0 items-start gap-3">
              <span
                className={cn(
                  "mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-xl",
                  event.type === "LOGIN" && "bg-emerald-50 text-emerald-700",
                  event.type === "LOGOUT" && "bg-slate-100 text-slate-600",
                  event.type === "LOGIN_FAILED" && "bg-rose-50 text-rose-700",
                )}
              >
                <Icon className="size-4" />
              </span>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-sm font-semibold text-navy">
                    {eventLabel(event.type, tx)}
                  </p>
                  <Badge variant="secondary">{roleLabel(event.role, tx)}</Badge>
                </div>
                {showUser ? (
                  <p className="mt-1 truncate text-xs text-muted-foreground">
                    {event.user?.displayName ||
                      event.identifier ||
                      tx("کاربر نامشخص", "Unknown user")}
                  </p>
                ) : null}
                <p className="mt-1 text-xs text-muted-foreground">
                  {describeUserAgent(event.userAgent)}
                  {event.ipAddress ? ` · ${event.ipAddress}` : ""}
                </p>
              </div>
            </div>
            <p className="ps-12 text-xs text-muted-foreground sm:ps-0 sm:text-end">
              {formatDateTimeFa(event.createdAt, locale)}
            </p>
          </li>
        );
      })}
    </ul>
  );
}
