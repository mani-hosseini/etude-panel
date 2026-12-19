"use client";

import { useMemo, useState } from "react";
import Link from "next/link";

import { PageHeader } from "@/components/panel/PageHeader";
import { TeacherStudentLevel } from "@/components/teacher/TeacherStudentLevel";
import { TeacherStudentStars } from "@/components/teacher/TeacherStudentStars";
import { Input } from "@/components/ui/input";
import { UserAvatar } from "@/components/ui/user-avatar";
import { Skeleton } from "@/components/ui/skeleton";
import { useI18n } from "@/i18n/I18nProvider";
import { audienceError } from "@/lib/api/errors";
import {
  useStudioOverviewQuery,
  useStudioStudentsQuery,
} from "@/lib/api/studio-queries";
import { displayWeekday, formatDays, parseDays, WEEKDAYS } from "@/lib/format";
import { teacherRoutes } from "@/lib/routes";
import { studentDisplayName } from "@/lib/teacher-studio";
import { cn } from "@/lib/utils";

export function TeacherStudentsPage() {
  const [query, setQuery] = useState("");
  const [weekday, setWeekday] = useState("all");
  const [courseId, setCourseId] = useState("all");
  const studentsQuery = useStudioStudentsQuery();
  const overview = useStudioOverviewQuery();
  const { tx, digits, locale, m, fill } = useI18n();

  const students = useMemo(
    () => studentsQuery.data ?? [],
    [studentsQuery.data],
  );
  const classes = useMemo(
    () => overview.data?.classes ?? [],
    [overview.data?.classes],
  );
  const weekdays = useMemo(() => {
    const selected = new Set<string>();
    for (const item of classes) {
      for (const day of parseDays(item.days, item.day)) selected.add(day);
    }
    for (const student of students) {
      for (const day of parseDays(student.classDays)) selected.add(day);
    }
    return WEEKDAYS.filter((day) => selected.has(day));
  }, [classes, students]);

  const rows = useMemo(() => {
    const q = query.trim();
    return students.filter((student) => {
      const days = parseDays(student.classDays);
      const inDay =
        weekday === "all" ||
        (days.length > 0 ? days.some((day) => day === weekday) : true);
      const inCourse = courseId === "all" || student.classId === courseId;
      const hay = `${studentDisplayName(student, "fa")} ${studentDisplayName(student, "en")} ${student.classTitle ?? ""} ${student.piece}`;
      return inDay && inCourse && (!q || hay.includes(q));
    });
  }, [query, weekday, courseId, students]);

  if (studentsQuery.isPending || overview.isPending) {
    return <Skeleton className="h-80 rounded-2xl" />;
  }

  if (studentsQuery.isError) {
    return (
      <div className="rounded-2xl border border-rose-200 bg-rose-50 p-8 text-center text-sm text-rose-700">
        {audienceError(
          studentsQuery.error,
          tx("هنرجویان الان در دسترس نیستند.", "Students are unavailable right now."),
          locale,
        )}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={m.studio}
        title={m.nav.students}
        description={fill(
          tx(
            "{count} هنرجوی کلاس‌های شما. تمرین، حضور و امتیاز اجرا را از پرونده هر نفر ثبت کنید.",
            "{count} students in your classes. Save exercises, attendance, and performance scores from each record.",
          ),
          { count: digits(students.length) },
        )}
      />

      <div className="flex flex-col gap-3 sm:flex-row">
        <Input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder={tx("جستجوی نام یا قطعه…", "Search by name or piece…")}
          className="sm:max-w-xs"
        />
        <div className="flex flex-wrap gap-1.5">
          <FilterChip
            active={weekday === "all"}
            onClick={() => setWeekday("all")}
          >
            {tx("همه", "All")}
          </FilterChip>
          {weekdays.map((day) => (
            <FilterChip
              key={day}
              active={weekday === day}
              onClick={() => setWeekday(day)}
            >
              {displayWeekday(day, locale)}
            </FilterChip>
          ))}
        </div>
      </div>

      {classes.length > 1 ? (
        <div className="flex flex-wrap gap-1.5">
          <FilterChip
            active={courseId === "all"}
            onClick={() => setCourseId("all")}
          >
            {tx("همه دوره‌ها", "All courses")}
          </FilterChip>
          {classes.map((item) => (
            <FilterChip
              key={item.id}
              active={courseId === item.id}
              onClick={() => setCourseId(item.id)}
            >
              {item.title}
            </FilterChip>
          ))}
        </div>
      ) : null}

      <ul className="grid gap-3 md:grid-cols-2">
        {rows.map((student) => {
          const session = classes.find((item) => item.id === student.classId);
          const courseTitle = session?.title ?? student.classTitle;
          return (
            <li
              key={`${student.id}:${student.classId}`}
              className="rounded-2xl border border-border bg-card transition hover:border-navy/20 hover:bg-muted/30"
            >
              <Link
                href={teacherRoutes.student(student.id, undefined, student.classId)}
                scroll
                className="flex items-start gap-3 p-4 pb-2"
              >
                <UserAvatar
                  className="size-11"
                  avatarUrl={student.avatarUrl}
                  alt={studentDisplayName(student, locale)}
                />
                <span className="min-w-0 flex-1">
                  <span className="text-sm font-semibold text-navy" dir="auto">
                    {studentDisplayName(student, locale)}
                  </span>
                  <span className="mt-1 block truncate text-xs text-muted-foreground">
                    {student.piece}
                  </span>
                  <span className="mt-2 block text-[11px] text-muted-foreground">
                    {courseTitle ? `${courseTitle} · ` : ""}
                    {session
                      ? `${formatDays(student.classDays, session.day, locale)} ${digits(session.start)} · `
                      : ""}
                    {tx("حضور", "Attendance")} {digits(student.attendanceRate)}
                    {tx("٪", "%")}
                  </span>
                </span>
              </Link>
              <div className="flex flex-col gap-2 px-4 pb-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="sm:max-w-44">
                  <TeacherStudentLevel
                    studentId={student.id}
                    level={student.level}
                  />
                </div>
                <TeacherStudentStars
                  studentId={student.id}
                  stars={student.stars ?? 0}
                />
              </div>
            </li>
          );
        })}
      </ul>

      {rows.length === 0 ? (
        <p className="py-10 text-center text-sm text-muted-foreground">
          {tx("هنرجویی با این فیلتر پیدا نشد.", "No student matches this filter.")}
        </p>
      ) : null}
    </div>
  );
}

function FilterChip({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "rounded-full px-3 py-1.5 text-xs font-medium ring-1 transition",
        active
          ? "bg-navy text-white ring-navy"
          : "bg-white text-muted-foreground ring-border hover:text-navy",
      )}
    >
      {children}
    </button>
  );
}
