"use client";

import { useEffect, useState } from "react";

import { IranClock } from "@/components/calendar/IranClock";
import { MonthCalendar } from "@/components/calendar/MonthCalendar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useI18n } from "@/i18n/I18nProvider";
import { calendarApi } from "@/lib/api/calendar";
import type { CalendarAudience } from "@/lib/calendar/types";
import { displayStoredText } from "@/lib/format";

export function CalendarPage({ audience }: { audience: CalendarAudience }) {
  const { tx } = useI18n();
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-slate-900">
            {tx("تقویم", "Calendar")}
          </h2>
          <p className="mt-0.5 text-sm text-slate-500">
            {tx(
              "ساعت و تاریخ به وقت تهران است و به ساعت دستگاه وابسته نیست.",
              "Time and date follow Tehran and do not depend on the device clock.",
            )}
          </p>
        </div>
        <IranClock audience={audience} />
      </div>
      <MonthCalendar audience={audience} />
      {audience === "admin" ? <OccasionManager /> : null}
    </div>
  );
}

function OccasionManager() {
  const { tx, digits, locale } = useI18n();
  const [year, setYear] = useState(1405);
  const [rows, setRows] = useState<
    Array<{
      id: string;
      month: number;
      day: number;
      title: string;
      isOfficialHoliday: boolean;
    }>
  >([]);
  const [coverage, setCoverage] = useState<string>("unknown");
  const [title, setTitle] = useState("");
  const [month, setMonth] = useState("1");
  const [day, setDay] = useState("1");
  const [holiday, setHoliday] = useState(true);
  const [message, setMessage] = useState<string | null>(null);

  const load = (target = year) =>
    calendarApi.occasions(target).then((data) => {
      setRows(data.occasions);
      setCoverage(data.coverage);
    });

  useEffect(() => {
    let cancelled = false;
    void calendarApi
      .occasions(year)
      .then((data) => {
        if (cancelled) return;
        setRows(data.occasions);
        setCoverage(data.coverage);
      })
      .catch(() => {
        if (!cancelled) {
          setMessage(
            tx("فهرست مناسبت‌ها خوانده نشد.", "Couldn’t load occasions."),
          );
        }
      });
    return () => {
      cancelled = true;
    };
  }, [year, tx]);

  return (
    <section className="rounded-3xl border border-slate-200 bg-white p-4 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-bold text-slate-900">
            {tx("مناسبت‌ها و تعطیلات", "Occasions and holidays")}
          </h3>
          <p className="text-xs text-slate-500">
            {tx("وضعیت سال", "Year status")} {digits(year)}:{" "}
            {coverage === "unknown"
              ? tx("نامشخص", "Unknown")
              : coverage === "holidays"
                ? tx("تعطیلات رسمی", "Official holidays")
                : tx("کامل", "Complete")}
          </p>
        </div>
        <Input
          value={String(year)}
          onChange={(event) => setYear(Number(event.target.value) || year)}
          className="h-10 w-28 rounded-xl"
          inputMode="numeric"
          aria-label={tx("سال شمسی", "Jalali year")}
        />
      </div>
      <form
        className="mt-4 grid gap-2 sm:grid-cols-[5rem_5rem_1fr_auto]"
        onSubmit={(event) => {
          event.preventDefault();
          void calendarApi
            .createOccasion({
              year,
              month: Number(month),
              day: Number(day),
              title: title.trim(),
              kind: holiday ? "OFFICIAL" : "NATIONAL",
              isOfficialHoliday: holiday,
              source: "ثبت موردی مدیر سیستم",
            })
            .then(() => {
              setTitle("");
              setMessage(tx("مناسبت ثبت شد.", "Occasion saved."));
              return load();
            })
            .catch(() =>
              setMessage(tx("ثبت مناسبت انجام نشد.", "Couldn’t save the occasion.")),
            );
        }}
      >
        <Input
          value={month}
          onChange={(event) => setMonth(event.target.value)}
          placeholder={tx("ماه", "Month")}
          className="h-10 rounded-xl"
        />
        <Input
          value={day}
          onChange={(event) => setDay(event.target.value)}
          placeholder={tx("روز", "Day")}
          className="h-10 rounded-xl"
        />
        <Input
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          placeholder={tx("عنوان مناسبت", "Occasion title")}
          className="h-10 rounded-xl"
        />
        <Button type="submit" className="rounded-xl" disabled={title.trim().length < 2}>
          {tx("ثبت", "Save")}
        </Button>
      </form>
      <label className="mt-2 flex items-center gap-2 text-xs text-slate-600">
        <input
          type="checkbox"
          checked={holiday}
          onChange={(event) => setHoliday(event.target.checked)}
        />
        {tx("تعطیل رسمی", "Official holiday")}
      </label>
      {message ? <p className="mt-2 text-xs text-slate-500">{message}</p> : null}
      <ul className="mt-4 max-h-72 space-y-1 overflow-y-auto">
        {rows.map((row) => (
          <li
            key={row.id}
            className="flex items-center justify-between gap-3 rounded-xl px-2 py-1.5 text-sm hover:bg-slate-50"
          >
            <span className={row.isOfficialHoliday ? "text-rose-700" : "text-slate-700"}>
              {digits(row.day)} / {digits(row.month)} · {displayStoredText(row.title, locale)}
            </span>
            <button
              type="button"
              className="text-xs text-slate-400"
              onClick={() =>
                void calendarApi.deleteOccasion(row.id).then(() => load())
              }
            >
              {tx("حذف", "Delete")}
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
