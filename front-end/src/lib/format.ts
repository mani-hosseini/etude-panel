import type { Locale } from "@/i18n/types";

/** Convert Latin digits to Persian digits (idempotent on already-Persian). */
export function toFa(n: string | number): string {
  return String(n).replace(/\d/g, (d) => "۰۱۲۳۴۵۶۷۸۹"[Number(d)]!);
}

export function toLatinDigits(value: string): string {
  return value.replace(/[۰-۹]/g, (d) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(d)));
}

const JALALI_MONTH_EN: Record<string, string> = {
  فروردین: "Farvardin",
  اردیبهشت: "Ordibehesht",
  خرداد: "Khordad",
  تیر: "Tir",
  مرداد: "Mordad",
  شهریور: "Shahrivar",
  مهر: "Mehr",
  آبان: "Aban",
  آذر: "Azar",
  دی: "Dey",
  بهمن: "Bahman",
  اسفند: "Esfand",
};

/** Show stored Persian dates and digits in Latin script when the UI is English. */
export function presentText(
  value: string | null | undefined,
  locale: Locale = "fa",
): string {
  if (!value) return "";
  if (locale !== "en") return value;
  let text = toLatinDigits(value);
  for (const [fa, en] of Object.entries(JALALI_MONTH_EN)) {
    text = text.replaceAll(fa, en);
  }
  return text;
}

const STORED_EN: Array<[string, string]> = [
  ["تئوری موسیقی پرویز منصوری", "Parviz Mansouri, music theory"],
  ["کتاب هارمونی دوبوفسکی", "Dubovsky harmony"],
  ["کتاب هارمونی دوبفسکی", "Dubovsky harmony"],
  ["نمره بعد از اجرا در کلاس ثبت می‌شود", "The score is recorded after the piece is played in class"],
  ["چرنی ۵۹۹", "Czerny 599"],
  ["چرنی ۲۹۹", "Czerny 299"],
  ["کلاسیک فاوریز", "Classics Favorites"],
  ["گام و آرپژ", "Scales and arpeggios"],
  ["تئوری موسیقی", "Music theory"],
  ["ثبت شده در", "Recorded on"],
  ["تاریخ ثبت نشده", "Date not saved"],
  ["کلاس بعد", "Next class"],
  ["تکنیک", "Technique"],
  ["سلفژ", "Solfège"],
  ["پوزولی", "Pozzoli"],
  ["فونتن", "Fonteneau"],
  ["هانون", "Hanon"],
  ["چرنی", "Czerny"],
  ["قطعه", "Piece"],
  ["بیر", "Beyer"],
];

/** English reading of stored academy labels: books, tracks, lessons, and dates. */
export function displayStoredText(
  value: string | null | undefined,
  locale: Locale = "fa",
): string {
  if (!value) return "";
  if (locale !== "en") return value;
  let text = value;
  for (const [fa, en] of STORED_EN) text = text.replaceAll(fa, en);
  text = text.replace(/درس\s*/g, "Lesson ");
  text = text.replace(/جلسه(?:ٔ|\u200c)?\s*/g, "Session ");
  text = text.replace(/پیانو/g, "Piano");
  text = text.replace(/مورد/g, "item");
  text = presentText(text, "en").replace(/،/g, ",");
  return text;
}

function pad2(value: string): string {
  return value.padStart(2, "0");
}

function formatClock(hhmm: string, locale: Locale = "fa"): string {
  const latin = toLatinDigits(hhmm).trim();
  const [hourRaw, minuteRaw] = latin.split(":");
  const hour = String(Number(hourRaw));
  const minute = minuteRaw ?? "00";
  const digits = (value: string) =>
    locale === "en" ? value : toFa(value);
  if (minute === "00" || minute === "0") return digits(hour);
  return `${digits(hour)}:${digits(pad2(minute))}`;
}

/** e.g. 11:00 + 13:00 → «۱۱ تا ۱۳» or «11–13». */
export function formatTimeRange(
  start?: string | null,
  end?: string | null,
  fallback = "",
  locale: Locale = "fa",
): string {
  if (!start?.trim() || !end?.trim()) return fallback;
  const joiner = locale === "en" ? "–" : "تا";
  return `${formatClock(start, locale)} ${joiner} ${formatClock(end, locale)}`;
}

export function parseTimeRange(
  label?: string | null,
): { start: string; end: string } | null {
  if (!label?.trim()) return null;
  const latin = toLatinDigits(label);
  const match = latin.match(
    /(\d{1,2})(?::(\d{2}))?\s*(?:تا|—|-|–)\s*(\d{1,2})(?::(\d{2}))?/,
  );
  if (!match) return null;
  return {
    start: `${pad2(match[1]!)}:${match[2] ?? "00"}`,
    end: `${pad2(match[3]!)}:${match[4] ?? "00"}`,
  };
}

export const WEEKDAYS = [
  "شنبه",
  "یکشنبه",
  "دوشنبه",
  "سه‌شنبه",
  "چهارشنبه",
  "پنجشنبه",
  "جمعه",
] as const;

export type Weekday = (typeof WEEKDAYS)[number];

export function normalizeWeekday(value: string): Weekday | string {
  const compact = value.replace(/‌/g, "").replace(/\s/g, "").trim();
  return WEEKDAYS.find((day) => day.replace(/‌/g, "") === compact) ?? value.trim();
}

export function parseDays(
  days?: string[] | null,
  fallback?: string | null,
): Weekday[] {
  const source =
    days && days.length > 0 ? days : fallback ? [fallback] : [];
  const tokens = source.flatMap((item) =>
    String(item)
      .split(/[،,]/)
      .map((part) => part.trim())
      .filter(Boolean),
  );
  const normalized = tokens.map((item) => normalizeWeekday(item));
  return WEEKDAYS.filter((day) => normalized.includes(day));
}

export function formatDays(
  days?: string[] | null,
  fallback?: string | null,
  locale: Locale = "fa",
): string {
  const parsed = parseDays(days, fallback);
  if (locale === "en") return parsed.map((day) => WEEKDAY_EN[day]).join(", ");
  return parsed.join("، ");
}

const WEEKDAY_EN: Record<Weekday, string> = {
  شنبه: "Saturday",
  یکشنبه: "Sunday",
  دوشنبه: "Monday",
  "سه‌شنبه": "Tuesday",
  چهارشنبه: "Wednesday",
  پنجشنبه: "Thursday",
  جمعه: "Friday",
};

const WEEKDAY_EN_PLURAL: Record<Weekday, string> = {
  شنبه: "Saturdays",
  یکشنبه: "Sundays",
  دوشنبه: "Mondays",
  "سه‌شنبه": "Tuesdays",
  چهارشنبه: "Wednesdays",
  پنجشنبه: "Thursdays",
  جمعه: "Fridays",
};

export function displayWeekday(day: string, locale: Locale = "fa"): string {
  const normalized = normalizeWeekday(day);
  if (locale !== "en") return String(normalized);
  if ((WEEKDAYS as readonly string[]).includes(normalized)) {
    return WEEKDAY_EN[normalized as Weekday];
  }
  return day;
}

export function formatClassDays(
  days?: string[] | null,
  fallback?: string | null,
  locale: Locale = "fa",
): string {
  const parsed = parseDays(days, fallback);
  if (locale === "en") {
    if (parsed.length === 1) return WEEKDAY_EN_PLURAL[parsed[0]!];
    return parsed.map((day) => WEEKDAY_EN[day]).join(", ");
  }
  if (parsed.length === 1) return weekdayPlural(parsed[0]!);
  return parsed.join("، ");
}

/** Plural weekday for display, e.g. پنج‌شنبه → پنج‌شنبه‌ها */
export function weekdayPlural(day: string): string {
  const base = day.replace(/‌?ها$/, "").trim();
  if (!base) return day;
  return `${base}‌ها`;
}

/** Strip trailing level labels like « — سطح پایه» from course titles. */
export function cleanCourseTitle(title: string): string {
  return title
    .replace(/\s*[—\-–]\s*سطح\s*پایه\s*/g, "")
    .replace(/\s*سطح\s*پایه\s*/g, "")
    .trim();
}

export function formatBytes(bytes: number, locale: Locale = "fa"): string {
  const digits = (value: string | number) =>
    locale === "en" ? String(value) : toFa(value);
  const unit =
    locale === "en"
      ? { b: "B", kb: "KB", mb: "MB" }
      : { b: "بایت", kb: "کیلوبایت", mb: "مگابایت" };
  if (!Number.isFinite(bytes) || bytes < 0) return `${digits(0)} ${unit.b}`;
  if (bytes < 1024) return `${digits(bytes)} ${unit.b}`;
  if (bytes < 1024 * 1024) {
    return `${digits((bytes / 1024).toFixed(1))} ${unit.kb}`;
  }
  return `${digits((bytes / (1024 * 1024)).toFixed(1))} ${unit.mb}`;
}

export function formatDateTimeFa(
  value: string | null | undefined,
  locale: Locale = "fa",
): string {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat(locale === "en" ? "en-GB" : "fa-IR", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Tehran",
  }).format(date);
}

function minutesSince(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return Math.max(0, Math.floor((Date.now() - date.getTime()) / 60000));
}

export function formatRelativeFa(
  value: string | null | undefined,
  locale: Locale = "fa",
): string {
  if (!value) return "—";
  const min = minutesSince(value);
  if (min == null) return "—";
  const n = (value: number) => (locale === "en" ? String(value) : toFa(value));
  if (locale === "en") {
    if (min < 1) return "Just now";
    if (min < 60) return `${n(min)} min ago`;
    const hour = Math.floor(min / 60);
    if (hour < 24) return `${n(hour)} hr ago`;
    const day = Math.floor(hour / 24);
    if (day === 1) return "Yesterday";
    if (day < 7) return `${n(day)} days ago`;
    return formatDateTimeFa(value, locale);
  }
  if (min < 1) return "همین الان";
  if (min < 60) return `${n(min)} دقیقه پیش`;
  const hour = Math.floor(min / 60);
  if (hour < 24) return `${n(hour)} ساعت پیش`;
  const day = Math.floor(hour / 24);
  if (day === 1) return "دیروز";
  if (day < 7) return `${n(day)} روز پیش`;
  return formatDateTimeFa(value, locale);
}

export function formatWaitFa(
  value: string | null | undefined,
  locale: Locale = "fa",
): string {
  if (!value) return "—";
  const min = minutesSince(value);
  if (min == null) return "—";
  const n = (count: number) => (locale === "en" ? String(count) : toFa(count));
  if (locale === "en") {
    if (min < 1) return "Just now";
    if (min < 60) return `Waiting ${n(min)} min`;
    const hour = Math.floor(min / 60);
    if (hour < 24) return `Waiting ${n(hour)} hr`;
    return `Waiting ${n(Math.floor(hour / 24))} days`;
  }
  if (min < 1) return "همین الان";
  if (min < 60) return `${n(min)} دقیقه در انتظار`;
  const hour = Math.floor(min / 60);
  if (hour < 24) return `${n(hour)} ساعت در انتظار`;
  return `${n(Math.floor(hour / 24))} روز در انتظار`;
}

export function hasExecutionScore(score?: number | null): boolean {
  return (score ?? 0) > 0;
}

export function executionScoreLabel(
  score?: number | null,
  locale: Locale = "fa",
): string {
  if (!hasExecutionScore(score)) {
    return locale === "en"
      ? "The score is recorded after the piece is played in class"
      : "نمره بعد از اجرا در کلاس ثبت می‌شود";
  }
  const value = locale === "en" ? String(score ?? 0) : toFa(score ?? 0);
  const max = locale === "en" ? "100" : toFa(100);
  return locale === "en"
    ? `Performance score ${value} of ${max}`
    : `امتیاز اجرا ${value} از ${max}`;
}

/** Exam grade is out of 100. */
export const EXAM_SCORE_MAX = 100;

export function formatExamScoreValue(
  score: number,
  locale: Locale = "fa",
): string {
  const raw = Number.isInteger(score) ? String(score) : score.toFixed(1);
  if (locale === "en") return raw;
  return toFa(raw).replace(".", "٫");
}

export function formatExamScore(
  score: number | null | undefined,
  locale: Locale = "fa",
): string {
  if (score == null || !Number.isFinite(score)) return "—";
  const value = formatExamScoreValue(score, locale);
  const max = locale === "en" ? String(EXAM_SCORE_MAX) : toFa(EXAM_SCORE_MAX);
  return locale === "en" ? `${value} of ${max}` : `${value} از ${max}`;
}

export function displayPdfName(
  name: string | null | undefined,
  fallback: string,
): string {
  const trimmed = name?.trim();
  if (!trimmed) return fallback;
  if (
    /^(exam|answer|submission|exercise|attachment|slide)-[a-z0-9]+-[a-f0-9]{6,}\.[a-z0-9]+$/i.test(
      trimmed,
    )
  ) {
    return fallback;
  }
  return trimmed;
}
