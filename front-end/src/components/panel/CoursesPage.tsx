"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Filter,
  Music2,
  Piano,
  Sparkles,
  UserRound,
} from "lucide-react";

import { PageHeader } from "@/components/panel/PageHeader";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { useI18n, type Translate } from "@/i18n/I18nProvider";
import { audienceError } from "@/lib/api/errors";
import type { CourseStatus } from "@/lib/api/types";
import { useCoursesQuery } from "@/lib/api/queries";
import { cleanCourseTitle, displayStoredText } from "@/lib/format";
import { routes } from "@/lib/routes";
import { cn } from "@/lib/utils";

type CourseFilter = "all" | "active" | "upcoming";

function courseStatusMeta(
  status: CourseStatus,
  tx: Translate,
): { label: string; variant: "success" | "warning" | "secondary" } {
  if (status === "active") {
    return { label: tx("فعال", "Active"), variant: "success" };
  }
  if (status === "upcoming") {
    return { label: tx("به‌زودی", "Coming soon"), variant: "warning" };
  }
  return { label: tx("تمام‌شده", "Completed"), variant: "secondary" };
}

export function CoursesPage() {
  const { tx, digits, locale, m, fill } = useI18n();
  const filters = [
    { id: "all" as const, label: tx("همه", "All") },
    { id: "active" as const, label: tx("فعال", "Active") },
    { id: "upcoming" as const, label: tx("به‌زودی", "Coming soon") },
  ];
  const [filter, setFilter] = useState<CourseFilter>("all");
  const query = useCoursesQuery();

  const courses = useMemo(
    () => query.data?.courses ?? [],
    [query.data?.courses],
  );

  const filtered = useMemo(() => {
    if (filter === "all") return courses;
    return courses.filter((c) => c.status === filter);
  }, [filter, courses]);

  const activeCount = courses.filter((c) => c.status === "active").length;
  const avgProgress = Math.round(
    courses
      .filter((c) => c.status === "active")
      .reduce((sum, c) => sum + c.progress, 0) / Math.max(activeCount, 1),
  );

  if (query.isPending) {
    return <Skeleton className="h-64 rounded-3xl" />;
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

  return (
    <div className="space-y-6 pb-4 sm:space-y-8">
      <PageHeader
        eyebrow={tx(
          "پنل هنرجویی آکادمی تخصصی پیانو اتود",
          "Etude Academy student panel",
        )}
        title={m.dashboard.myCourses}
        description={tx(
          "همه دوره‌های ثبت‌شده شما — پیشرفت، مدرس و زمان هر کلاس.",
          "Every course you are enrolled in — progress, teacher, and class time.",
        )}
      />

      <div className="rise-list grid gap-3 sm:grid-cols-3">
        {[
          {
            label: tx("دوره‌های ثبت‌شده", "Enrolled courses"),
            value: digits(courses.length),
            icon: Music2,
          },
          {
            label: tx("کلاس‌های فعال", "Active classes"),
            value: digits(activeCount),
            icon: Sparkles,
          },
          {
            label: tx("میانگین پیشرفت", "Average progress"),
            value: locale === "en" ? `${digits(avgProgress)}%` : `${digits(avgProgress)}٪`,
            icon: Piano,
          },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <div
              key={item.label}
              className="surface-panel flex items-center gap-3 p-4"
            >
              <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-brand-50 text-brand">
                <Icon className="size-5" strokeWidth={1.75} />
              </span>
              <div>
                <p className="text-xs text-muted-foreground">{item.label}</p>
                <p className="mt-0.5 font-sans text-xl font-bold tabular-nums text-navy">
                  {item.value}
                </p>
              </div>
            </div>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
          <Filter className="size-3.5" />
          {tx("فیلتر", "Filter")}
        </span>
        {filters.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setFilter(item.id)}
            className={cn(
              "rounded-full px-3 py-1.5 text-xs font-semibold transition",
              filter === item.id
                ? "bg-brand text-white"
                : "bg-muted text-muted-foreground hover:bg-brand-50 hover:text-brand",
            )}
          >
            {item.label}
          </button>
        ))}
      </div>

      <div className="rise-list grid gap-4">
        {filtered.map((course) => {
          const meta = courseStatusMeta(course.status, tx);
          return (
            <article
              key={course.id}
              className="surface-panel p-5 sm:p-6"
            >
              <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-lg font-bold text-navy">
                      {displayStoredText(cleanCourseTitle(course.title), locale)}
                    </h3>
                    <Badge variant={meta.variant}>{meta.label}</Badge>
                  </div>
                  <div className="mt-2">
                    <p className="text-xs font-semibold text-brand">
                      {tx("خلاصه سرفصل‌ها", "Syllabus")}
                    </p>
                    <p className="mt-1 text-sm text-muted-foreground">
                      {displayStoredText(course.subtitle || course.focus, locale)}
                    </p>
                  </div>
                  <div className="mt-3 flex flex-wrap gap-3 text-xs text-muted-foreground">
                    <span className="inline-flex items-center gap-1.5">
                      <UserRound className="size-3.5" />
                      {course.teacher}
                    </span>
                    {course.instrument || course.level ? (
                      <span className="rounded-md bg-brand-50 px-2 py-0.5 text-brand-700">
                        {[course.instrument, course.level]
                          .filter(Boolean)
                          .map((part) => displayStoredText(part, locale))
                          .join(" · ")}
                      </span>
                    ) : null}
                  </div>
                </div>
                <div className="w-full shrink-0 lg:w-56">
                  <div className="mb-2 flex items-center justify-between text-xs">
                    <span className="text-muted-foreground">
                      {tx("پیشرفت دوره", "Course progress")}
                    </span>
                    <span className="font-sans font-bold tabular-nums text-brand">
                      {locale === "en"
                        ? `${digits(course.progress)}%`
                        : `${digits(course.progress)}٪`}
                    </span>
                  </div>
                  <Progress value={course.progress} />
                  <p className="mt-2 text-[11px] text-muted-foreground">
                    {fill(
                      tx(
                        "{done} از {total} جلسه",
                        "{done} of {total} sessions",
                      ),
                      {
                        done: digits(course.sessionsDone),
                        total: digits(course.sessionsTotal),
                      },
                    )}
                  </p>
                  <Link
                    href={routes.courseSessions(course.id)}
                    className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-brand"
                  >
                    {tx("مشاهده جلسات", "View sessions")}
                    <ArrowLeft className="size-3.5 ltr:rotate-180" />
                  </Link>
                </div>
              </div>
            </article>
          );
        })}
        {filtered.length === 0 ? (
          <div className="surface-panel px-6 py-12 text-center text-sm text-muted-foreground">
            {tx("دوره‌ای با این فیلتر پیدا نشد.", "No course matches this filter.")}
          </div>
        ) : null}
      </div>
    </div>
  );
}
