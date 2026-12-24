import type { Locale } from "@/i18n/types";

const DEFAULT_ERROR = "الان امکان انجام این کار نیست. کمی بعد دوباره تلاش کنید.";
const NETWORK_ERROR = "اتصال برقرار نشد. کمی بعد دوباره تلاش کنید.";
const DEFAULT_ERROR_EN = "This can’t be done right now. Try again in a moment.";
const NETWORK_ERROR_EN = "Couldn’t connect. Try again in a moment.";

function pick(locale: Locale, fa: string, en: string) {
  return locale === "en" ? en : fa;
}

const EXACT_MAP: Record<string, string> = {
  "کاربر یافت نشد.": "هنرجو یافت نشد.",
  "کاربر یافت نشد": "هنرجو یافت نشد.",
  "کاربر غیرفعال یا یافت نشد.": "حساب شما در دسترس نیست.",
  "رکورد مورد نظر یافت نشد.": "مورد نظر یافت نشد.",
  "مورد نظر یافت نشد.": "مورد نظر یافت نشد.",
  "رکورد تکراری است.": "این مورد از قبل ثبت شده است.",
  "خطای داخلی سرور رخ داد.": DEFAULT_ERROR,
  "خطای ناشناخته از سرور": DEFAULT_ERROR,
  "احراز هویت لازم است.": "",
  "توکن نامعتبر است.": "",
  "توکن تازه‌سازی نامعتبر است.": "",
  "توکن تازه‌سازی منقضی یا باطل شده است.": "",
  "توکن تازه‌سازی الزامی است.": "",
  "Not Found": "مورد نظر یافت نشد.",
  "not found": "مورد نظر یافت نشد.",
  "property level should not exist": "این مقدار قابل ذخیره نیست.",
};

function looksTechnical(message: string): boolean {
  const lower = message.toLowerCase();
  return (
    lower.includes("backend") ||
    lower.includes("server") ||
    lower.includes("econnrefused") ||
    lower.includes("failed to fetch") ||
    lower.includes("networkerror") ||
    lower.includes("cannot get") ||
    lower.includes("cannot post") ||
    lower.includes("cannot patch") ||
    lower.includes("cannot delete") ||
    lower.includes("internal server") ||
    lower.includes("nestjs") ||
    /exception|stack|undefined|null is not/i.test(message)
  );
}

export function toAudienceMessage(
  status: number,
  code: string,
  raw: string,
  locale: Locale = "fa",
): string {
  if (code === "AUTH_EXPIRED") {
    return "";
  }

  if (status === 413 || code === "PAYLOAD_TOO_LARGE") {
    return pick(
      locale,
      "حجم فایل از سقف مجاز سرور بیشتر است. فایل کوچک‌تری انتخاب کنید یا تنظیمات آپلود سرور را بررسی کنید.",
      "The upload exceeds the server limit. Choose a smaller file or check the server upload settings.",
    );
  }

  const trimmed = raw.trim();
  if (locale === "fa" && EXACT_MAP[trimmed] !== undefined) {
    return EXACT_MAP[trimmed];
  }

  if (/should not exist/i.test(trimmed) || /must be one of/i.test(trimmed)) {
    return pick(
      locale,
      "ثبت تمرین انجام نشد. صفحه را یک‌بار تازه کنید و دوباره بزنید.",
      "The exercise wasn’t saved. Refresh the page and try again.",
    );
  }

  if (status === 401 || code === "UNAUTHORIZED") {
    if (trimmed.includes("توکن") || trimmed.includes("احراز هویت")) {
      return "";
    }
    if (locale === "en") return "Sign-in isn’t valid.";
    return trimmed || "ورود نامعتبر است.";
  }

  if (status === 404 || code === "NOT_FOUND") {
    if (trimmed.includes("کاربر")) return pick(locale, "هنرجو یافت نشد.", "Student not found.");
    if (trimmed.includes("دوره‌ای برای این هنرجو")) {
      return pick(
        locale,
        "دوره‌ای برای این هنرجو یافت نشد.",
        "No course was found for this student.",
      );
    }
    if (trimmed.includes("دوره")) return pick(locale, "دوره یافت نشد.", "Course not found.");
    if (trimmed.includes("جلسه")) return pick(locale, "جلسه یافت نشد.", "Session not found.");
    if (trimmed.includes("اسلاید")) return pick(locale, "اسلاید یافت نشد.", "Slide not found.");
    if (trimmed.includes("آزمون")) return pick(locale, "آزمون یافت نشد.", "Exam not found.");
    if (trimmed.includes("تمرین")) return pick(locale, "تمرین یافت نشد.", "Exercise not found.");
    if (trimmed.includes("پیوست") || trimmed.includes("فایل")) {
      return pick(locale, "فایل یافت نشد.", "File not found.");
    }
    return pick(locale, trimmed || "مورد نظر یافت نشد.", "That item wasn’t found.");
  }

  if (status >= 500 || code === "INTERNAL_SERVER_ERROR") {
    return pick(locale, DEFAULT_ERROR, DEFAULT_ERROR_EN);
  }

  if (status === 0 || code === "NETWORK" || looksTechnical(trimmed)) {
    return pick(locale, NETWORK_ERROR, NETWORK_ERROR_EN);
  }

  if (locale === "en" && /[\u0600-\u06FF]/.test(trimmed)) {
    return DEFAULT_ERROR_EN;
  }

  return trimmed || pick(locale, DEFAULT_ERROR, DEFAULT_ERROR_EN);
}

function isApiErrorLike(
  error: unknown,
): error is Error & { status: number; code: string } {
  return (
    error instanceof Error &&
    "status" in error &&
    "code" in error &&
    typeof (error as { status: unknown }).status === "number"
  );
}

/** User-facing copy for any thrown API/network error. Empty = do not show. */
export function audienceError(
  error: unknown,
  fallback = DEFAULT_ERROR,
  locale: Locale = "fa",
): string {
  const resolvedFallback =
    locale === "en" && fallback === DEFAULT_ERROR ? DEFAULT_ERROR_EN : fallback;
  if (isApiErrorLike(error)) {
    return (
      toAudienceMessage(error.status, error.code, error.message, locale) ||
      resolvedFallback
    );
  }
  if (error instanceof Error && looksTechnical(error.message)) {
    return pick(locale, NETWORK_ERROR, NETWORK_ERROR_EN);
  }
  if (error instanceof Error && error.message.trim()) {
    return (
      toAudienceMessage(0, "UNKNOWN", error.message, locale) || resolvedFallback
    );
  }
  return resolvedFallback;
}
