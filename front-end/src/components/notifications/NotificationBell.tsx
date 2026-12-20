"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import {
  Bell,
  Clock3,
  MessageCircle,
  Music2,
  CalendarDays,
  Megaphone,
} from "lucide-react";

import { UNIT_TONE, UnitIcon } from "@/components/panel/support/support-ui";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/i18n/I18nProvider";
import { api } from "@/lib/api/client";
import { queryKeys } from "@/lib/api/queries";
import { formatRelativeFa } from "@/lib/format";
import {
  currentPushSubscription,
  listNotifications,
  markAllNotificationsRead,
  markNotificationClicked,
  PUSH_CHANGED_EVENT,
  pushSupported,
  sendTestNotification,
  showLocalNotification,
  subscribeCurrentDevice,
  unreadNotificationCount,
  unsubscribeCurrentDevice,
  type AppNotification,
  type NotificationKind,
} from "@/lib/pwa/push";
import { routes } from "@/lib/routes";
import {
  getSupportUnit,
  lastMessage,
  unreadStudentTickets,
} from "@/lib/support-tickets";
import { cn } from "@/lib/utils";

function kindIcon(kind?: NotificationKind) {
  if (kind === "ASSIGNMENT") return Music2;
  if (kind === "SUPPORT") return MessageCircle;
  if (kind === "PRACTICE" || kind === "CLASS_REMINDER") return Clock3;
  if (kind === "FEEDBACK") return CalendarDays;
  if (kind === "ANNOUNCEMENT") return Megaphone;
  return Bell;
}

export function NotificationBell({
  includeSupport = false,
}: {
  includeSupport?: boolean;
}) {
  const { tx, digits, locale, fill } = useI18n();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<AppNotification[]>([]);
  const [unread, setUnread] = useState(0);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [pushOn, setPushOn] = useState(false);
  const [loadError, setLoadError] = useState("");
  const rootRef = useRef<HTMLDivElement>(null);
  const isStudentPanel = pathname.startsWith("/dashboard");
  const historyHref = isStudentPanel ? routes.notifications : null;
  const ticketsQuery = useQuery({
    queryKey: queryKeys.supportTickets,
    enabled: includeSupport,
    queryFn: async () => {
      const { tickets } = await api.supportTickets();
      return tickets;
    },
    refetchInterval: includeSupport ? 15_000 : false,
    refetchOnWindowFocus: includeSupport,
  });
  const unreadTickets = includeSupport
    ? unreadStudentTickets(ticketsQuery.data ?? [])
    : [];
  const badgeCount = unread + unreadTickets.length;

  const refresh = async () => {
    try {
      const [list, count] = await Promise.all([
        listNotifications(),
        unreadNotificationCount(),
      ]);
      setItems(list);
      setUnread(count.count ?? 0);
      setLoadError("");
    } catch {
      setLoadError(
        tx("بارگذاری اعلان‌ها انجام نشد.", "Could not load notifications."),
      );
    }
  };

  useEffect(() => {
    let cancelled = false;
    const load = () => {
      void Promise.all([listNotifications(), unreadNotificationCount()])
        .then(([list, count]) => {
          if (cancelled) return;
          setItems(list);
          setUnread(count.count ?? 0);
          setLoadError("");
        })
        .catch(() => {
          if (cancelled) return;
          setLoadError(
            tx("بارگذاری اعلان‌ها انجام نشد.", "Could not load notifications."),
          );
        });
    };
    const loadPush = () => {
      void currentPushSubscription()
        .then((subscription) => {
          if (!cancelled) setPushOn(Boolean(subscription));
        })
        .catch(() => {
          if (!cancelled) setPushOn(false);
        });
    };
    load();
    loadPush();
    const timer = window.setInterval(load, 30_000);
    const onPushChanged = () => {
      load();
      loadPush();
    };
    window.addEventListener(PUSH_CHANGED_EVENT, onPushChanged);
    window.addEventListener("focus", load);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
      window.removeEventListener(PUSH_CHANGED_EVENT, onPushChanged);
      window.removeEventListener("focus", load);
    };
  }, [tx]);

  useEffect(() => {
    if (!open) return;
    const onPointer = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    window.addEventListener("pointerdown", onPointer);
    return () => window.removeEventListener("pointerdown", onPointer);
  }, [open]);

  const run = async (action: () => Promise<void>) => {
    setBusy(true);
    setMessage("");
    try {
      await action();
      await refresh();
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : tx("انجام نشد.", "Something went wrong."),
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        className="relative inline-flex size-9 items-center justify-center rounded-xl border border-border bg-white text-navy shadow-sm sm:size-10"
        aria-label={tx("اعلان‌های من", "My notifications")}
      >
        <Bell className="size-4" strokeWidth={1.75} />
        {badgeCount > 0 ? (
          <span className="absolute -end-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-brand px-1 text-[10px] font-bold text-white">
            {digits(badgeCount)}
          </span>
        ) : null}
      </button>

      {open ? (
        <div className="fixed inset-x-3 top-[4.6rem] z-40 flex max-h-[min(32rem,calc(100dvh-6.5rem))] w-auto flex-col overflow-hidden rounded-[1.5rem] border border-slate-200 bg-white text-slate-900 shadow-[0_24px_60px_-28px_rgba(15,23,42,0.45)] sm:absolute sm:inset-x-auto sm:end-0 sm:top-[calc(100%+0.5rem)] sm:w-[min(24rem,calc(100vw-1.5rem))]">
          <div className="flex items-center justify-between gap-2 px-4 py-3.5">
            <div className="flex min-w-0 items-center gap-2">
              <Bell className="size-4 shrink-0 text-brand" />
              <p className="truncate text-sm font-bold text-navy">{tx("اعلان‌های من", "My notifications")}</p>
              {badgeCount > 0 ? (
                <span className="rounded-full bg-brand px-2 py-0.5 text-[11px] font-semibold text-white">
                  {fill(tx("{count} جدید", "{count} new"), {
                    count: digits(badgeCount),
                  })}
                </span>
              ) : null}
            </div>
            <button
              type="button"
              className="shrink-0 rounded-full bg-slate-100 px-3 py-1 text-[11px] font-semibold text-slate-600 disabled:opacity-40"
              disabled={busy || unread === 0}
              onClick={() =>
                void run(async () => {
                  await markAllNotificationsRead();
                })
              }
            >
              {tx("خواندن همه", "Mark all read")}
            </button>
          </div>

          {unreadTickets.length > 0 ? (
            <ul className="space-y-2 px-3 pb-2">
              {unreadTickets.slice(0, 4).map((ticket) => {
                const unit = getSupportUnit(ticket.unitId, locale);
                const preview = lastMessage(ticket);
                return (
                  <li key={ticket.id}>
                    <Link
                      href={routes.supportTicket(ticket.id)}
                      onClick={() => setOpen(false)}
                      className="flex items-start gap-3 rounded-2xl bg-rose-50 px-3 py-3"
                    >
                      <span
                        className={cn(
                          "mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg",
                          UNIT_TONE[ticket.unitId].icon,
                        )}
                      >
                        <UnitIcon unitId={ticket.unitId} className="size-4" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-bold text-navy">
                          {unit
                            ? fill(tx("{team} پاسخ داد", "{team} replied"), {
                                team: unit.staffLabel,
                              })
                            : tx("پاسخ تیکت", "Ticket reply")}
                        </span>
                        <span className="mt-0.5 block truncate text-xs text-slate-500">
                          {ticket.title}
                          {preview?.body ? ` · ${preview.body}` : ""}
                        </span>
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          ) : null}

          {loadError && items.length === 0 && unreadTickets.length === 0 ? (
            <p className="px-4 py-8 text-center text-sm text-rose-500">
              {loadError}
            </p>
          ) : items.length === 0 && unreadTickets.length === 0 ? (
            <p className="px-4 py-8 text-center text-sm text-slate-400">
              {tx("اعلانی نیست.", "No notifications yet.")}
            </p>
          ) : items.length === 0 ? null : (
            <ul className="min-h-0 flex-1 space-y-2 overflow-y-auto px-3 pb-3">
              {items.map((item) => {
                const Icon = kindIcon(item.kind);
                const unreadItem = !item.readAt;
                return (
                  <li key={item.id}>
                    <Link
                      href={item.url || "/"}
                      onClick={() => {
                        setOpen(false);
                        void markNotificationClicked(item.id).then(() => refresh());
                      }}
                      className={cn(
                        "relative flex items-start gap-3 rounded-2xl px-3 py-3",
                        unreadItem ? "bg-brand-50" : "bg-slate-50",
                      )}
                    >
                      {unreadItem ? (
                        <span className="absolute start-2 top-4 size-1.5 rounded-full bg-brand" />
                      ) : null}
                      <span className="min-w-0 flex-1 ps-2">
                        <span className="block text-sm font-bold text-navy">{item.title}</span>
                        <span className="mt-1 block text-xs leading-6 text-slate-500">
                          {item.body}
                        </span>
                        <span className="mt-1 block text-[11px] text-slate-400">
                          {formatRelativeFa(item.createdAt, locale)}
                        </span>
                      </span>
                      <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-white text-brand ring-1 ring-slate-200">
                        <Icon className="size-4" />
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}

          <div className="space-y-2 border-t border-slate-100 px-3 py-3">
            {historyHref ? (
              <Button
                type="button"
                variant="outline"
                className="h-9 w-full rounded-xl text-xs"
                asChild
              >
                <Link href={historyHref} onClick={() => setOpen(false)}>
                  {tx("مشاهده همه اعلان‌ها", "See all notifications")}
                </Link>
              </Button>
            ) : null}
            {includeSupport ? (
              <Button
                type="button"
                variant="outline"
                className="h-9 w-full rounded-xl text-xs"
                asChild
              >
                <Link href={routes.support} onClick={() => setOpen(false)}>
                  {tx("همه تیکت‌ها", "All tickets")}
                </Link>
              </Button>
            ) : null}
            {pushSupported() ? (
              <Button
                type="button"
                variant="outline"
                className="h-9 w-full rounded-xl text-xs"
                disabled={busy}
                onClick={() =>
                  void run(async () => {
                    if (pushOn) {
                      await unsubscribeCurrentDevice();
                      setPushOn(false);
                      setMessage(
                        isStudentPanel
                          ? tx("اعلان‌های گوشی خاموش شد.", "Phone alerts are off.")
                          : tx("اعلان پوش خاموش شد.", "Push is off."),
                      );
                    } else {
                      await subscribeCurrentDevice();
                      setPushOn(true);
                      if (!isStudentPanel) {
                        setMessage(tx("اعلان پوش فعال شد.", "Push is enabled."));
                      }
                    }
                  })
                }
              >
                {pushOn
                  ? isStudentPanel
                    ? tx("غیرفعال کردن اعلان‌های گوشی", "Turn off phone alerts")
                    : tx("غیرفعال کردن اعلان پوش", "Turn off push")
                  : isStudentPanel
                    ? tx("فعال‌سازی اعلان‌های گوشی", "Enable phone alerts")
                    : tx("فعال‌سازی اعلان پوش", "Enable push")}
              </Button>
            ) : null}
            {isStudentPanel && pushOn ? (
              <p className="rounded-xl bg-brand-50 px-3 py-2 text-center text-xs font-medium text-brand-700">
                {tx("اعلان‌های دستگاه فعال است.", "Device alerts are on.")}
              </p>
            ) : null}
            {isStudentPanel ? null : (
            <div className="grid grid-cols-2 gap-2">
              <Button
                type="button"
                variant="outline"
                className="h-9 rounded-xl text-xs"
                disabled={busy}
                onClick={() =>
                  void run(async () => {
                    await showLocalNotification(
                      tx("اعلان محلی اتود", "ETUDE local alert"),
                      tx(
                        "اگر این پیام را می‌بینید، اعلان محلی کار می‌کند.",
                        "If you can see this, local notifications work.",
                      ),
                    );
                    setMessage(
                      tx("اعلان محلی نمایش داده شد.", "Local notification shown."),
                    );
                  })
                }
              >
                {tx("اعلان محلی", "Local alert")}
              </Button>
              <Button
                type="button"
                className="h-9 rounded-xl text-xs"
                disabled={busy}
                onClick={() =>
                  void run(async () => {
                    const result = await sendTestNotification();
                    setMessage(
                      tx(
                        `اعلان آزمایشی ثبت شد. پوش: ${result.pushed}`,
                        `Test saved. Push sent: ${result.pushed}`,
                      ),
                    );
                  })
                }
              >
                {tx("ارسال آزمایشی", "Send test")}
              </Button>
            </div>
            )}
            {message ? (
              <p className="text-[11px] leading-5 text-slate-500">{message}</p>
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}
