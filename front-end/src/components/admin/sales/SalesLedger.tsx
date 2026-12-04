import { Plus, Search } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toFa } from "@/lib/format";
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
  const searching = query.trim().length > 0;

  return (
    <section className="overflow-hidden rounded-[28px] bg-white shadow-soft ring-1 ring-slate-200/80">
      <div className="flex flex-col gap-4 border-b border-slate-100 px-5 py-5 sm:flex-row sm:items-end sm:justify-between sm:px-7">
        <div>
          <p className="text-[11px] tracking-[0.16em] text-slate-400">فهرست</p>
          <h3 className="mt-1.5 text-xl font-semibold tracking-tight text-navy">
            پیانوهای فروخته‌شده
          </h3>
          <p className="mt-1 text-xs text-slate-400">
            {toFa(sales.length)} مورد
            {searching ? " با این جستجو" : ""}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-slate-400" />
            <Input
              value={query}
              onChange={(event) => onQuery(event.target.value)}
              placeholder="نام، تلفن، مدل یا سریال"
              className="h-10 rounded-full border-slate-200 bg-[#f7f4ef] pr-9 shadow-none"
            />
          </div>
        </div>
      </div>

      {sales.length === 0 ? (
        <div className="px-6 py-20 text-center">
          <p className="text-base font-semibold text-navy">
            {searching ? "چیزی با این جستجو پیدا نشد" : "دفتر هنوز خالی است"}
          </p>
          <p className="mt-2 text-sm text-slate-400">
            {searching
              ? "نام، شماره یا مدل دیگری را امتحان کنید."
              : "اولین فروش را ثبت کنید تا این‌جا بنشیند."}
          </p>
          {searching ? null : (
            <Button className="mt-5 rounded-full" onClick={onCreate}>
              <Plus className="size-4" />
              ثبت فروش
            </Button>
          )}
        </div>
      ) : (
        <div className="grid xl:grid-cols-[minmax(0,1fr)_340px]">
          <div className="min-w-0">
            <div className="hidden grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)_7.5rem_6.5rem] gap-3 border-b border-slate-100 px-6 py-2.5 text-[11px] tracking-wide text-slate-400 md:grid">
              <span className="ps-[3.25rem]">خریدار</span>
              <span>ساز</span>
              <span>تاریخ</span>
              <span className="text-left">مبلغ</span>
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
                        "grid w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1 px-5 py-4 text-right transition md:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)_7.5rem_6.5rem] md:px-6",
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
                          پیانوی {pianoKindLabel(sale.kind)}
                        </span>
                      </span>
                      <span className="hidden text-xs text-slate-500 md:block">
                        {formatJalali(sale.soldAt)}
                      </span>
                      <span className="text-left text-sm font-semibold tabular-nums text-navy">
                        {compactToman(sale.price)}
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
