"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  LabelList,
  XAxis,
  YAxis,
} from "recharts";

import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart";
import { Skeleton } from "@/components/ui/skeleton";
import { usePathProgressQuery } from "@/lib/api/queries";
import type { PathTrackStat } from "@/lib/api/types";
import { useI18n, type Translate } from "@/i18n/I18nProvider";
import { presentText } from "@/lib/format";
import { classDateLabel } from "@/lib/jalali";
import { PATH_TRACKS, trackLabel, type PathTrackKey } from "@/lib/piano-path";
import type { Locale } from "@/i18n/types";

const BRAND = "#0047ff";
const MUTED = "#dbe4ff";

const TRACK_COLORS: Record<string, string> = {
  technique: "#7db2ff",
  theory: "#2ee6a6",
  solfege: "#ffc14d",
  piece: "#ff7ab6",
};

function scoreBarConfig(tx: Translate): ChartConfig {
  return { score: { label: tx("میانگین امتیاز", "Average score"), color: BRAND } };
}

function sessionBarConfig(locale: Locale): ChartConfig {
  return {
    technique: { label: trackLabel("technique", locale), color: TRACK_COLORS.technique },
    theory: { label: trackLabel("theory", locale), color: TRACK_COLORS.theory },
    solfege: { label: trackLabel("solfege", locale), color: TRACK_COLORS.solfege },
    piece: { label: trackLabel("piece", locale), color: TRACK_COLORS.piece },
  };
}

function fallbackStats(
  tracks?: {
    technique: number;
    theory: number;
    solfege: number;
    piece: number;
  },
): PathTrackStat[] {
  return PATH_TRACKS.map((track) => ({
    key: track.key,
    label: track.label,
    average: tracks?.[track.key] ?? 0,
    count: (tracks?.[track.key] ?? 0) > 0 ? 1 : 0,
    sessions: [],
  }));
}

function useTrackStats() {
  const query = usePathProgressQuery();
  const stats =
    query.data?.trackStats?.length
      ? query.data.trackStats
      : fallbackStats(query.data?.tracks);
  return { query, stats };
}

function ScoreTooltip({
  value,
  label,
  count,
}: {
  value: number;
  label?: string;
  count?: number;
}) {
  const { tx, digits, fill } = useI18n();
  return (
    <div className="flex w-full items-center justify-between gap-4">
      <span className="text-muted-foreground">
        {label}
        {count
          ? ` · ${fill(
              count === 1
                ? tx("{count} جلسه", "{count} session")
                : tx("{count} جلسه", "{count} sessions"),
              { count: digits(count) },
            )}`
          : ""}
      </span>
      <span className="font-mono font-medium tabular-nums">{digits(value)}</span>
    </div>
  );
}

export function PracticeAreaChart() {
  const { tx, digits, locale, fill } = useI18n();
  const bars = sessionBarConfig(locale);
  const { query, stats } = useTrackStats();
  const sessionNumbers = [
    ...new Set(
      stats.flatMap((item) =>
        item.sessions.map((row) =>
          row.sessionNumber != null && row.sessionNumber > 0
            ? row.sessionNumber
            : 0,
        ),
      ),
    ),
  ]
    .filter((value) => value >= 0)
    .sort((a, b) => a - b);

  const data = sessionNumbers.map((number) => {
    const point: Record<string, number | string> = {
      label:
        number > 0
          ? (() => {
              const row = stats
                .flatMap((item) => item.sessions)
                .find((item) => item.sessionNumber === number);
              const raw = row?.sessionDate || classDateLabel(row?.heldOn);
              return raw === "تاریخ ثبت نشده"
                ? tx("تاریخ ثبت نشده", "Date not recorded")
                : presentText(raw, locale);
            })()
          : tx("سایر", "Other"),
    };
    for (const track of stats) {
      const hit = track.sessions.find((row) =>
        number > 0
          ? row.sessionNumber === number
          : row.sessionNumber == null || row.sessionNumber <= 0,
      );
      if (hit) point[track.key] = hit.score;
    }
    return point;
  });

  if (query.isPending) {
    return <Skeleton className="h-[280px] rounded-2xl sm:h-[360px]" />;
  }

  return (
    <div className="flex min-h-0 flex-col overflow-hidden rounded-2xl border border-white/10 bg-navy text-white shadow-lift">
      <div className="px-4 pt-4 sm:px-5 sm:pt-5">
        <h3 className="text-sm font-semibold tracking-tight">
          {tx("میانگین چهار محور", "Average across four areas")}
        </h3>
        <p className="mt-1 text-xs text-white/50">
          {tx(
            "نمرهٔ هر محور در هر جلسه؛ محور بدون نمره در آن جلسه خالی می‌ماند",
            "Each area’s score in every session. An area with no score stays blank for that session.",
          )}
        </p>
      </div>
      <div className="grid grid-cols-2 gap-2 px-4 pt-3 sm:grid-cols-4 sm:px-5 sm:pt-4">
        {stats.map((track) => (
          <div
            key={track.key}
            className="rounded-xl bg-white/6 px-2 py-2 text-center ring-1 ring-white/8"
          >
            <p className="flex items-center justify-center gap-1 truncate text-[10px] text-white/55">
              <span
                className="size-1.5 shrink-0 rounded-full"
                style={{ background: TRACK_COLORS[track.key] }}
              />
              <span className="truncate">
                {trackLabel(track.key as PathTrackKey, locale)}
              </span>
            </p>
            <p className="mt-1 font-sans text-base font-semibold tabular-nums">
              {digits(track.average)}
            </p>
            <p className="mt-0.5 text-[10px] text-white/40">
              {track.count > 0
                ? fill(
                    track.count === 1
                      ? tx("{count} جلسه", "{count} session")
                      : tx("{count} جلسه", "{count} sessions"),
                    { count: digits(track.count) },
                  )
                : tx("بدون نمره", "No score")}
            </p>
          </div>
        ))}
      </div>
      <div className="h-[180px] w-full min-w-0 px-1 pb-2 pt-2 sm:h-[220px] sm:px-2 sm:pb-3">
        {data.length === 0 ? (
          <div className="flex h-full items-center justify-center px-6 text-center text-xs text-white/45">
            {tx(
              "هنوز امتیازی از استاد ثبت نشده. با اولین نمره، نمودار جلسات پر می‌شود.",
              "No score from your teacher yet. The session chart fills in with the first score.",
            )}
          </div>
        ) : (
          <ChartContainer
            config={bars}
            className="aspect-auto h-full w-full [&_.recharts-cartesian-axis-tick_text]:fill-white/45 [&_.recharts-cartesian-grid_line]:stroke-white/10"
          >
            <BarChart
              data={data}
              margin={{ left: 8, right: 12, top: 16, bottom: 0 }}
              barCategoryGap="28%"
              barGap={3}
            >
              <CartesianGrid vertical={false} stroke="rgba(255,255,255,0.08)" />
              <XAxis
                dataKey="label"
                tickLine={false}
                axisLine={false}
                tickMargin={10}
              />
              <YAxis
                domain={[0, 100]}
                tickLine={false}
                axisLine={false}
                width={28}
                tickFormatter={(value) => digits(Number(value))}
              />
              <ChartTooltip
                cursor={{ fill: "rgba(255,255,255,0.06)" }}
                content={
                  <ChartTooltipContent
                    formatter={(value, name) => (
                      <ScoreTooltip
                        value={Number(value)}
                        label={String(
                          bars[name as keyof typeof bars]?.label ?? name,
                        )}
                      />
                    )}
                  />
                }
              />
              {PATH_TRACKS.map((track) => (
                <Bar
                  key={track.key}
                  dataKey={track.key}
                  fill={TRACK_COLORS[track.key]}
                  radius={[6, 6, 0, 0]}
                  maxBarSize={22}
                />
              ))}
            </BarChart>
          </ChartContainer>
        )}
      </div>
    </div>
  );
}

export function AssignmentBarChart() {
  const { tx, digits, locale } = useI18n();
  const bars = scoreBarConfig(tx);
  const { query, stats } = useTrackStats();
  const data = stats.map((track) => ({
    key: track.key,
    label: trackLabel(track.key as PathTrackKey, locale),
    score: track.average,
    count: track.count,
  }));

  if (query.isPending) {
    return <Skeleton className="h-[280px] rounded-2xl sm:h-[360px]" />;
  }

  return (
    <div className="flex min-h-0 flex-col overflow-hidden rounded-2xl border border-border bg-card">
      <div className="px-4 pt-4 sm:px-5 sm:pt-5">
        <h3 className="text-sm font-semibold tracking-tight text-navy">
          {tx("امتیاز اجرا بر محور", "Performance score by area")}
        </h3>
        <p className="mt-1 text-xs text-muted-foreground">
          {tx(
            "میانگین نمرهٔ هر محور در تمام جلسات؛ محور بدون نمره صفر می‌ماند",
            "The average score for each area across all sessions. An area with no score stays at zero.",
          )}
        </p>
      </div>
      <div className="h-[200px] w-full min-w-0 px-1 pb-2 sm:h-[280px] sm:px-2 sm:pb-3">
        <ChartContainer config={bars} className="aspect-auto h-full w-full">
          <BarChart data={data} margin={{ left: 4, right: 4, top: 24, bottom: 0 }}>
            <CartesianGrid vertical={false} />
            <XAxis
              dataKey="label"
              tickLine={false}
              axisLine={false}
              tickMargin={8}
              interval={0}
              tick={{ fontSize: 10 }}
            />
            <YAxis
              domain={[0, 100]}
              tickLine={false}
              axisLine={false}
              width={28}
              tickFormatter={(value) => digits(Number(value))}
            />
            <ChartTooltip
              cursor={false}
              content={
                <ChartTooltipContent
                  hideLabel
                  formatter={(value, _name, item) => {
                    const row = item?.payload as
                      | { label?: string; count?: number }
                      | undefined;
                    return (
                      <ScoreTooltip
                        value={Number(value)}
                        label={row?.label}
                        count={row?.count}
                      />
                    );
                  }}
                />
              }
            />
            <Bar dataKey="score" radius={[8, 8, 0, 0]} maxBarSize={48}>
              {data.map((item) => (
                <Cell
                  key={item.key}
                  fill={item.count > 0 ? BRAND : MUTED}
                />
              ))}
              <LabelList
                dataKey="score"
                position="top"
                formatter={(value: number | string) => digits(Number(value))}
                className="fill-navy text-[11px]"
              />
            </Bar>
          </BarChart>
        </ChartContainer>
      </div>
    </div>
  );
}
