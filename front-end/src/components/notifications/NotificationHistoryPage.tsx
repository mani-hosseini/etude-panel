"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Bell } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { useI18n } from "@/i18n/I18nProvider";
import { formatRelativeFa } from "@/lib/format";
import {
  listNotificationsPage,
  markAllNotificationsRead,
  markNotificationClicked,
  markNotificationRead,
  PUSH_CHANGED_EVENT,
  type AppNotification,
} from "@/lib/pwa/push";

export function NotificationHistoryPage() {
  const { tx, digits, locale } = useI18n();
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [items, setItems] = useState<AppNotification[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [loadedPage, setLoadedPage] = useState(page);

  if (page !== loadedPage) {
    setLoadedPage(page);
    setLoading(true);
  }

  const reload = async (nextPage = page) => {
    setLoading(true);
    try {
      const payload = await listNotificationsPage(nextPage, 20);
      setItems(payload.notifications ?? []);
      setTotalPages(payload.totalPages ?? 1);
      setError("");
    } catch {
      setItems([]);
      setError(tx("تاریخچه اعلان‌ها بارگذاری نشد.", "Could not load notifications."));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let cancelled = false;
    void listNotificationsPage(page, 20)
      .then((payload) => {
        if (cancelled) return;
        setItems(payload.notifications ?? []);
        setTotalPages(payload.totalPages ?? 1);
        setError("");
      })
      .catch(() => {
        if (cancelled) return;
        setItems([]);
        setError(
          tx("تاریخچه اعلان‌ها بارگذاری نشد.", "Could not load notifications."),
        );
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    const onPushChanged = () => {
      void listNotificationsPage(page, 20)
        .then((payload) => {
          if (cancelled) return;
          setItems(payload.notifications ?? []);
          setTotalPages(payload.totalPages ?? 1);
          setError("");
        })
        .catch(() => undefined);
    };
    window.addEventListener(PUSH_CHANGED_EVENT, onPushChanged);
    return () => {
      cancelled = true;
      window.removeEventListener(PUSH_CHANGED_EVENT, onPushChanged);
    };
  }, [page, tx]);

  const markOne = async (id: string) => {
    setBusy(true);
    try {
      await markNotificationRead(id);
      await reload(page);
    } finally {
      setBusy(false);
    }
  };

  const markAll = async () => {
    setBusy(true);
    try {
      await markAllNotificationsRead();
      await reload(page);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-navy">
            {tx("تاریخچه اعلان‌ها", "Notification history")}
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            {tx(
              "همه پیام‌های پنل را اینجا ببینید و بخوانید.",
              "Review and read every panel alert here.",
            )}
          </p>
        </div>
        <Button
          type="button"
          variant="outline"
          disabled={busy || items.every((item) => item.readAt)}
          onClick={() => void markAll()}
        >
          {tx("خواندن همه", "Mark all read")}
        </Button>
      </div>

      {loading ? (
        <div className="space-y-3">
          <Skeleton className="h-24 rounded-2xl" />
          <Skeleton className="h-24 rounded-2xl" />
        </div>
      ) : error ? (
        <p className="text-sm text-rose-600">{error}</p>
      ) : items.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center gap-2 py-10 text-center">
            <Bell className="size-6 text-slate-400" />
            <p className="text-sm text-muted-foreground">
              {tx("اعلانی نیست.", "No notifications yet.")}
            </p>
          </CardContent>
        </Card>
      ) : (
        <ul className="space-y-3">
          {items.map((item) => {
            const unread = !item.readAt;
            return (
              <li key={item.id}>
                <Card className={unread ? "border-brand/20 bg-brand-50/40" : ""}>
                  <CardHeader className="flex-row items-start justify-between gap-3 space-y-0">
                    <div>
                      <CardTitle className="text-base">{item.title}</CardTitle>
                      <p className="mt-1 text-xs text-muted-foreground">
                        {formatRelativeFa(item.createdAt, locale)}
                      </p>
                    </div>
                    <Badge variant={unread ? "default" : "secondary"}>
                      {unread ? tx("خوانده‌نشده", "Unread") : tx("خوانده‌شده", "Read")}
                    </Badge>
                  </CardHeader>
                  <CardContent className="space-y-3 pt-0">
                    <p className="text-sm leading-7 text-slate-700">{item.body}</p>
                    <div className="flex flex-wrap gap-2">
                      {item.url ? (
                        <Button type="button" size="sm" asChild>
                          <Link
                            href={item.url}
                            onClick={() => {
                              void markNotificationClicked(item.id);
                            }}
                          >
                            {tx("مشاهده صفحه مرتبط", "Open related page")}
                          </Link>
                        </Button>
                      ) : null}
                      {unread ? (
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          disabled={busy}
                          onClick={() => void markOne(item.id)}
                        >
                          {tx("خواندم", "Mark read")}
                        </Button>
                      ) : null}
                    </div>
                  </CardContent>
                </Card>
              </li>
            );
          })}
        </ul>
      )}

      {totalPages > 1 ? (
        <div className="flex items-center justify-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={page <= 1}
            onClick={() => setPage((current) => current - 1)}
          >
            {tx("قبلی", "Previous")}
          </Button>
          <span className="text-xs text-muted-foreground">
            {digits(page)} / {digits(totalPages)}
          </span>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={page >= totalPages}
            onClick={() => setPage((current) => current + 1)}
          >
            {tx("بعدی", "Next")}
          </Button>
        </div>
      ) : null}
    </div>
  );
}
