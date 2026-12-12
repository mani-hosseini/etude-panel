"use client";

import { Plus } from "lucide-react";

import { Button } from "@/components/ui/button";
import { useI18n } from "@/i18n/I18nProvider";
import { compactToman, formatToman } from "@/lib/piano-sales";
import { cn } from "@/lib/utils";

import type { SalesSummary } from "./use-piano-sales";

type SalesOverviewProps = {
  summary: SalesSummary;
  onCreate: () => void;
};

export function SalesOverview({ summary, onCreate }: SalesOverviewProps) {
  const { tx, digits, locale, fill } = useI18n();
  return (
    <section className="overflow-hidden rounded-[28px] bg-white shadow-soft ring-1 ring-slate-200/80">
      <div className="piano-stripe h-2" />
      <div className="grid lg:grid-cols-[minmax(0,1.25fr)_minmax(260px,0.75fr)]">
        <div className="navy-gradient relative overflow-hidden px-6 py-8 text-white sm:px-9 sm:py-10">
          <div
            aria-hidden
            className="pointer-events-none absolute -top-16 -left-10 size-56 rounded-full bg-brand/30 blur-3xl"
          />
          <div className="relative flex items-start justify-between gap-4">
            <p className="font-display text-[11px] tracking-[0.32em] text-white/45">
              ETUDE · SALES
            </p>
            <Button
              onClick={onCreate}
              className="h-10 rounded-full bg-white px-4 text-navy shadow-none hover:bg-white/90"
            >
              <Plus className="size-4" />
              {tx("ثبت فروش", "Record a sale")}
            </Button>
          </div>
          <h2 className="relative mt-10 text-[2rem] leading-none font-semibold tracking-tight sm:text-5xl">
            {tx("دفتر فروش پیانو", "Piano sales ledger")}
          </h2>
          <p className="relative mt-4 max-w-md text-sm leading-7 text-white/55">
            {tx(
              "هر فروش با نام خریدار، تاریخ، تلفن، آدرس، مبلغ و مشخصات ساز ثبت می‌شود.",
              "Each sale records the buyer, date, phone, address, amount, and the instrument.",
            )}
          </p>
          <div className="relative mt-10 border-t border-white/10 pt-6">
            <p className="text-[11px] tracking-[0.18em] text-white/40">
              {tx("درآمد ثبت‌شده", "Recorded revenue")}
            </p>
            <p className="mt-2 font-display text-4xl font-medium tracking-tight tabular-nums sm:text-5xl" dir="ltr">
              {compactToman(summary.total, locale)}
            </p>
            <p className="mt-2 text-sm tabular-nums text-white/45" dir="ltr">
              {summary.count
                ? formatToman(summary.total, locale)
                : tx("اولین فروش هنوز ثبت نشده", "No sale recorded yet")}
            </p>
          </div>
        </div>

        <div className="grid bg-[#f7f4ef] sm:grid-cols-3 lg:grid-cols-1">
          <Metric
            label={tx("تعداد", "Count")}
            value={digits(summary.count)}
            hint={tx("فروش قطعی", "Confirmed sales")}
          />
          <Metric
            label={tx("میانگین", "Average")}
            value={summary.count ? compactToman(summary.average, locale) : "—"}
            hint={tx("مبلغ هر پیانو", "Amount per piano")}
          />
          <Metric
            label={tx("این ماه", "This month")}
            value={compactToman(summary.monthTotal, locale)}
            hint={
              summary.monthCount
                ? fill(tx("{count} فروش", "{count} sales"), {
                    count: digits(summary.monthCount),
                  })
                : tx("فروشی در این ماه نیست", "No sales this month")
            }
            delta={summary.delta}
          />
        </div>
      </div>
    </section>
  );
}

function Metric({
  label,
  value,
  hint,
  delta,
}: {
  label: string;
  value: string;
  hint: string;
  delta?: number | null;
}) {
  const { digits, tx } = useI18n();
  return (
    <div className="flex flex-col justify-center border-white/70 px-6 py-6 not-first:border-t sm:not-first:border-t-0 sm:not-first:border-s lg:not-first:border-s-0 lg:not-first:border-t lg:px-8">
      <div className="flex items-center justify-between gap-3">
        <p className="text-[11px] tracking-[0.16em] text-slate-400">{label}</p>
        {delta != null ? (
          <span
            className={cn(
              "rounded-full px-2 py-0.5 text-[11px] font-semibold tabular-nums",
              delta >= 0
                ? "bg-emerald-50 text-emerald-700"
                : "bg-rose-50 text-rose-600",
            )}
          >
            {delta >= 0 ? "+" : ""}
            {digits(delta)}
            {tx("٪", "%")}
          </span>
        ) : null}
      </div>
      <p className="mt-3 font-display text-[1.7rem] leading-none font-medium tracking-tight text-navy tabular-nums">
        {value}
      </p>
      <p className="mt-2 text-xs text-slate-400">{hint}</p>
    </div>
  );
}
