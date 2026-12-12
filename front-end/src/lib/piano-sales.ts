import type { Locale } from "@/i18n/types";
import { toFa, toLatinDigits } from "@/lib/format";
import {
  JALALI_MONTHS,
  isoToJalali,
  jalaliToIso,
  shiftJalaliMonth,
  todayJalali,
} from "@/lib/jalali";

const KIND_LABELS = {
  upright: { fa: "دیواری", en: "Upright" },
  grand: { fa: "گرند", en: "Grand" },
  digital: { fa: "دیجیتال", en: "Digital" },
} as const;

export const PIANO_KINDS = [
  { id: "upright", label: KIND_LABELS.upright.fa },
  { id: "grand", label: KIND_LABELS.grand.fa },
  { id: "digital", label: KIND_LABELS.digital.fa },
] as const;

export type PianoKind = (typeof PIANO_KINDS)[number]["id"];

export type PianoSale = {
  id: string;
  firstName: string;
  lastName: string;
  phone: string;
  address: string;
  soldAt: string;
  price: number;
  kind: PianoKind;
  brand: string;
  model: string;
  color: string;
  serial: string;
  notes: string;
  createdAt: string;
};

export type PianoSaleDraft = {
  firstName: string;
  lastName: string;
  phone: string;
  address: string;
  soldAt: string;
  price: string;
  kind: PianoKind;
  brand: string;
  model: string;
  color: string;
  serial: string;
  notes: string;
};

const KIND_TONE: Record<PianoKind, string> = {
  upright: "#0047ff",
  grand: "#0b1a3d",
  digital: "#b08968",
};

export function pianoKindLabel(kind: PianoKind, locale: Locale = "fa") {
  const labels = KIND_LABELS[kind];
  if (!labels) return kind;
  return locale === "en" ? labels.en : labels.fa;
}

export function pianoKindColor(kind: PianoKind) {
  return KIND_TONE[kind];
}

export function buyerName(sale: Pick<PianoSale, "firstName" | "lastName">) {
  return `${sale.firstName} ${sale.lastName}`.trim();
}

export function buyerInitials(sale: Pick<PianoSale, "firstName" | "lastName">) {
  const first = sale.firstName.trim().slice(0, 1);
  const last = sale.lastName.trim().slice(0, 1);
  return `${first}${last}` || "—";
}

export function saleMatchesQuery(sale: PianoSale, query: string) {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  const hay =
    `${buyerName(sale)} ${sale.phone} ${sale.address} ${instrumentTitle(sale)} ${sale.serial} ${sale.color}`.toLowerCase();
  return hay.includes(q);
}

export function instrumentTitle(sale: Pick<PianoSale, "brand" | "model">) {
  return `${sale.brand} ${sale.model}`.trim();
}

function moneyLocale(locale: Locale) {
  return locale === "en" ? "en-US" : "fa-IR";
}

export function formatTomanAmount(value: number, locale: Locale = "fa") {
  return value.toLocaleString(moneyLocale(locale));
}

export function formatToman(value: number, locale: Locale = "fa") {
  const amount = formatTomanAmount(value, locale);
  return locale === "en" ? `${amount} Toman` : `${amount} تومان`;
}

export function compactToman(value: number, locale: Locale = "fa") {
  const loc = moneyLocale(locale);
  const abs = Math.abs(value);
  if (abs >= 1_000_000_000) {
    const amount = (value / 1_000_000_000).toLocaleString(loc, {
      maximumFractionDigits: 1,
    });
    return locale === "en" ? `${amount} billion` : `${amount} میلیارد`;
  }
  if (abs >= 1_000_000) {
    const amount = (value / 1_000_000).toLocaleString(loc, {
      maximumFractionDigits: 0,
    });
    return locale === "en" ? `${amount} million` : `${amount} میلیون`;
  }
  return value.toLocaleString(loc);
}

export function parsePrice(value: string) {
  const digits = toLatinDigits(value).replace(/\D/g, "");
  if (!digits) return 0;
  const amount = Number(digits);
  return Number.isSafeInteger(amount) ? amount : 0;
}

export function formatPriceInput(value: string, locale: Locale = "fa") {
  const amount = parsePrice(value);
  if (!amount) return "";
  return amount.toLocaleString(moneyLocale(locale));
}

export function normalizePhone(value: string) {
  return toLatinDigits(value).replace(/[^\d+]/g, "");
}

export function emptySaleDraft(): PianoSaleDraft {
  const today = todayJalali();
  return {
    firstName: "",
    lastName: "",
    phone: "",
    address: "",
    soldAt: jalaliToIso(today.jy, today.jm, today.jd),
    price: "",
    kind: "upright",
    brand: "",
    model: "",
    color: "",
    serial: "",
    notes: "",
  };
}

export function validateSaleDraft(draft: PianoSaleDraft, locale: Locale = "fa") {
  const text = (fa: string, en: string) => (locale === "en" ? en : fa);
  if (!draft.firstName.trim() || !draft.lastName.trim()) {
    return text(
      "نام و نام خانوادگی خریدار را وارد کنید.",
      "Enter the buyer’s first and last name.",
    );
  }
  if (!draft.soldAt) {
    return text("تاریخ فروش را انتخاب کنید.", "Choose the sale date.");
  }
  const phone = normalizePhone(draft.phone);
  if (!/^\+?\d{8,15}$/.test(phone)) {
    return text("شماره تلفن را کامل وارد کنید.", "Enter the full phone number.");
  }
  if (draft.address.trim().length < 5) {
    return text("آدرس را کامل‌تر بنویسید.", "Write a fuller address.");
  }
  if (parsePrice(draft.price) <= 0) {
    return text(
      "قیمت فروش را به تومان وارد کنید.",
      "Enter the sale price in Toman.",
    );
  }
  if (!draft.brand.trim() || !draft.model.trim()) {
    return text("برند و مدل ساز را وارد کنید.", "Enter the instrument brand and model.");
  }
  return null;
}

export function saleDraftPayload(draft: PianoSaleDraft) {
  return {
    firstName: draft.firstName.trim(),
    lastName: draft.lastName.trim(),
    phone: normalizePhone(draft.phone),
    address: draft.address.trim(),
    soldAt: draft.soldAt,
    price: parsePrice(draft.price),
    kind: draft.kind,
    brand: draft.brand.trim(),
    model: draft.model.trim(),
    color: draft.color.trim(),
    serial: draft.serial.trim(),
    notes: draft.notes.trim(),
  };
}

export type RevenuePoint = {
  label: string;
  revenue: number;
  count: number;
};

const JALALI_MONTHS_EN = [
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

export function revenueByMonth(
  sales: PianoSale[],
  months = 12,
  locale: Locale = "fa",
): RevenuePoint[] {
  const today = todayJalali();
  const points: RevenuePoint[] = [];
  const monthsNames = locale === "en" ? JALALI_MONTHS_EN : JALALI_MONTHS;
  for (let offset = months - 1; offset >= 0; offset -= 1) {
    const { jy, jm } = shiftJalaliMonth(today.jy, today.jm, -offset);
    const inMonth = sales.filter((sale) => {
      const date = isoToJalali(sale.soldAt);
      return date?.jy === jy && date.jm === jm;
    });
    points.push({
      label: monthsNames[jm - 1] ?? "",
      revenue: inMonth.reduce((sum, sale) => sum + sale.price, 0),
      count: inMonth.length,
    });
  }
  return points;
}

export function revenueByKind(sales: PianoSale[], locale: Locale = "fa") {
  return PIANO_KINDS.map((kind) => {
    const rows = sales.filter((sale) => sale.kind === kind.id);
    return {
      id: kind.id,
      label: pianoKindLabel(kind.id, locale),
      color: KIND_TONE[kind.id],
      count: rows.length,
      revenue: rows.reduce((sum, sale) => sum + sale.price, 0),
    };
  });
}

export function salesThisMonth(sales: PianoSale[]) {
  const today = todayJalali();
  return sales.filter((sale) => {
    const date = isoToJalali(sale.soldAt);
    return date?.jy === today.jy && date.jm === today.jm;
  });
}

export function phoneLabel(phone: string, locale: Locale = "fa") {
  const latin = toLatinDigits(phone);
  return locale === "en" ? latin : toFa(latin);
}
