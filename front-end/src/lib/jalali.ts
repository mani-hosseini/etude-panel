import type { Locale } from "@/i18n/types";
import { toFa } from "@/lib/format";

const BREAKS = [
  -61, 9, 38, 199, 426, 686, 756, 818, 1111, 1181, 1210, 1635, 2060, 2292,
  2324, 2394, 2456, 3178,
];

export const JALALI_MONTHS = [
  "فروردین",
  "اردیبهشت",
  "خرداد",
  "تیر",
  "مرداد",
  "شهریور",
  "مهر",
  "آبان",
  "آذر",
  "دی",
  "بهمن",
  "اسفند",
] as const;

export const JALALI_MONTHS_EN = [
  "Farvardin",
  "Ordibehesht",
  "Khordad",
  "Tir",
  "Mordad",
  "Shahrivar",
  "Mehr",
  "Aban",
  "Azar",
  "Dey",
  "Bahman",
  "Esfand",
] as const;

export const JALALI_WEEKDAYS = ["ش", "ی", "د", "س", "چ", "پ", "ج"] as const;

export function jalaliMonthName(index: number, locale: Locale = "fa") {
  return locale === "en" ? JALALI_MONTHS_EN[index] : JALALI_MONTHS[index];
}

export type JalaliDate = { jy: number; jm: number; jd: number };

function div(a: number, b: number) {
  return Math.trunc(a / b);
}

function jalCal(jy: number) {
  const bl = BREAKS.length;
  const gy = jy + 621;
  let leapJ = -14;
  let jp = BREAKS[0]!;
  let jump = 0;
  let i = 1;
  for (; i < bl; i += 1) {
    const jm = BREAKS[i]!;
    jump = jm - jp;
    if (jy < jm) break;
    leapJ += div(jump, 33) * 8 + div(jump % 33, 4);
    jp = jm;
  }
  let n = jy - jp;
  leapJ += div(n, 33) * 8 + div((n % 33) + 3, 4);
  if (jump % 33 === 4 && jump - n === 4) leapJ += 1;
  const leapG = div(gy, 4) - div((div(gy, 100) + 1) * 3, 4) - 150;
  const march = 20 + leapJ - leapG;
  if (jump - n < 6) n = n - jump + div(jump + 4, 33) * 33;
  let leap = (((n + 1) % 33) - 1) % 4;
  if (leap === -1) leap = 4;
  return { leap, gy, march };
}

function g2d(gy: number, gm: number, gd: number) {
  let d =
    div((gy + div(gm - 8, 6) + 100100) * 1461, 4) +
    div(153 * ((gm + 9) % 12) + 2, 5) +
    gd -
    34840408;
  d = d - div(div(gy + 100100 + div(gm - 8, 6), 100) * 3, 4) + 752;
  return d;
}

function d2g(jdn: number) {
  let j = 4 * jdn + 139361631;
  j = j + div(div(4 * jdn + 183187720, 146097) * 3, 4) * 4 - 3908;
  const i = div(j % 1461, 4) * 5 + 308;
  const gd = div(i % 153, 5) + 1;
  const gm = (div(i, 153) % 12) + 1;
  const gy = div(j, 1461) - 100100 + div(8 - gm, 6);
  return { gy, gm, gd };
}

function j2d(jy: number, jm: number, jd: number) {
  const r = jalCal(jy);
  return g2d(r.gy, 3, r.march) + (jm - 1) * 31 - div(jm, 7) * (jm - 7) + jd - 1;
}

function d2j(jdn: number) {
  const gy = d2g(jdn).gy;
  let jy = gy - 621;
  const r = jalCal(jy);
  const jdn1f = g2d(gy, 3, r.march);
  let k = jdn - jdn1f;
  if (k >= 0) {
    if (k <= 185) {
      return { jy, jm: 1 + div(k, 31), jd: (k % 31) + 1 };
    }
    k -= 186;
  } else {
    jy -= 1;
    k += 179;
    if (r.leap === 1) k += 1;
  }
  return { jy, jm: 7 + div(k, 30), jd: (k % 30) + 1 };
}

export function toJalali(gy: number, gm: number, gd: number): JalaliDate {
  return d2j(g2d(gy, gm, gd));
}

export function toGregorian(jy: number, jm: number, jd: number) {
  return d2g(j2d(jy, jm, jd));
}

export function isLeapJalaliYear(jy: number) {
  return jalCal(jy).leap === 0;
}

export function jalaliMonthLength(jy: number, jm: number) {
  if (jm <= 6) return 31;
  if (jm <= 11) return 30;
  return isLeapJalaliYear(jy) ? 30 : 29;
}

export function isoToJalali(iso: string): JalaliDate | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!match) return null;
  return toJalali(Number(match[1]), Number(match[2]), Number(match[3]));
}

export function jalaliToIso(jy: number, jm: number, jd: number) {
  const { gy, gm, gd } = toGregorian(jy, jm, jd);
  return `${gy}-${String(gm).padStart(2, "0")}-${String(gd).padStart(2, "0")}`;
}

export function todayJalali(): JalaliDate {
  const now = new Date();
  return toJalali(now.getFullYear(), now.getMonth() + 1, now.getDate());
}

export function classDateLabel(
  heldOn: string | null | undefined,
  empty = "تاریخ ثبت نشده",
  locale: Locale = "fa",
) {
  const fallback =
    locale === "en" && empty === "تاریخ ثبت نشده" ? "Date not saved" : empty;
  return formatJalali(heldOn, fallback, locale);
}

export function sharedRegisteredOn(
  items: Array<{ registeredOn?: string | null }>,
) {
  const dates = [
    ...new Set(
      items
        .map((item) => item.registeredOn)
        .filter((value): value is string => Boolean(value)),
    ),
  ];
  return dates.length === 1 ? dates[0] : null;
}

function jalaliText(value: string | null | undefined) {
  const trimmed = value?.trim();
  if (!trimmed) return null;
  if (!JALALI_MONTHS.some((month) => trimmed.includes(month))) return null;
  return trimmed;
}

/** One shared Jalali day for these assignments, from the stored date or the saved label. */
export function storedDateLabel(value: string | null | undefined) {
  return formatJalali(value, "") || jalaliText(value);
}

export function assignmentDateText(item: {
  registeredOn?: string | null;
  dueLabel?: string | null;
}) {
  return storedDateLabel(item.dueLabel) || storedDateLabel(item.registeredOn);
}

export function visibleAssignmentDate(
  items: Array<{ registeredOn?: string | null; dueLabel?: string | null }>,
) {
  const labels = new Set<string>();
  for (const item of items) {
    const label = assignmentDateText(item);
    if (label) labels.add(label);
  }
  if (labels.size !== 1) return null;
  return [...labels][0] ?? null;
}

export function sessionEnteredDate(
  items: Array<{
    title?: string | null;
    registeredOn?: string | null;
    dueLabel?: string | null;
  }>,
  homeworkTitle?: string | null,
) {
  const dated = items.flatMap((item) => {
    const date = assignmentDateText(item);
    return date ? [{ title: item.title, date }] : [];
  });
  const titled = homeworkTitle
    ? dated.find((item) => item.title === homeworkTitle)
    : undefined;
  if (titled) return titled.date;
  const unique = [...new Set(dated.map((item) => item.date))];
  return unique.length === 1 ? unique[0] : null;
}

export function assignmentsRegisteredPhrase(value: string | null | undefined) {
  const label = formatJalali(value, "") || jalaliText(value);
  return label ? `تکالیف در ${label} ثبت شده` : null;
}

export function formatJalali(
  iso: string | null | undefined,
  empty = "—",
  locale: Locale = "fa",
) {
  if (!iso) return empty;
  const jalali = isoToJalali(iso);
  if (!jalali) return empty;
  const day = locale === "en" ? String(jalali.jd) : toFa(jalali.jd);
  const year = locale === "en" ? String(jalali.jy) : toFa(jalali.jy);
  return `${day} ${jalaliMonthName(jalali.jm - 1, locale)} ${year}`;
}

export function shiftJalaliMonth(jy: number, jm: number, delta: number) {
  let month = jm + delta;
  let year = jy;
  while (month < 1) {
    month += 12;
    year -= 1;
  }
  while (month > 12) {
    month -= 12;
    year += 1;
  }
  return { jy: year, jm: month };
}
