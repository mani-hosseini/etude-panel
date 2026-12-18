"use client";

import Link from "next/link";
import dynamic from "next/dynamic";
import { ArrowLeft, CalendarClock, Presentation } from "lucide-react";

import { LevelJourney } from "@/components/panel/LevelJourney";
import { SupportReplyBanner } from "@/components/panel/support/SupportBell";
import { StatCard } from "@/components/panel/StatCard";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { StarRating } from "@/components/ui/star-rating";
import { useI18n, type Translate } from "@/i18n/I18nProvider";
import type { Locale } from "@/i18n/types";
import type { DashboardPayload } from "@/lib/api/types";
import { audienceError } from "@/lib/api/errors";
import {
  useAssignmentsQuery,
  useDashboardQuery,
} from "@/lib/api/queries";
import { UserAvatar } from "@/components/ui/user-avatar";
import {
  cleanCourseTitle,
  displayStoredText,
  formatDays,
  parseTimeRange,
  presentText,
  toFa,
} from "@/lib/format";
import {
  assignmentsRegisteredPhrase,
  classDateLabel,
  visibleAssignmentDate,
} from "@/lib/jalali";
import { parseStudentLevel } from "@/lib/student-level";
import { useStudentSession } from "@/hooks/useStudentSession";
import { localizedPersonName } from "@/lib/teacher-studio";
import { routes } from "@/lib/routes";
import { isSessionOpen } from "@/lib/session-access";

function classClock(timeShort: string, locale: Locale) {
  const range = parseTimeRange(timeShort);
  if (!range) return presentText(timeShort, locale);
  const clock = (hhmm: string) => {
    const [hour, minute] = hhmm.split(":");
    const text = `${Number(hour)}:${minute ?? "00"}`;
    return locale === "en" ? text : toFa(text);
  };
  return `${clock(range.start)} ${locale === "en" ? "–" : "تا"} ${clock(range.end)}`;
}

function homeStats(
  data: DashboardPayload,
  copy: {
    tx: Translate;
    digits: (value: string | number) => string;
    fill: (template: string, vars: Record<string, string | number>) => string;
    locale: Locale;
  },
) {
  const { tx, digits, fill, locale } = copy;
  const active = data.courses.filter((course) => course.status === "active");
  const average =
    active.length > 0
      ? Math.round(active.reduce((sum, course) => sum + course.progress, 0) / active.length)
      : 0;
  const primary = data.primaryCourse;
  const enrolled =
    data.courses.length === 1
      ? fill(tx("{count} دوره ثبت‌شده", "{count} enrolled course"), {
          count: digits(data.courses.length),
        })
      : fill(tx("{count} دوره ثبت‌شده", "{count} enrolled courses"), {
          count: digits(data.courses.length),
        });
  const activeHint =
    active.length === 1
      ? fill(tx("{count} دوره فعال", "{count} active course"), {
          count: digits(active.length),
        })
      : fill(tx("{count} دوره فعال", "{count} active courses"), {
          count: digits(active.length),
        });

  return [
    {
      id: "courses",
      label: tx("دوره‌های فعال", "Active courses"),
      value: digits(active.length),
      hint: enrolled,
    },
    {
      id: "schedule",
      label: tx("زمان کلاس", "Class time"),
      value: primary
        ? formatDays(primary.classDays ?? primary.days, primary.day, locale)
        : "—",
      hint: primary
        ? `${classClock(primary.timeShort, locale)} · ${primary.teacherShort}`
        : tx("دوره‌ای انتخاب نشده", "No course selected"),
    },
    {
      id: "session",
      label: tx("جلسات برگزارشده", "Sessions held"),
      value: digits(primary?.sessionsDone ?? 0),
      hint: primary
        ? fill(tx("از {count} جلسه", "of {count} sessions"), {
            count: digits(primary.sessionsTotal),
          })
        : "—",
    },
    {
      id: "progress",
      label: tx("میانگین پیشرفت", "Average progress"),
      value: `${digits(average)}${locale === "en" ? "%" : "٪"}`,
      hint: activeHint,
    },
  ];
}

const PracticeAreaChart = dynamic(
  () =>
    import("@/components/panel/ProgressCharts").then(
      (mod) => mod.PracticeAreaChart,
    ),
  { loading: () => <Skeleton className="h-[280px] rounded-2xl sm:h-[360px]" /> },
);

const AssignmentBarChart = dynamic(
  () =>
    import("@/components/panel/ProgressCharts").then(
      (mod) => mod.AssignmentBarChart,
    ),
  { loading: () => <Skeleton className="h-[280px] rounded-2xl sm:h-[360px]" /> },
);

export function DashboardHome() {
  const { tx, digits, locale, m, fill } = useI18n();
  const session = useStudentSession();
  const query = useDashboardQuery();
  const assignmentsQuery = useAssignmentsQuery();

  if (query.isPending) {
    return (
      <div className="space-y-4 sm:space-y-6">
        <Skeleton className="h-24 rounded-2xl" />
        <Skeleton className="h-56 rounded-2xl sm:h-72" />
      </div>
    );
  }

  if (query.isError) {
    return (
      <div className="surface-panel p-8 text-center text-sm text-destructive">
        {audienceError(
          query.error,
          tx(
            "الان امکان انجام این کار نیست. کمی بعد دوباره تلاش کنید.",
            "This can’t be done right now. Try again in a moment.",
          ),
          locale,
        )}
      </div>
    );
  }

  const data = query.data;
  const nextLesson = data.nextLesson;
  const currentSession = data.currentSession;
  const level = parseStudentLevel(data.student.level);

  return (
    <div className="space-y-4 sm:space-y-6">
      <SupportReplyBanner />
      <section className="flex flex-col gap-3 rounded-2xl border border-border bg-card px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:gap-4 sm:px-6 sm:py-5">
        <div className="flex min-w-0 items-center gap-3 sm:gap-3.5">
          <UserAvatar
            avatarUrl={data.student.avatarUrl}
            alt={localizedPersonName(session, locale)}
            className="size-11 shrink-0 sm:size-14"
          />
          <div className="min-w-0">
            <h2 className="truncate text-base font-semibold tracking-tight text-navy sm:text-xl">
              {fill(tx("{name} عزیز، خوش آمدید", "Welcome, {name}"), {
                name: localizedPersonName(session, locale),
              })}
            </h2>
            <p className="mt-0.5 truncate text-xs text-muted-foreground sm:mt-1 sm:text-sm">
              {fill(m.level, { level: digits(level) })}
              {data.primaryCourse
                ? ` · ${displayStoredText(cleanCourseTitle(data.primaryCourse.title), locale)}`
                : ` · ${tx("هنرجوی آکادمی اتود", "Etude Academy student")}`}
            </p>
            <div className="mt-1.5 sm:mt-2">
              <StarRating value={data.student.stars ?? 0} readOnly />
            </div>
          </div>
        </div>
        {nextLesson ? (
          <div className="w-full shrink-0 rounded-xl border border-border bg-muted/40 px-3.5 py-2.5 text-sm sm:w-auto sm:max-w-[16rem] sm:px-4 sm:py-3">
            <p className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
              <CalendarClock className="size-3.5 shrink-0" strokeWidth={1.75} />
              {m.dashboard.nextLesson}
            </p>
            <p className="mt-1 truncate font-medium text-navy">
              {displayStoredText(nextLesson.title, locale)}
            </p>
            {nextLesson.dateLabel &&
            nextLesson.dateLabel !== "—" &&
            nextLesson.dateLabel !== "قفل" ? (
              <p className="text-xs text-muted-foreground">
                {presentText(nextLesson.dateLabel, locale)}
              </p>
            ) : null}
          </div>
        ) : null}
      </section>

      <section className="rise-list grid grid-cols-2 gap-2.5 sm:gap-3 xl:grid-cols-4">
        {homeStats(data, { tx, digits, fill, locale }).map((stat, index) => (
          <StatCard
            key={stat.id}
            label={stat.label}
            value={stat.value}
            hint={stat.hint}
            index={index}
          />
        ))}
      </section>

      <section className="grid gap-3 sm:gap-4 xl:grid-cols-2 xl:items-stretch">
        <PracticeAreaChart />
        <AssignmentBarChart />
      </section>

      <Card className="shadow-none">
        <CardContent className="p-4 sm:p-5">
          <div className="mb-3 flex items-center justify-between gap-3 sm:mb-4">
            <div className="min-w-0">
              <h3 className="text-sm font-semibold">{m.dashboard.pathTitle}</h3>
              <p className="mt-0.5 text-xs text-muted-foreground">
                {m.dashboard.pathHint}
              </p>
            </div>
            <Button asChild size="sm" variant="outline" className="shrink-0">
              <Link href={routes.path}>
                {tx("مسیر کامل", "Full path")}
                <ArrowLeft className="size-3.5 ltr:rotate-180" />
              </Link>
            </Button>
          </div>
          <LevelJourney level={level} />
        </CardContent>
      </Card>

      <section className="rounded-2xl border border-border bg-card p-4 sm:p-5">
        <div className="mb-3 flex items-center justify-between gap-3 sm:mb-4">
          <h3 className="text-sm font-semibold">{m.dashboard.myCourses}</h3>
          <Link
            href={routes.courses}
            className="text-xs font-medium text-muted-foreground hover:text-navy"
          >
            {m.dashboard.seeAll}
          </Link>
        </div>

        <div className="space-y-2.5 sm:space-y-3">
          {data.courses.slice(0, 3).map((course) => (
            <div
              key={course.id}
              className="rounded-xl border border-border/80 p-3.5 sm:p-4"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h4 className="truncate text-sm font-medium">
                      {displayStoredText(cleanCourseTitle(course.title), locale)}
                    </h4>
                    <Badge variant="secondary">
                      {course.status === "active"
                        ? tx("فعال", "Active")
                        : course.status === "upcoming"
                          ? tx("به‌زودی", "Coming soon")
                          : tx("تمام‌شده", "Completed")}
                    </Badge>
                  </div>
                  <p className="mt-1 truncate text-xs text-muted-foreground">
                    {course.teacher}
                  </p>
                </div>
                <span className="shrink-0 font-sans text-sm tabular-nums text-navy">
                  {locale === "en"
                    ? `${digits(course.progress)}%`
                    : `${digits(course.progress)}٪`}
                </span>
              </div>
              <Progress value={course.progress} className="mt-3" />
            </div>
          ))}
        </div>

        {currentSession && data.primaryCourse ? (
          <Link
            href={
              isSessionOpen(currentSession)
                ? routes.courseSession(
                    data.primaryCourse.id,
                    currentSession.id,
                  )
                : routes.courseSessions(data.primaryCourse.id)
            }
            className="mt-3 flex items-center justify-between gap-3 rounded-xl border border-border px-3.5 py-3 transition hover:bg-muted/40 sm:mt-4 sm:px-4"
          >
            <div className="flex min-w-0 items-center gap-3">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-navy text-white">
                <Presentation className="size-4" strokeWidth={1.75} />
              </span>
              <div className="min-w-0">
                <p className="truncate text-sm font-medium text-navy">
                  {(() => {
                    const recorded =
                      assignmentsRegisteredPhrase(currentSession.registeredOn) ||
                      assignmentsRegisteredPhrase(
                        visibleAssignmentDate(
                          (assignmentsQuery.data ?? []).filter(
                            (item) =>
                              (item.sessionId
                                ? item.sessionId === currentSession.uuid ||
                                  item.sessionId === currentSession.id
                                : item.sessionNumber === currentSession.number),
                          ),
                        ),
                      );
                    const recordedDate = recorded?.match(
                      /^تکالیف در (.+) ثبت شده$/,
                    )?.[1];
                    const rawDate =
                      currentSession.sessionDate ||
                      classDateLabel(currentSession.heldOn);
                    const when = recordedDate
                      ? fill(
                          tx(
                            "تکالیف در {date} ثبت شده",
                            "Assignments recorded on {date}",
                          ),
                          { date: presentText(recordedDate, locale) },
                        )
                      : rawDate === "تاریخ ثبت نشده"
                        ? tx("تاریخ ثبت نشده", "Date not recorded")
                        : presentText(rawDate, locale);
                    return `${when}${currentSession.title ? ` · ${displayStoredText(currentSession.title, locale)}` : ""}`;
                  })()}
                </p>
                <p className="text-xs text-muted-foreground">
                  {fill(
                    data.slideCount === 1
                      ? tx("{count} اسلاید", "{count} slide")
                      : tx("{count} اسلاید", "{count} slides"),
                    { count: digits(data.slideCount) },
                  )}
                </p>
              </div>
            </div>
            <ArrowLeft className="size-4 shrink-0 text-muted-foreground ltr:rotate-180" />
          </Link>
        ) : null}
      </section>
    </div>
  );
}
