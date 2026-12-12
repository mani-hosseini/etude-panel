"use client";

import { useId } from "react";
import { Area, AreaChart, CartesianGrid, XAxis, YAxis } from "recharts";

import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart";
import { useI18n } from "@/i18n/I18nProvider";
import { compactToman, formatToman, type RevenuePoint } from "@/lib/piano-sales";
import { cn } from "@/lib/utils";

type SalesRevenueChartProps = {
  points: RevenuePoint[];
  delta: number | null;
  empty: boolean;
};

export function SalesRevenueChart({
  points,
  delta,
  empty,
}: SalesRevenueChartProps) {
  const { tx, digits, locale, fill } = useI18n();
  const gradientId = useId().replace(/:/g, "");
  const chartConfig = {
    revenue: { label: tx("درآمد", "Revenue"), color: "#0047ff" },
  } satisfies ChartConfig;

  return (
    <section className="flex flex-col overflow-hidden rounded-[28px] bg-white shadow-soft ring-1 ring-slate-200/80">
      <div className="flex items-end justify-between gap-4 px-6 pt-6 sm:px-7">
        <div>
          <p className="text-[11px] tracking-[0.16em] text-slate-400">
            {tx("دوازده ماه اخیر", "Last twelve months")}
          </p>
          <h3 className="mt-1.5 text-xl font-semibold tracking-tight text-navy">
            {tx("روند درآمد", "Revenue trend")}
          </h3>
        </div>
        {delta != null ? (
          <p
            className={cn(
              "text-sm font-semibold tabular-nums",
              delta >= 0 ? "text-emerald-700" : "text-rose-600",
            )}
          >
            {delta >= 0 ? "+" : ""}
            {digits(delta)}
            {tx("٪", "%")}
            <span className="ms-1.5 text-xs font-normal text-slate-400">
              {tx("نسبت به ماه قبل", "vs last month")}
            </span>
          </p>
        ) : null}
      </div>

      <div className="h-[320px] px-2 pt-2 pb-4">
        {empty ? (
          <div className="flex h-full items-center justify-center px-8 text-center text-sm leading-7 text-slate-400">
            {tx(
              "با ثبت اولین فروش، خط درآمد این‌جا کشیده می‌شود.",
              "The revenue line appears here after the first sale.",
            )}
          </div>
        ) : (
          <ChartContainer
            config={chartConfig}
            className="aspect-auto h-full w-full"
          >
            <AreaChart
              data={points}
              margin={{ top: 28, right: 16, left: 4, bottom: 0 }}
            >
              <defs>
                <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
                  <stop
                    offset="0%"
                    stopColor="var(--color-revenue)"
                    stopOpacity={0.28}
                  />
                  <stop
                    offset="80%"
                    stopColor="var(--color-revenue)"
                    stopOpacity={0}
                  />
                </linearGradient>
              </defs>
              <CartesianGrid vertical={false} stroke="#eef1f6" />
              <XAxis
                dataKey="label"
                tickLine={false}
                axisLine={false}
                tickMargin={12}
                tick={{ fontSize: 11, fill: "#94a3b8" }}
              />
              <YAxis
                width={78}
                tickLine={false}
                axisLine={false}
                tick={{ fontSize: 11, fill: "#94a3b8" }}
                tickFormatter={(value) => compactToman(Number(value), locale)}
              />
              <ChartTooltip
                cursor={{ stroke: "#0047ff", strokeOpacity: 0.18 }}
                content={
                  <ChartTooltipContent
                    formatter={(value, _name, item) => {
                      const amount = Array.isArray(value)
                        ? Number(value[0])
                        : Number(value);
                      const count = Number(
                        (item as { payload?: { count?: number } })?.payload
                          ?.count ?? 0,
                      );
                      return (
                        <div className="flex w-full items-center justify-between gap-6">
                          <span className="text-muted-foreground">
                            {count
                              ? fill(tx("{count} فروش", "{count} sales"), {
                                  count: digits(count),
                                })
                              : tx("درآمد", "Revenue")}
                          </span>
                          <span className="font-medium tabular-nums" dir="ltr">
                            {formatToman(amount, locale)}
                          </span>
                        </div>
                      );
                    }}
                  />
                }
              />
              <Area
                type="monotone"
                dataKey="revenue"
                stroke="var(--color-revenue)"
                strokeWidth={2.25}
                fill={`url(#${gradientId})`}
                dot={false}
                activeDot={{
                  r: 4.5,
                  fill: "#0047ff",
                  stroke: "#fff",
                  strokeWidth: 2,
                }}
              />
            </AreaChart>
          </ChartContainer>
        )}
      </div>
    </section>
  );
}
