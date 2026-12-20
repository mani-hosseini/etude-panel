"use client";

import { useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useI18n } from "@/i18n/I18nProvider";
import {
  currentPushSubscription,
  getNotificationPreferences,
  PUSH_CHANGED_EVENT,
  pushSupported,
  subscribeCurrentDevice,
  unsubscribeCurrentDevice,
  updateNotificationPreferences,
  type NotificationPreferences,
} from "@/lib/pwa/push";

const OPTIONS: {
  key: keyof Omit<NotificationPreferences, "practiceHour">;
  fa: string;
  en: string;
}[] = [
  { key: "assignments", fa: "تکالیف جدید", en: "New assignments" },
  { key: "teacherFeedback", fa: "بازخورد استاد", en: "Teacher feedback" },
  { key: "classReminders", fa: "یادآوری کلاس‌ها", en: "Class reminders" },
  { key: "dailyPractice", fa: "یادآوری تمرین روزانه", en: "Daily practice reminder" },
  { key: "academyAnnouncements", fa: "اطلاعیه‌های آموزشگاه", en: "Academy announcements" },
];

const HOURS = Array.from({ length: 24 }, (_, hour) =>
  String(hour).padStart(2, "0"),
);

export function NotificationSettings() {
  const { tx, digits } = useI18n();
  const [prefs, setPrefs] = useState<NotificationPreferences | null>(null);
  const [pushOn, setPushOn] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    void getNotificationPreferences()
      .then((next) =>
        setPrefs({
          ...next,
          practiceHour: next.practiceHour ?? 20,
        }),
      )
      .catch(() =>
        setError(tx("تنظیمات اعلان بارگذاری نشد.", "Could not load notification settings.")),
      );
    const loadPush = () => {
      void currentPushSubscription()
        .then((subscription) => setPushOn(Boolean(subscription)))
        .catch(() => setPushOn(false));
    };
    loadPush();
    window.addEventListener(PUSH_CHANGED_EVENT, loadPush);
    return () => window.removeEventListener(PUSH_CHANGED_EVENT, loadPush);
  }, [tx]);

  const toggle = async (key: keyof Omit<NotificationPreferences, "practiceHour">) => {
    if (!prefs) return;
    const next = { ...prefs, [key]: !prefs[key] };
    setPrefs(next);
    try {
      const saved = await updateNotificationPreferences({ [key]: next[key] });
      setPrefs(saved);
      setError("");
    } catch {
      setPrefs(prefs);
      setError(tx("ذخیره تنظیمات انجام نشد.", "Could not save settings."));
    }
  };

  const setHour = async (value: string) => {
    if (!prefs) return;
    const practiceHour = Number(value);
    const previous = prefs;
    setPrefs({ ...prefs, practiceHour });
    try {
      const saved = await updateNotificationPreferences({ practiceHour });
      setPrefs(saved);
      setError("");
    } catch {
      setPrefs(previous);
      setError(tx("ساعت یادآوری ذخیره نشد.", "Could not save reminder hour."));
    }
  };

  const togglePush = async () => {
    setBusy(true);
    setError("");
    try {
      if (pushOn) {
        await unsubscribeCurrentDevice();
        setPushOn(false);
      } else {
        await subscribeCurrentDevice();
        setPushOn(true);
      }
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : tx("تغییر وضعیت اعلان‌های گوشی انجام نشد.", "Could not update phone alerts."),
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="surface-panel p-5 sm:p-6">
      <h3 className="text-base font-bold text-navy">
        {tx("تنظیمات اعلان‌ها", "Notification settings")}
      </h3>
      <p className="mt-1 text-xs text-muted-foreground">
        {tx(
          "انتخاب کنید کدام پیام‌ها برایتان ارسال شود.",
          "Choose which alerts you want to receive.",
        )}
      </p>

      {pushSupported() ? (
        <div className="mt-4 flex items-center justify-between gap-3 rounded-2xl border border-border px-3 py-2.5">
          <div>
            <p className="text-sm font-medium text-navy">
              {tx("اعلان‌های گوشی", "Phone alerts")}
            </p>
            <p className="text-xs text-muted-foreground">
              {pushOn
                ? tx("اعلان‌های دستگاه فعال است.", "Device alerts are on.")
                : tx("روی این دستگاه خاموش است.", "Off on this device.")}
            </p>
          </div>
          <Button
            type="button"
            size="sm"
            variant={pushOn ? "outline" : "default"}
            disabled={busy}
            onClick={() => void togglePush()}
          >
            {pushOn
              ? tx("غیرفعال کردن اعلان‌های گوشی", "Turn off phone alerts")
              : tx("فعال‌سازی اعلان‌های گوشی", "Enable phone alerts")}
          </Button>
        </div>
      ) : null}

      <ul className="mt-4 space-y-2">
        {OPTIONS.map((option) => (
          <li key={option.key}>
            <label className="flex cursor-pointer items-center gap-3 rounded-2xl border border-border px-3 py-2.5">
              <input
                type="checkbox"
                className="size-4 accent-brand"
                checked={prefs?.[option.key] ?? true}
                disabled={!prefs}
                onChange={() => void toggle(option.key)}
              />
              <span className="text-sm font-medium text-navy">
                {tx(option.fa, option.en)}
              </span>
            </label>
          </li>
        ))}
      </ul>

      <div className="mt-4 space-y-1.5">
        <Label>{tx("ساعت یادآوری تمرین", "Practice reminder hour")}</Label>
        <Select
          value={String(prefs?.practiceHour ?? 20).padStart(2, "0")}
          onValueChange={(value) => void setHour(value)}
          disabled={!prefs || prefs.dailyPractice === false}
        >
          <SelectTrigger className="h-12 rounded-xl px-4">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {HOURS.map((hour) => (
              <SelectItem key={hour} value={hour}>
                {digits(hour)}:۰۰
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <p className="text-xs text-muted-foreground">
          {tx(
            "یادآوری تمرین در همین ساعت به وقت تهران ارسال می‌شود.",
            "The practice reminder is sent at this Tehran hour.",
          )}
        </p>
      </div>
      {error ? <p className="mt-3 text-xs text-rose-600">{error}</p> : null}
    </section>
  );
}
