"use client";

import Link from "next/link";
import {
  BookOpen,
  ClipboardCheck,
  GraduationCap,
  Headset,
  ListTodo,
  PhoneCall,
  UserCheck,
  UserCog,
  Users,
  UserX,
} from "lucide-react";

import { Skeleton } from "@/components/ui/skeleton";
import { useI18n } from "@/i18n/I18nProvider";
import { localizedPersonName } from "@/lib/teacher-studio";
import { audienceError } from "@/lib/api/errors";
import {
  useAdminCoursesQuery,
  useAdminExamsQuery,
  useAdminUsersQuery,
  useAdminUsersStatsQuery,
} from "@/lib/api/admin-queries";
import { adminRoutes } from "@/lib/routes";

const cards = [
  { key: "students" as const, fa: "هنرجویان", en: "Students", icon: UserCheck },
  { key: "teachers" as const, fa: "اساتید", en: "Teachers", icon: GraduationCap },
  { key: "admins" as const, fa: "مدیران", en: "Admins", icon: UserCog },
  { key: "inactive" as const, fa: "غیرفعال", en: "Inactive", icon: UserX },
];

export function AdminDashboardPage() {
  const { tx, digits, locale, fill } = useI18n();
  const statsQuery = useAdminUsersStatsQuery();
  const coursesQuery = useAdminCoursesQuery({ page: 1, limit: 5 });
  const examsQuery = useAdminExamsQuery({ page: 1, limit: 5 });
  const teachersQuery = useAdminUsersQuery({ role: "TEACHER", limit: 10 });
  const studentsQuery = useAdminUsersQuery({
    role: "STUDENT",
    limit: 8,
    sort: "createdAt:desc",
  });

  if (statsQuery.isPending) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-16 rounded-2xl" />
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-28 rounded-2xl" />
          ))}
        </div>
      </div>
    );
  }

  if (statsQuery.isError) {
    return (
      <div className="rounded-2xl border border-rose-200 bg-rose-50 p-8 text-center text-sm text-rose-700">
        {audienceError(
          statsQuery.error,
          tx("آمار الان در دسترس نیست.", "Stats aren’t available right now."),
          locale,
        )}
      </div>
    );
  }

  const stats = statsQuery.data;

  return (
    <div className="space-y-8">
      <div>
        <p className="text-xs font-medium text-brand">
          {tx("کنترل‌پنل اتود", "Etude control panel")}
        </p>
        <h2 className="mt-1 text-2xl font-bold text-slate-900">
          {tx("صفحه اصلی ادمین", "Admin home")}
        </h2>
        <p className="mt-1 text-sm text-slate-500">
          {tx(
            "داده‌های پنل هنرجو و استاد از همین‌جا مدیریت می‌شود. ورود هر دو با کد ملی است.",
            "Student and teacher panel data is managed here. Both sign in with a national ID.",
          )}
        </p>
      </div>

      <div className="rise-list grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        <Link
          href={adminRoutes.registrations}
          className="flex items-start justify-between gap-4 rounded-3xl border border-brand/15 bg-white p-5 shadow-sm transition hover:border-brand/40 hover:shadow-md sm:p-6"
        >
          <div>
            <p className="text-xs font-medium text-brand">CRM</p>
            <h3 className="mt-1 text-lg font-bold text-slate-900">
              {tx("فرایند ثبت‌نام", "Registration pipeline")}
            </h3>
            <p className="mt-1 text-sm text-slate-500">
              {tx(
                "تماس را ثبت کن و وضعیت را تا ثبت‌نام جلو ببر.",
                "Log the call and move the status through to enrollment.",
              )}
            </p>
          </div>
          <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-brand text-white">
            <PhoneCall className="size-5" strokeWidth={1.75} />
          </span>
        </Link>
        <Link
          href={adminRoutes.tasks}
          className="flex items-start justify-between gap-4 rounded-3xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-brand/40 hover:shadow-md sm:p-6"
        >
          <div>
            <p className="text-xs font-medium text-slate-500">CRM</p>
            <h3 className="mt-1 text-lg font-bold text-slate-900">
              {tx("تسک‌ها", "Tasks")}
            </h3>
            <p className="mt-1 text-sm text-slate-500">
              {tx(
                "مدیر کار می‌سازد؛ ثبت‌نام‌شده‌ها خودشان اینجا می‌آیند.",
                "Admins create work here, and new enrollments show up on their own.",
              )}
            </p>
          </div>
          <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-slate-900 text-white">
            <ListTodo className="size-5" strokeWidth={1.75} />
          </span>
        </Link>
        <Link
          href={adminRoutes.support}
          className="flex items-start justify-between gap-4 rounded-3xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-brand/40 hover:shadow-md sm:p-6"
        >
          <div>
            <p className="text-xs font-medium text-slate-500">{tx("تیکت", "Tickets")}</p>
            <h3 className="mt-1 text-lg font-bold text-slate-900">
              {tx("پشتیبانی", "Support")}
            </h3>
            <p className="mt-1 text-sm text-slate-500">
              {tx(
                "تیکت هنرجو بر اساس واحد؛ آموزش، مالی، پذیرش یا فنی.",
                "Student tickets by team: education, finance, reception, or technical.",
              )}
            </p>
          </div>
          <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-violet-600 text-white">
            <Headset className="size-5" strokeWidth={1.75} />
          </span>
        </Link>
      </div>

      <section className="rise-list grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {cards.map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.key}
              className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
            >
              <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-brand/10 text-brand">
                <Icon className="size-5" strokeWidth={1.75} />
              </span>
              <div>
                <p className="text-xs text-slate-500">{tx(card.fa, card.en)}</p>
                <p className="mt-0.5 font-sans text-2xl font-bold tabular-nums text-slate-900">
                  {digits(stats[card.key] ?? 0)}
                </p>
              </div>
            </div>
          );
        })}
      </section>

      <section className="rise-list grid gap-4 lg:grid-cols-2 xl:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h3 className="text-base font-bold text-slate-900">{tx("دوره‌ها", "Courses")}</h3>
              <p className="mt-1 text-sm text-slate-500">
                {tx(
                  "ساخت دوره، جلسه، اسلاید، برنامه و نکات تمرین.",
                  "Create courses, sessions, slides, schedules, and practice tips.",
                )}
              </p>
            </div>
            <BookOpen className="size-5 text-brand" />
          </div>
          <div className="mt-4 space-y-2">
            {coursesQuery.isPending ? (
              <Skeleton className="h-16 rounded-xl" />
            ) : (
              (coursesQuery.data?.courses ?? []).slice(0, 3).map((c) => (
                <Link
                  key={c.id}
                  href={adminRoutes.course(c.slug)}
                  className="block rounded-xl border border-slate-100 bg-slate-50 px-3 py-2.5 transition hover:border-brand/30 hover:bg-brand/5"
                >
                  <p className="text-sm font-semibold text-slate-900">
                    {c.title}
                  </p>
                  <p className="text-xs text-slate-500">
                    {fill(tx("{count} جلسه", "{count} sessions"), {
                      count: digits(c.sessionsCount),
                    })}{" "}
                    ·{" "}
                    {fill(tx("{count} هنرجو", "{count} students"), {
                      count: digits(c.enrollmentsCount),
                    })}
                  </p>
                </Link>
              ))
            )}
          </div>
          <Link
            href={adminRoutes.courses}
            className="mt-4 inline-flex rounded-xl bg-brand px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-brand-600"
          >
            {tx("مدیریت دوره‌ها", "Manage courses")}
          </Link>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h3 className="text-base font-bold text-slate-900">{tx("آزمون‌ها", "Exams")}</h3>
              <p className="mt-1 text-sm text-slate-500">
                {tx(
                  "برگه PDF، پاسخ‌نامه PDF و فایل پاسخ هنرجویان.",
                  "Question PDFs, answer-key PDFs, and student answer files.",
                )}
              </p>
            </div>
            <ClipboardCheck className="size-5 text-brand" />
          </div>
          <div className="mt-4 space-y-2">
            {examsQuery.isPending ? (
              <Skeleton className="h-16 rounded-xl" />
            ) : (examsQuery.data?.exams ?? []).length === 0 ? (
              <p className="text-sm text-slate-500">
                {tx("هنوز آزمونی ساخته نشده.", "No exams yet.")}
              </p>
            ) : (
              (examsQuery.data?.exams ?? []).slice(0, 3).map((exam) => (
                <Link
                  key={exam.id}
                  href={adminRoutes.exam(exam.id)}
                  className="block rounded-xl border border-slate-100 bg-slate-50 px-3 py-2.5 transition hover:border-brand/30 hover:bg-brand/5"
                >
                  <p className="text-sm font-semibold text-slate-900">
                    {exam.title}
                  </p>
                  <p className="text-xs text-slate-500">
                    {fill(tx("{count} پاسخ ارسال‌شده", "{count} answers submitted"), {
                      count: digits(exam.submissionsCount),
                    })}
                  </p>
                </Link>
              ))
            )}
          </div>
          <Link
            href={adminRoutes.exams}
            className="mt-4 inline-flex rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-800 transition hover:bg-slate-50"
          >
            {tx("مدیریت آزمون‌ها", "Manage exams")}
          </Link>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h3 className="text-base font-bold text-slate-900">{tx("کاربران", "Users")}</h3>
              <p className="mt-1 text-sm text-slate-500">
                {tx(
                  "هنرجو و استاد با ورود از روی کد ملی.",
                  "Students and teachers sign in with a national ID.",
                )}
              </p>
            </div>
            <Users className="size-5 text-brand" />
          </div>
          <p className="mt-4 text-sm text-slate-600">
            {fill(tx("فعال: {active} · غیرفعال: {inactive}", "Active: {active} · Inactive: {inactive}"), {
              active: digits(stats.active),
              inactive: digits(stats.inactive),
            })}
          </p>
          <div className="mt-3 space-y-2">
            {(teachersQuery.data?.users ?? []).map((teacher) => (
              <Link
                key={teacher.id}
                href={adminRoutes.user(teacher.id)}
                className="block rounded-xl border border-slate-100 bg-slate-50 px-3 py-2.5 transition hover:border-brand/30 hover:bg-brand/5"
              >
                <p className="text-sm font-semibold text-slate-900">
                  {localizedPersonName(teacher, locale)}
                </p>
                <p className="text-xs text-slate-500">
                  {tx("استاد", "Teacher")} ·{" "}
                  <span dir="ltr">
                    {teacher.nationalId || tx("بدون کد ملی", "No national ID")}
                  </span>{" "}
                  ·{" "}
                  {fill(tx("{count} دوره", "{count} courses"), {
                    count: digits(teacher.taughtCoursesCount ?? 0),
                  })}
                </p>
              </Link>
            ))}
            {(studentsQuery.data?.users ?? []).slice(0, 4).map((student) => (
              <Link
                key={student.id}
                href={adminRoutes.user(student.id)}
                className="block rounded-xl border border-slate-100 bg-slate-50 px-3 py-2.5 transition hover:border-brand/30 hover:bg-brand/5"
              >
                <p className="text-sm font-semibold text-slate-900">
                  {localizedPersonName(student, locale)}
                </p>
                <p className="text-xs text-slate-500">
                  {tx("هنرجو", "Student")} ·{" "}
                  <span dir="ltr">
                    {student.nationalId || tx("بدون کد ملی", "No national ID")}
                  </span>
                </p>
              </Link>
            ))}
          </div>
          <Link
            href={adminRoutes.users}
            className="mt-4 inline-flex rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-800 transition hover:bg-slate-50"
          >
            {tx("مشاهده کاربران", "View users")}
          </Link>
        </div>
      </section>
    </div>
  );
}
