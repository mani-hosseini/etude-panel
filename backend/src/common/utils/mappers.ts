/** Persian letters, ZWNJ, spaces, and parentheses for names like «مانی (علی)». */
export const PERSIAN_NAME_PATTERN =
  /^[\u0600-\u06FF\u200c\s()（）﴾﴿]{2,80}$/;

const PERSIAN_NAME_REGEX = PERSIAN_NAME_PATTERN;

export function isPersianName(value: string): boolean {
  return PERSIAN_NAME_REGEX.test(value.trim());
}

export function normalizeName(value: string): string {
  return value.trim().replace(/\s+/g, ' ');
}

/** Latin letters, spaces, apostrophes, and hyphens. */
export const ENGLISH_NAME_PATTERN =
  /^[A-Za-z]+(?:[ '\-][A-Za-z]+)*$/;

export function normalizeEnglishName(value: string): string {
  return value.trim().replace(/\s+/g, ' ');
}

const PERSIAN_DIGITS = '۰۱۲۳۴۵۶۷۸۹';
const ARABIC_DIGITS = '٠١٢٣٤٥٦٧٨٩';

/** Keep only ASCII digits so کد ملی can be typed with Persian/Arabic numerals. */
export function normalizeNationalId(value: string): string {
  const mapped = value.trim().replace(/[۰-۹٠-٩]/g, (ch) => {
    const persian = PERSIAN_DIGITS.indexOf(ch);
    if (persian >= 0) return String(persian);
    const arabic = ARABIC_DIGITS.indexOf(ch);
    return arabic >= 0 ? String(arabic) : ch;
  });
  return mapped.replace(/\D/g, '');
}

/** Student rank 1–10. Unknown legacy values (e.g. «پایه») become 1. */
export function normalizeStudentLevel(value?: string | null): string {
  const n = Number.parseInt(String(value ?? '').trim(), 10);
  if (n >= 1 && n <= 10) return String(n);
  return '1';
}

export function toPersianDigits(value: string | number): string {
  return String(value).replace(/\d/g, (digit) => '۰۱۲۳۴۵۶۷۸۹'[Number(digit)]!);
}

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function isUuid(value: string): boolean {
  return UUID_RE.test(value);
}

export const SESSION_STATUS_API = {
  AVAILABLE: 'available',
  UPCOMING: 'upcoming',
  LOCKED: 'locked',
} as const;

export const LESSON_STATUS_API = {
  DONE: 'done',
  NEXT: 'next',
  PLANNED: 'planned',
} as const;

export const SLIDE_KIND_API = {
  COVER: 'cover',
  LESSON: 'lesson',
  VISUAL: 'visual',
  OUTRO: 'outro',
} as const;

/** Farthest-viewed slide completion. Once completed, stays at 100%. */
export function slideProgressPercent(
  lastSlideIndex: number,
  slideCount: number,
  completedAt?: Date | string | null,
): number {
  if (slideCount <= 0) return 0;
  if (completedAt) return 100;
  return Math.min(
    100,
    Math.round(((Math.max(lastSlideIndex, 0) + 1) / slideCount) * 100),
  );
}
