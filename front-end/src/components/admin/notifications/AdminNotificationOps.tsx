"use client";

import { useEffect, useState } from "react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useI18n } from "@/i18n/I18nProvider";
import { useAdminUsersQuery } from "@/lib/api/admin-queries";
import {
  cleanupAdminNotificationDevices,
  deleteAdminNotificationDevice,
  getAdminNotificationDevices,
  getAdminNotificationFlags,
  getAdminNotificationTesters,
  setAdminNotificationTester,
  updateAdminNotificationFlags,
  type AdminNotificationFlags,
  type AdminNotificationTester,
  type AdminPushDevice,
} from "@/lib/pwa/push";

const FLAG_ROWS: {
  key: keyof Omit<AdminNotificationFlags, "locks">;
  fa: string;
  en: string;
}[] = [
  { key: "pushEnabled", fa: "ارسال پوش", en: "Push delivery" },
  { key: "schedulerEnabled", fa: "زمان‌بند یادآوری‌ها", en: "Reminder scheduler" },
  { key: "publicSendEnabled", fa: "ارسال عمومی", en: "Public sends" },
  { key: "testMode", fa: "حالت تست کاربران آزمایشی", en: "Test-user mode" },
];

export function AdminNotificationOps() {
  const { tx, digits } = useI18n();
  const [flags, setFlags] = useState<AdminNotificationFlags | null>(null);
  const [devices, setDevices] = useState<AdminPushDevice[]>([]);
  const [testers, setTesters] = useState<AdminNotificationTester[]>([]);
  const [search, setSearch] = useState("");
  const [testerId, setTesterId] = useState("");
  const [message, setMessage] = useState("");
  const [loadError, setLoadError] = useState("");
  const students = useAdminUsersQuery({
    page: 1,
    limit: 20,
    search: search || undefined,
    isActive: true,
  });

  const reload = async () => {
    try {
      const [nextFlags, nextDevices, nextTesters] = await Promise.all([
        getAdminNotificationFlags(),
        getAdminNotificationDevices(1, search),
        getAdminNotificationTesters(),
      ]);
      setFlags(nextFlags);
      setDevices(nextDevices.devices ?? []);
      setTesters(nextTesters.users ?? []);
      setLoadError("");
    } catch {
      setFlags(null);
      setDevices([]);
      setTesters([]);
      setLoadError(
        tx(
          "کنترل‌های اعلان از سرور بارگذاری نشد.",
          "Could not load notification controls.",
        ),
      );
    }
  };

  useEffect(() => {
    let cancelled = false;
    void Promise.all([
      getAdminNotificationFlags(),
      getAdminNotificationDevices(1, search),
      getAdminNotificationTesters(),
    ])
      .then(([nextFlags, nextDevices, nextTesters]) => {
        if (cancelled) return;
        setFlags(nextFlags);
        setDevices(nextDevices.devices ?? []);
        setTesters(nextTesters.users ?? []);
        setLoadError("");
      })
      .catch(() => {
        if (cancelled) return;
        setFlags(null);
        setDevices([]);
        setTesters([]);
        setLoadError(
          tx(
            "کنترل‌های اعلان از سرور بارگذاری نشد.",
            "Could not load notification controls.",
          ),
        );
      });
    return () => {
      cancelled = true;
    };
  }, [search, tx]);

  const toggleFlag = async (key: keyof Omit<AdminNotificationFlags, "locks">) => {
    if (!flags || flags.locks[key]) return;
    const next = await updateAdminNotificationFlags({ [key]: !flags[key] });
    setFlags(next);
  };

  return (
    <div className="grid gap-5 xl:grid-cols-2">
      <Card>
        <CardHeader>
          <CardTitle>{tx("کنترل سیستم اعلان", "Notification controls")}</CardTitle>
          <CardDescription>
            {tx(
              "پوش، زمان‌بند، ارسال عمومی و حالت تست را از همین‌جا روشن یا خاموش کنید.",
              "Turn push, the scheduler, public sends, and test mode on or off here.",
            )}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-2 pt-4">
          {loadError ? (
            <p className="text-sm text-rose-600">{loadError}</p>
          ) : null}
          {FLAG_ROWS.map((row) => {
            const locked = flags?.locks[row.key] ?? false;
            const on = flags?.[row.key] ?? false;
            return (
              <div
                key={row.key}
                className="flex items-center justify-between gap-3 rounded-2xl border border-slate-100 px-3 py-2.5"
              >
                <div>
                  <p className="text-sm font-medium text-slate-900">
                    {tx(row.fa, row.en)}
                  </p>
                  {locked ? (
                    <p className="text-xs text-muted-foreground">
                      {tx("با تنظیم سرور قفل شده است.", "Locked by the server setting.")}
                    </p>
                  ) : null}
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant={on ? "default" : "outline"}
                  disabled={!flags || locked}
                  onClick={() => void toggleFlag(row.key)}
                >
                  {!flags
                    ? "—"
                    : on
                      ? tx("روشن", "On")
                      : tx("خاموش", "Off")}
                </Button>
              </div>
            );
          })}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{tx("کاربران آزمایشی", "Test users")}</CardTitle>
          <CardDescription>
            {tx(
              "در حالت تست فقط این کاربران اعلان می‌گیرند.",
              "In test mode only these users receive alerts.",
            )}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3 pt-4">
          <Input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder={tx("جستجوی کاربر", "Search users")}
          />
          <div className="flex gap-2">
            <Select value={testerId || undefined} onValueChange={setTesterId}>
              <SelectTrigger className="h-12 rounded-xl px-4">
                <SelectValue placeholder={tx("انتخاب کاربر", "Choose a user")} />
              </SelectTrigger>
              <SelectContent>
                {(students.data?.users ?? []).map((user) => (
                  <SelectItem key={user.id} value={user.id}>
                    {user.displayName}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button
              type="button"
              disabled={!testerId}
              onClick={() =>
                void setAdminNotificationTester(testerId, true).then(() => {
                  setTesterId("");
                  return reload();
                })
              }
            >
              {tx("افزودن", "Add")}
            </Button>
          </div>
          {testers.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              {tx("کاربر آزمایشی ثبت نشده است.", "No test users yet.")}
            </p>
          ) : (
            <ul className="space-y-2">
              {testers.map((user) => (
                <li
                  key={user.id}
                  className="flex items-center justify-between gap-2 rounded-2xl bg-slate-50 px-3 py-2"
                >
                  <span className="text-sm font-medium">{user.displayName}</span>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() =>
                      void setAdminNotificationTester(user.id, false).then(() =>
                        reload(),
                      )
                    }
                  >
                    {tx("حذف", "Remove")}
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      <Card className="xl:col-span-2">
        <CardHeader>
          <CardTitle>{tx("دستگاه‌ها و اشتراک‌ها", "Devices and subscriptions")}</CardTitle>
          <CardDescription>
            {tx(
              "اشتراک‌های نامعتبر هنگام ارسال پاک می‌شوند. اینجا می‌توانید دستگاه را دستی حذف کنید.",
              "Invalid subscriptions are removed on send. You can also delete a device here.",
            )}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3 pt-4">
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() =>
                void cleanupAdminNotificationDevices().then((result) => {
                  setMessage(
                    tx(
                      `${result.removed} اشتراک کاربر غیرفعال حذف شد.`,
                      `${result.removed} inactive-user subscriptions removed.`,
                    ),
                  );
                  return reload();
                })
              }
            >
              {tx("پاکسازی اشتراک‌های نامعتبر", "Clean invalid subscriptions")}
            </Button>
            <Label className="self-center text-xs text-muted-foreground">
              {digits(devices.length)} {tx("دستگاه در این صفحه", "devices on this page")}
            </Label>
          </div>
          {message ? <p className="text-sm text-muted-foreground">{message}</p> : null}
          {devices.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              {tx("دستگاهی ثبت نشده است.", "No devices yet.")}
            </p>
          ) : (
            <ul className="space-y-2">
              {devices.map((device) => (
                <li
                  key={device.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-100 px-3 py-2.5"
                >
                  <div>
                    <p className="text-sm font-medium text-slate-900">
                      {device.userName}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {device.endpointHost}
                      {device.userAgent ? ` · ${device.userAgent.slice(0, 48)}` : ""}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge variant={device.userActive ? "secondary" : "outline"}>
                      {device.userActive
                        ? tx("فعال", "Active")
                        : tx("کاربر غیرفعال", "Inactive user")}
                    </Badge>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        void deleteAdminNotificationDevice(device.id).then(() =>
                          reload(),
                        )
                      }
                    >
                      {tx("حذف", "Delete")}
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
