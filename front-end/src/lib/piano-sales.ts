import { toFa, toLatinDigits } from "@/lib/format";
import {
  JALALI_MONTHS,
  isoToJalali,
  jalaliToIso,
  shiftJalaliMonth,
  todayJalali,
} from "@/lib/jalali";

export const PIANO_KINDS = [
  { id: "upright", label: "دیواری" },
  { id: "grand", label: "گرند" },
  { id: "digital", label: "دیجیتال" },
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

export function pianoKindLabel(kind: PianoKind) {
  return PIANO_KINDS.find((item) => item.id === kind)?.label ?? kind;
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

export function formatToman(value: number) {
  return `${value.toLocaleString("fa-IR")} تومان`;
}

export function compactToman(value: number) {
  const abs = Math.abs(value);
  if (abs >= 1_000_000_000) {
    return `${(value / 1_000_000_000).toLocaleString("fa-IR", {
      maximumFractionDigits: 1,
    })} میلیارد`;
  }
  if (abs >= 1_000_000) {
    return `${(value / 1_000_000).toLocaleString("fa-IR", {
      maximumFractionDigits: 0,
    })} میلیون`;
  }
  return value.toLocaleString("fa-IR");
}

export function parsePrice(value: string) {
  const digits = toLatinDigits(value).replace(/\D/g, "");
  if (!digits) return 0;
  const amount = Number(digits);
  return Number.isSafeInteger(amount) ? amount : 0;
}

export function formatPriceInput(value: string) {
  const amount = parsePrice(value);
  if (!amount) return "";
  return amount.toLocaleString("fa-IR");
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

export function validateSaleDraft(draft: PianoSaleDraft) {
  if (!draft.firstName.trim() || !draft.lastName.trim()) {
    return "نام و نام خانوادگی خریدار را وارد کنید.";
  }
  if (!draft.soldAt) return "تاریخ فروش را انتخاب کنید.";
  const phone = normalizePhone(draft.phone);
  if (!/^\+?\d{8,15}$/.test(phone)) {
    return "شماره تلفن را کامل وارد کنید.";
  }
  if (draft.address.trim().length < 5) {
    return "آدرس را کامل‌تر بنویسید.";
  }
  if (parsePrice(draft.price) <= 0) {
    return "قیمت فروش را به تومان وارد کنید.";
  }
  if (!draft.brand.trim() || !draft.model.trim()) {
    return "برند و مدل ساز را وارد کنید.";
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

export function revenueByMonth(sales: PianoSale[], months = 12): RevenuePoint[] {
  const today = todayJalali();
  const points: RevenuePoint[] = [];
  for (let offset = months - 1; offset >= 0; offset -= 1) {
    const { jy, jm } = shiftJalaliMonth(today.jy, today.jm, -offset);
    const inMonth = sales.filter((sale) => {
      const date = isoToJalali(sale.soldAt);
      return date?.jy === jy && date.jm === jm;
    });
    points.push({
      label: JALALI_MONTHS[jm - 1] ?? "",
      revenue: inMonth.reduce((sum, sale) => sum + sale.price, 0),
      count: inMonth.length,
    });
  }
  return points;
}

export function revenueByKind(sales: PianoSale[]) {
  return PIANO_KINDS.map((kind) => {
    const rows = sales.filter((sale) => sale.kind === kind.id);
    return {
      id: kind.id,
      label: kind.label,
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

export function phoneLabel(phone: string) {
  return toFa(phone);
}
