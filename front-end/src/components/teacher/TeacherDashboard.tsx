"use client";

import Link from "next/link";
import { ArrowLeft } from "lucide-react";

import { PageHeader } from "@/components/panel/PageHeader";
import { TeacherStudentStars } from "@/components/teacher/TeacherStudentStars";
import { StatCard } from "@/components/panel/StatCard";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { UserAvatar } from "@/components/ui/user-avatar";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { useStudentSession } from "@/hooks/useStudentSession";
import { useI18n } from "@/i18n/I18nProvider";
import { audienceError } from "@/lib/api/errors";
import { type StudioStudent } from "@/lib/api/studio";
import { useStudioOverviewQuery } from "@/lib/api/studio-queries";
import { displayWeekday, executionScoreLabel } from "@/lib/format";
import { teacherRoutes } from "@/lib/routes";
import { localizedPersonName, studentDisplayName } from "@/lib/teacher-studio";

function categoryLabel(
  category: string,
  tx: (fa: string, en: string) => string,
) {
  const labels: Record<string, [string, string]> = {
    تکنیک: ["تکنیک", "Technique"],
    هانون: ["هانون", "Hanon"],
    گام: ["گام", "Scales"],
    تئوری: ["تئوری", "Theory"],
    "تئوری موسیقی": ["تئوری موسیقی", "Music theory"],
    سلفژ: ["سلفژ", "Solfège"],
    قطعه: ["قطعه", "Piece"],
  };
  const pair = labels[category];
  return pair ? tx(pair[0], pair[1]) : category;
}

export function TeacherDashboard() {
  const session = useStudentSession();
  const overview = useStudioOverviewQuery();
  const { tx, digits, locale, m, fill } = useI18n();

  if (overview.isPending) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-20 rounded-2xl" />
        <div className="grid gap-3 sm:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-24 rounded-2xl" />
          ))}
        </div>
      </div>
    );
  }

  if (overview.isError || !overview.data) {
    return (
      <div className="rounded-2xl border border-rose-200 bg-rose-50 p-8 text-center text-sm text-rose-700">
        {audienceError(
          overview.error,
          tx("استودیو الان در دسترس نیست.", "The studio is unavailable right now."),
          locale,
        )}
      </div>
    );
  }

  const { stats, nextClass, recentAssignments, students } = overview.data;
  const nextStudents = students.filter((item) => {
    if (!nextClass) return false;
    if (item.classId !== nextClass.id) return false;
    if (item.classDays && item.classDays.length > 0) {
      return item.classDays.includes(nextClass.day);
    }
    return true;
  });
  const percent = tx("٪", "%");

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={tx("استودیو تدریس", "Teaching studio")}
        title={fill(tx("{name} عزیز، خوش آمدید", "Welcome, {name}"), {
          name: localizedPersonName(session, locale),
        })}
        description={tx(
          "هنرجویان، تمرین‌های هفته و روزهای کلاس از همین‌جا مدیریت می‌شود.",
          "Manage students, this week’s exercises, and class days from here.",
        )}
      />

      <section className="rise-list grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label={m.nav.students}
          value={String(stats.students)}
          hint={fill(tx("{count} کلاس فعال", "{count} active classes"), {
            count: digits(stats.classes),
          })}
        />
        <StatCard
          label={tx("تمرین فعال", "Active exercises")}
          value={String(stats.activeAssignments)}
          hint={tx("هنوز به ۱۰۰٪ نرسیده", "Not at 100% yet")}
          index={1}
        />
        <StatCard
          label={tx("حضور میانگین", "Average attendance")}
          value={`${stats.avgAttendance}${percent}`}
          hint={tx("در همه کلاس‌ها", "Across all classes")}
          index={2}
        />
        <StatCard
          label={tx("کلاس این هفته", "Classes this week")}
          value={String(stats.classes)}
          hint={
            nextClass
              ? fill(tx("{day} نزدیک‌ترین", "{day} is next"), {
                  day: displayWeekday(nextClass.day, locale),
                })
              : tx("کلاسی ثبت نشده", "No class scheduled")
          }
          index={3}
        />
      </section>

      <section className="grid gap-4 xl:grid-cols-[1.15fr_0.85fr]">
        <article className="rounded-2xl border border-border bg-navy p-5 text-white sm:p-6">
          <p className="text-[11px] font-medium tracking-wide text-brand-300">
            {tx("نزدیک‌ترین کلاس", "Next class")}
          </p>
          <h3 className="mt-1 text-xl font-semibold">
            {nextClass?.title ?? m.noCourseAssigned}
          </h3>
          {nextClass ? (
            <>
              <p className="mt-1 text-sm text-white/60">
                {displayWeekday(nextClass.day, locale)} · {digits(nextClass.start)}
                {nextClass.end
                  ? ` ${tx("تا", "–")} ${digits(nextClass.end)}`
                  : ""}{" "}
                · {nextClass.room}
              </p>
              <p className="mt-3 text-sm text-white/75">{nextClass.focus}</p>
            </>
          ) : (
            <p className="mt-3 text-sm text-white/65">
              {tx(
                "از پنل ادمین یک دوره به این استاد بدهید.",
                "Assign a course to this teacher from the admin panel.",
              )}
            </p>
          )}
          <div className="mt-5 flex flex-wrap gap-2">
            {nextStudents.map((student) => (
              <Link
                key={`${student.id}:${student.classId}`}
                href={teacherRoutes.student(student.id, undefined, student.classId)}
                className="rounded-full bg-white/10 px-3 py-1 text-xs text-white/90 ring-1 ring-white/10 hover:bg-white/15"
              >
                {studentDisplayName(student, locale)}
              </Link>
            ))}
          </div>
          <div className="mt-5 flex flex-wrap gap-2">
            <Button asChild size="sm">
              <Link href={teacherRoutes.class}>
                {tx("رول امروز کلاس", "Today’s class roll")}
              </Link>
            </Button>
            <Button
              asChild
              size="sm"
              variant="outline"
              className="border-white/20 bg-white/5 text-white hover:bg-white/10 hover:text-white"
            >
              <Link href={teacherRoutes.students}>{m.nav.students}</Link>
            </Button>
          </div>
        </article>

        <article className="rounded-2xl border border-border bg-card p-5">
          <div className="mb-4 flex items-center justify-between gap-3">
            <h3 className="text-sm font-semibold text-navy">
              {tx("تمرین هنرجویان", "Student exercises")}
            </h3>
            <Link
              href={teacherRoutes.students}
              className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground hover:text-navy"
            >
              {tx("پرونده‌ها", "Records")}
              <ArrowLeft className="size-3.5" />
            </Link>
          </div>
          <ul className="space-y-3">
            {recentAssignments.map((item) => {
              const href = item.studentIds[0]
                ? teacherRoutes.student(item.studentIds[0])
                : teacherRoutes.students;
              const studentCount =
                item.studentIds.length === 1
                  ? fill(tx("{count} هنرجو", "{count} student"), {
                      count: digits(item.studentIds.length),
                    })
                  : fill(tx("{count} هنرجو", "{count} students"), {
                      count: digits(item.studentIds.length),
                    });
              return (
                <li key={item.id}>
                  <Link
                    href={href}
                    className="block rounded-xl border border-border/80 p-3 hover:bg-muted/40"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-navy">{item.title}</p>
                        <p className="mt-0.5 text-[11px] text-muted-foreground">
                          {item.targets[0]
                            ? localizedPersonName(item.targets[0], locale)
                            : item.classTitle || studentCount}{" "}
                          · {item.dueLabel}
                        </p>
                      </div>
                      <Badge variant="outline">
                        {categoryLabel(item.category, tx)}
                      </Badge>
                    </div>
                    <Progress
                      value={item.targets[0]?.score ?? item.progress}
                      className="mt-3"
                    />
                    <p className="mt-1.5 text-[11px] text-muted-foreground">
                      {executionScoreLabel(
                        item.targets[0]?.score ?? item.progress,
                        locale,
                      )}
                    </p>
                  </Link>
                </li>
              );
            })}
            {recentAssignments.length === 0 ? (
              <p className="py-6 text-center text-sm text-muted-foreground">
                {tx("هنوز تمرینی ثبت نشده است.", "No exercises have been saved yet.")}
              </p>
            ) : null}
          </ul>
        </article>
      </section>

      <StudioRoster students={students.slice(0, 8)} />
    </div>
  );
}

function StudioRoster({ students }: { students: StudioStudent[] }) {
  const { tx, digits, locale, m, fill } = useI18n();

  return (
    <section className="rounded-2xl border border-border bg-card">
      <div className="flex items-center justify-between gap-3 px-5 py-4">
        <div className="flex items-center gap-2.5">
          <h3 className="text-sm font-semibold text-navy">
            {tx("هنرجویان استودیو", "Studio students")}
          </h3>
          {students.length > 0 ? (
            <span className="rounded-full bg-muted px-2 py-0.5 font-sans text-[11px] tabular-nums text-muted-foreground">
              {digits(students.length)}
            </span>
          ) : null}
        </div>
        <Link
          href={teacherRoutes.students}
          className="text-xs font-medium text-muted-foreground transition hover:text-navy"
        >
          {tx("فهرست کامل", "Full list")}
        </Link>
      </div>

      {students.length === 0 ? (
        <p className="px-5 pb-8 text-center text-sm text-muted-foreground">
          {tx(
            "وقتی هنرجو در کلاس‌های شما ثبت شود، اینجا دیده می‌شود.",
            "Students show up here once they are enrolled in your classes.",
          )}
        </p>
      ) : (
        <ul className="grid gap-1 p-2 sm:grid-cols-2 sm:p-3">
          {students.map((student) => (
            <li key={`${student.id}:${student.classId}`}>
              <Link
                href={teacherRoutes.student(student.id, undefined, student.classId)}
                className="flex items-center gap-3 rounded-xl px-3 py-2.5 transition hover:bg-muted/70"
              >
                <UserAvatar
                  className="size-10"
                  avatarUrl={student.avatarUrl}
                  alt={studentDisplayName(student, locale)}
                />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium text-navy">
                    {studentDisplayName(student, locale)}
                  </span>
                  <span className="mt-0.5 block truncate text-[11px] leading-5 text-muted-foreground">
                    {student.classTitle ? `${student.classTitle} · ` : ""}
                    {fill(m.level, { level: digits(student.level) })}
                    {student.piece ? ` · ${student.piece}` : ""}
                  </span>
                </span>
                <span
                  className="shrink-0"
                  onClick={(event) => {
                    event.preventDefault();
                    event.stopPropagation();
                  }}
                >
                  <TeacherStudentStars
                    studentId={student.id}
                    stars={student.stars ?? 0}
                    size="sm"
                  />
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
