import type { StudioStudentSession } from "@/lib/api/studio";
import { toLatinDigits } from "@/lib/format";
import { formatJalali } from "@/lib/jalali";
import { teacherSessionStatus } from "@/lib/session-access";

export const CLASS_MARKS = [
  { id: "present" },
  { id: "offline" },
  { id: "absent" },
] as const;

const CATEGORY_LABELS: Record<string, [string, string]> = {
  تکنیک: ["تکنیک", "Technique"],
  هانون: ["هانون", "Hanon"],
  گام: ["گام", "Scales"],
  تئوری: ["تئوری", "Theory"],
  "تئوری موسیقی": ["تئوری موسیقی", "Music theory"],
  سلفژ: ["سلفژ", "Solfège"],
  قطعه: ["قطعه", "Piece"],
};

export function categoryLabel(
  category: string,
  tx: (fa: string, en: string) => string,
) {
  const pair = CATEGORY_LABELS[category];
  return pair ? tx(pair[0], pair[1]) : category;
}

export const AXES = ["تکنیک", "تئوری موسیقی", "قطعه", "سلفژ"] as const;
export type Axis = (typeof AXES)[number];
export type LessonField = { id: string; value: string };
export type Draft = { id: string; title: string; lessons: LessonField[] };
export type Drafts = Record<Axis, Draft[]>;
export const MAX_ROWS = 6;
export const MAX_LESSONS = 8;

export const TITLES_STORAGE_KEY = "etude-exercise-titles-v1";
export const LAST_TITLES_KEY = "etude-last-exercise-titles-v1";

const BOOK_EN: Record<string, string> = {
  بیر: "Beyer",
  "چرنی ۵۹۹": "Czerny 599",
  "چرنی ۲۹۹": "Czerny 299",
  "کلاسیک فاوریز": "Classics Favorites",
  "گام و آرپژ": "Scales and arpeggios",
  "تئوری موسیقی پرویز منصوری": "Parviz Mansouri, music theory",
  "کتاب هارمونی دوبوفسکی": "Dubovsky harmony",
  پوزولی: "Pozzoli",
  فونتن: "Fonteneau",
};

export function exerciseLabel(value: string, locale: "fa" | "en") {
  if (locale !== "en") return value;
  if (BOOK_EN[value]) return BOOK_EN[value];
  return value
    .replace(/[۰-۹]/g, (digit) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(digit)))
    .replace(/درس\s*/g, "Lesson ")
    .replace(/کلاس بعد/g, "Next class")
    .replace(/،/g, ",");
}

export const DEFAULT_TITLES: Record<Axis, string[]> = {
  تکنیک: ["بیر", "چرنی ۵۹۹", "چرنی ۲۹۹", "کلاسیک فاوریز", "گام و آرپژ"],
  "تئوری موسیقی": [
    "تئوری موسیقی پرویز منصوری",
    "کتاب هارمونی دوبوفسکی",
  ],
  قطعه: [],
  سلفژ: ["پوزولی", "فونتن"],
};

function emptyCustomTitles(): Record<Axis, string[]> {
  return { تکنیک: [], "تئوری موسیقی": [], قطعه: [], سلفژ: [] };
}

function emptyLastTitles(): Record<Axis, string> {
  return { تکنیک: "", "تئوری موسیقی": "", قطعه: "", سلفژ: "" };
}

export function readCustomTitles(): Record<Axis, string[]> {
  const fallback = emptyCustomTitles();
  if (typeof window === "undefined") return fallback;
  try {
    const raw = window.localStorage.getItem(TITLES_STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<Record<Axis, unknown>>;
    for (const axis of AXES) {
      const list = parsed[axis];
      if (!Array.isArray(list)) continue;
      fallback[axis] = list
        .filter((item): item is string => typeof item === "string")
        .map((item) => item.trim())
        .filter(Boolean);
    }
  } catch {
    return emptyCustomTitles();
  }
  return fallback;
}

export function readLastTitles(): Record<Axis, string> {
  const fallback = emptyLastTitles();
  if (typeof window === "undefined") return fallback;
  try {
    const raw = window.localStorage.getItem(LAST_TITLES_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<Record<Axis, unknown>>;
    for (const axis of AXES) {
      const value = parsed[axis];
      if (typeof value === "string" && value.trim()) {
        fallback[axis] = value.trim();
      }
    }
  } catch {
    return emptyLastTitles();
  }
  return fallback;
}

export function uniqueTitles(...groups: string[][]) {
  const seen = new Set<string>();
  const list: string[] = [];
  for (const group of groups) {
    for (const item of group) {
      const value = item.trim();
      if (!value || seen.has(value)) continue;
      seen.add(value);
      list.push(value);
    }
  }
  return list;
}

function defaultTitleFor(
  axis: Axis,
  lastTitles: Record<Axis, string>,
  options: string[],
) {
  if (axis === "قطعه") return "";
  const remembered = lastTitles[axis]?.trim();
  if (remembered && options.includes(remembered)) return remembered;
  return options[0] ?? "";
}

function newRowId() {
  return Math.random().toString(36).slice(2, 10);
}

export function makeLesson(value = ""): LessonField {
  return { id: newRowId(), value };
}

export function makeDraft(title = "", lessons?: string[]): Draft {
  const values = lessons && lessons.length > 0 ? lessons : [""];
  return {
    id: newRowId(),
    title,
    lessons: values.map((value) => makeLesson(value)),
  };
}

export function initialDrafts(): Drafts {
  const last = readLastTitles();
  const custom = readCustomTitles();
  const drafts = emptyCustomTitles() as unknown as Drafts;
  for (const axis of AXES) {
    const options = uniqueTitles(DEFAULT_TITLES[axis], custom[axis]);
    drafts[axis] = [
      makeDraft(defaultTitleFor(axis, last, options)),
    ];
  }
  return drafts;
}

function lessonToken(raw: string) {
  const trimmed = raw.trim();
  if (!trimmed) return "";
  const latin = toLatinDigits(trimmed).replace(/\s/g, "");
  if (/^\d+$/.test(latin)) return latin;
  const prefixed = latin.match(/^(?:درس|lesson)\s*(\d+)$/i);
  if (prefixed?.[1]) return prefixed[1];
  return trimmed;
}

function formatLessons(values: string[]) {
  const numbers: string[] = [];
  const texts: string[] = [];
  const seen = new Set<string>();
  for (const value of values) {
    const token = lessonToken(value);
    if (!token || seen.has(token)) continue;
    seen.add(token);
    if (/^\d+$/.test(token)) numbers.push(token);
    else texts.push(token);
  }
  const lesson = numbers.length > 0 ? `درس ${numbers.join("، ")}` : "";
  const source = [lesson, ...texts].filter(Boolean).join(" · ");
  return {
    source: source || undefined,
    sources: [...numbers, ...texts],
  };
}

export function collectItems(drafts: Drafts) {
  const items: Array<{
    category: Axis;
    title: string;
    source?: string;
    sources?: string[];
  }> = [];
  for (const axis of AXES) {
    for (const row of drafts[axis]) {
      const title = row.title.trim();
      if (axis === "قطعه") {
        if (title) items.push({ category: axis, title });
        continue;
      }
      const formatted = formatLessons(
        Array.isArray(row.lessons) ? row.lessons.map((item) => item.value) : [],
      );
      if (title && formatted.source) {
        items.push({
          category: axis,
          title,
          source: formatted.source,
          sources: formatted.sources,
        });
      }
    }
  }
  return items;
}

export type AttendanceStatus = (typeof CLASS_MARKS)[number]["id"];

export type SessionLabelCopy = {
  noDate: string;
  missed: string;
  current: string;
  saved: string;
  access: Record<string, string>;
};

const ABSENCE_DATE_KEY = "etude-teacher-absence-dates";

export function readAbsenceDates(): Record<string, string> {
  if (typeof window === "undefined") return {};
  try {
    const parsed = JSON.parse(
      window.sessionStorage.getItem(ABSENCE_DATE_KEY) || "{}",
    ) as unknown;
    if (!parsed || typeof parsed !== "object") return {};
    return Object.fromEntries(
      Object.entries(parsed).filter(
        (entry): entry is [string, string] =>
          typeof entry[0] === "string" && typeof entry[1] === "string",
      ),
    );
  } catch {
    return {};
  }
}

export function rememberAbsenceDate(sessionId: string, iso: string) {
  const next = { ...readAbsenceDates(), [sessionId]: iso.slice(0, 10) };
  window.sessionStorage.setItem(ABSENCE_DATE_KEY, JSON.stringify(next));
  return next;
}

export function sessionOptionLabel(
  item: StudioStudentSession,
  draftHeldOn: string | undefined,
  copy: SessionLabelCopy,
  locale: "fa" | "en",
) {
  const raw = (item.heldOn || draftHeldOn || "").slice(0, 10);
  const dated = raw ? formatJalali(raw, "", locale) : "";
  if (item.attendance === "absent") {
    return `${dated || copy.noDate} · ${copy.missed}`;
  }
  const when = dated || (item.current ? copy.current : copy.noDate);
  const access = teacherSessionStatus(item.attendance);
  return `${when}${item.confirmed ? ` · ${copy.saved}` : ""} · ${copy.access[access]}`;
}
