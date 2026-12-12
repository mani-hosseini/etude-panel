"use client";

import { Plus, Search } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useI18n } from "@/i18n/I18nProvider";
import { formatJalali } from "@/lib/jalali";
import {
  buyerInitials,
  buyerName,
  compactToman,
  instrumentTitle,
  pianoKindColor,
  pianoKindLabel,
  type PianoSale,
} from "@/lib/piano-sales";
import { cn } from "@/lib/utils";

import { SaleDetailPanel } from "./SaleDetailPanel";

type SalesLedgerProps = {
  sales: PianoSale[];
  selected: PianoSale | null;
  query: string;
  onQuery: (value: string) => void;
  onSelect: (id: string) => void;
  onDelete: (id: string) => void;
  onCreate: () => void;
};

export function SalesLedger({
  sales,
  selected,
  query,
  onQuery,
  onSelect,
  onDelete,
  onCreate,
}: SalesLedgerProps) {
  const { tx, digits, locale, fill } = useI18n();
  const searching = query.trim().length > 0;

  return (
    <section className="overflow-hidden rounded-[28px] bg-white shadow-soft ring-1 ring-slate-200/80">
      <div className="flex flex-col gap-4 border-b border-slate-100 px-5 py-5 sm:flex-row sm:items-end sm:justify-between sm:px-7">
        <div>
          <p className="text-[11px] tracking-[0.16em] text-slate-400">
            {tx("فهرست", "List")}
          </p>
          <h3 className="mt-1.5 text-xl font-semibold tracking-tight text-navy">
            {tx("پیانوهای فروخته‌شده", "Pianos sold")}
          </h3>
          <p className="mt-1 text-xs text-slate-400">
            {fill(
              searching
                ? tx("{count} مورد با این جستجو", "{count} matches")
                : tx("{count} مورد", "{count} records"),
              { count: digits(sales.length) },
            )}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
            <Input
              value={query}
              onChange={(event) => onQuery(event.target.value)}
              placeholder={tx("نام، تلفن، مدل یا سریال", "Name, phone, model, or serial")}
              className="h-10 rounded-full border-slate-200 bg-[#f7f4ef] ps-9 shadow-none"
            />
          </div>
        </div>
      </div>

      {sales.length === 0 ? (
        <div className="px-6 py-20 text-center">
          <p className="text-base font-semibold text-navy">
            {searching
              ? tx("چیزی با این جستجو پیدا نشد", "Nothing matches this search")
              : tx("دفتر هنوز خالی است", "The ledger is still empty")}
          </p>
          <p className="mt-2 text-sm text-slate-400">
            {searching
              ? tx(
                  "نام، شماره یا مدل دیگری را امتحان کنید.",
                  "Try another name, number, or model.",
                )
              : tx(
                  "اولین فروش را ثبت کنید تا این‌جا بنشیند.",
                  "Record the first sale and it will show up here.",
                )}
          </p>
          {searching ? null : (
            <Button className="mt-5 rounded-full" onClick={onCreate}>
              <Plus className="size-4" />
              {tx("ثبت فروش", "Record a sale")}
            </Button>
          )}
        </div>
      ) : (
        <div className="grid xl:grid-cols-[minmax(0,1fr)_340px]">
          <div className="min-w-0">
            <div className="hidden grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)_7.5rem_6.5rem] gap-3 border-b border-slate-100 px-6 py-2.5 text-[11px] tracking-wide text-slate-400 md:grid">
              <span className="ps-[3.25rem]">{tx("خریدار", "Buyer")}</span>
              <span>{tx("ساز", "Instrument")}</span>
              <span>{tx("تاریخ", "Date")}</span>
              <span className="text-left">{tx("مبلغ", "Amount")}</span>
            </div>
            <ul>
              {sales.map((sale) => {
                const active = sale.id === selected?.id;
                return (
                  <li key={sale.id} className="border-b border-slate-100 last:border-b-0">
                    <button
                      type="button"
                      onClick={() => onSelect(sale.id)}
                      className={cn(
                        "grid w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1 px-5 py-4 text-start transition md:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)_7.5rem_6.5rem] md:px-6",
                        active
                          ? "bg-[#f7f4ef] shadow-[inset_-3px_0_0_#0b1a3d]"
                          : "hover:bg-slate-50",
                      )}
                    >
                      <span className="flex min-w-0 items-center gap-3">
                        <span
                          className="flex size-10 shrink-0 items-center justify-center rounded-full font-display text-[11px] font-semibold text-white"
                          style={{ background: pianoKindColor(sale.kind) }}
                        >
                          {buyerInitials(sale)}
                        </span>
                        <span className="min-w-0">
                          <span className="block truncate text-sm font-semibold text-navy">
                            {buyerName(sale)}
                          </span>
                          <span className="mt-0.5 block truncate text-xs text-slate-400 md:hidden">
                            {instrumentTitle(sale)} · {formatJalali(sale.soldAt)}
                          </span>
                        </span>
                      </span>
                      <span className="hidden min-w-0 md:block">
                        <span className="block truncate text-sm text-slate-700">
                          {instrumentTitle(sale)}
                        </span>
                        <span className="mt-0.5 block text-[11px] text-slate-400">
                          {fill(tx("پیانوی {kind}", "{kind} piano"), {
                            kind: pianoKindLabel(sale.kind, locale),
                          })}
                        </span>
                      </span>
                      <span className="hidden text-xs text-slate-500 md:block">
                        {formatJalali(sale.soldAt)}
                      </span>
                      <span dir="ltr" className="text-left text-sm font-semibold tabular-nums text-navy">
                        {compactToman(sale.price, locale)}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
          <SaleDetailPanel sale={selected} onDelete={onDelete} />
        </div>
      )}
    </section>
  );
}
