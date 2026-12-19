"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Bell,
  Clock3,
  MessageCircle,
  Music2,
  CalendarDays,
  Megaphone,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { useI18n } from "@/i18n/I18nProvider";
import { formatRelativeFa } from "@/lib/format";
import {
  currentPushSubscription,
  listNotifications,
  markAllNotificationsRead,
  markNotificationClicked,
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
import { cn } from "@/lib/utils";

function kindIcon(kind?: NotificationKind) {
  if (kind === "ASSIGNMENT") return Music2;
  if (kind === "SUPPORT") return MessageCircle;
  if (kind === "PRACTICE" || kind === "CLASS_REMINDER") return Clock3;
  if (kind === "FEEDBACK") return CalendarDays;
  if (kind === "ANNOUNCEMENT") return Megaphone;
  return Bell;
}

export function NotificationBell() {
  const { tx, digits, locale, fill } = useI18n();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<AppNotification[]>([]);
  const [unread, setUnread] = useState(0);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [pushOn, setPushOn] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const historyHref = pathname.startsWith("/dashboard")
    ? routes.notifications
    : null;

  const refresh = async () => {
    try {
      const [list, count] = await Promise.all([
        listNotifications(),
        unreadNotificationCount(),
      ]);
      setItems(list);
      setUnread(count.count ?? 0);
    } catch {
      setItems([]);
      setUnread(0);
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
        })
        .catch(() => {
          if (cancelled) return;
          setItems([]);
          setUnread(0);
        });
    };
    load();
    void currentPushSubscription()
      .then((subscription) => {
        if (!cancelled) setPushOn(Boolean(subscription));
      })
      .catch(() => {
        if (!cancelled) setPushOn(false);
      });
    const timer = window.setInterval(load, 30_000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, []);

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
        className="relative inline-flex size-10 items-center justify-center rounded-xl border border-border bg-white text-navy shadow-sm"
        aria-label={tx("اعلان‌های من", "My notifications")}
      >
        <Bell className="size-4" strokeWidth={1.75} />
        {unread > 0 ? (
          <span className="absolute -end-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-brand px-1 text-[10px] font-bold text-white">
            {digits(unread)}
          </span>
        ) : null}
      </button>

      {open ? (
        <div className="absolute end-0 top-[calc(100%+0.5rem)] z-40 w-[min(24rem,calc(100vw-1.5rem))] overflow-hidden rounded-[28px] border border-white/10 bg-[#111111] text-white shadow-lift">
          <div className="flex items-center justify-between px-4 py-3.5">
            <div className="flex items-center gap-2">
              <Bell className="size-4 text-white/80" />
              <p className="text-sm font-bold">{tx("اعلان‌های من", "My notifications")}</p>
              {unread > 0 ? (
                <span className="rounded-full bg-[#1d4ed8] px-2 py-0.5 text-[11px] font-semibold">
                  {fill(tx("{count} جدید", "{count} new"), {
                    count: digits(unread),
                  })}
                </span>
              ) : null}
            </div>
            <button
              type="button"
              className="rounded-full bg-white/10 px-3 py-1 text-[11px] font-semibold text-white/80 disabled:opacity-40"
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

          {items.length === 0 ? (
            <p className="px-4 py-8 text-center text-sm text-white/50">
              {tx("اعلانی نیست.", "No notifications yet.")}
            </p>
          ) : (
            <ul className="max-h-80 space-y-2 overflow-y-auto px-3 pb-3">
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
                        unreadItem ? "bg-[#1a1a1a]" : "bg-[#2a2a2a]",
                      )}
                    >
                      {unreadItem ? (
                        <span className="absolute start-2 top-4 size-1.5 rounded-full bg-[#3b82f6]" />
                      ) : null}
                      <span className="min-w-0 flex-1 ps-2">
                        <span className="block text-sm font-bold">{item.title}</span>
                        <span className="mt-1 block text-xs leading-6 text-white/70">
                          {item.body}
                        </span>
                        <span className="mt-1 block text-[11px] text-white/40">
                          {formatRelativeFa(item.createdAt, locale)}
                        </span>
                      </span>
                      <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-white text-[#2563eb]">
                        <Icon className="size-4" />
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}

          <div className="space-y-2 border-t border-white/10 px-3 py-3">
            {historyHref ? (
              <Button
                type="button"
                variant="outline"
                className="h-9 w-full rounded-xl border-white/15 bg-transparent text-xs text-white hover:bg-white/10"
                asChild
              >
                <Link href={historyHref} onClick={() => setOpen(false)}>
                  {tx("مشاهده همه اعلان‌ها", "See all notifications")}
                </Link>
              </Button>
            ) : null}
            {pushSupported() ? (
              <Button
                type="button"
                variant="outline"
                className="h-9 w-full rounded-xl border-white/15 bg-transparent text-xs text-white hover:bg-white/10"
                disabled={busy}
                onClick={() =>
                  void run(async () => {
                    if (pushOn) {
                      await unsubscribeCurrentDevice();
                      setPushOn(false);
                      setMessage(tx("اعلان پوش خاموش شد.", "Push is off."));
                    } else {
                      await subscribeCurrentDevice();
                      setPushOn(true);
                      setMessage(tx("اعلان پوش فعال شد.", "Push is enabled."));
                    }
                  })
                }
              >
                {pushOn
                  ? tx("غیرفعال کردن اعلان پوش", "Turn off push")
                  : tx("فعال‌سازی اعلان پوش", "Enable push")}
              </Button>
            ) : null}
            <div className="grid grid-cols-2 gap-2">
              <Button
                type="button"
                variant="outline"
                className="h-9 rounded-xl border-white/15 bg-transparent text-xs text-white hover:bg-white/10"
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
            {message ? (
              <p className="text-[11px] leading-5 text-white/50">{message}</p>
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}
