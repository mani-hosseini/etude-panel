"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { BookOpen, Plus, Search, Trash2 } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { adminApi, type AdminUserEnrollment } from "@/lib/api/admin-client";
import {
  adminQueryKeys,
  useAdminCoursesQuery,
} from "@/lib/api/admin-queries";
import { useI18n } from "@/i18n/I18nProvider";
import { audienceError } from "@/lib/api/errors";
import { formatDays, parseDays } from "@/lib/format";
import { adminRoutes } from "@/lib/routes";
import { WeekdayPicker } from "@/components/ui/weekday-picker";
import {
  AdminClassDaysField,
  courseAllowedDays,
  resolvedEnrollDays,
} from "@/components/admin/AdminClassDaysField";
import { announceSaved } from "@/lib/save-feedback";

type AdminStudentCoursesPanelProps = {
  userId: string;
  enrollments: AdminUserEnrollment[];
};

export function AdminStudentCoursesPanel({
  userId,
  enrollments,
}: AdminStudentCoursesPanelProps) {
  const { tx, digits, locale, fill } = useI18n();
  const queryClient = useQueryClient();
  const coursesQuery = useAdminCoursesQuery({ limit: 100 });
  const [search, setSearch] = useState("");
  const [pendingDays, setPendingDays] = useState<Record<string, string[]>>({});
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);

  const enrolledSlugs = useMemo(
    () => new Set(enrollments.map((item) => item.course.id)),
    [enrollments],
  );

  const availableCourses = useMemo(() => {
    const q = search.trim();
    return (coursesQuery.data?.courses ?? []).filter((course) => {
      if (enrolledSlugs.has(course.slug)) return false;
      if (!q) return true;
      return `${course.title} ${course.teacher} ${course.instrument} ${course.day}`
        .toLowerCase()
        .includes(q.toLowerCase());
    });
  }, [coursesQuery.data?.courses, enrolledSlugs, search]);

  const invalidate = async () => {
    await queryClient.invalidateQueries({ queryKey: adminQueryKeys.user(userId) });
    await queryClient.invalidateQueries({ queryKey: ["admin", "users"] });
    await queryClient.invalidateQueries({ queryKey: ["admin", "courses"] });
    await queryClient.invalidateQueries({ queryKey: ["admin", "course"] });
    await queryClient.invalidateQueries({ queryKey: adminQueryKeys.stats });
  };

  const enroll = useMutation({
    mutationFn: ({
      courseId,
      classDays,
    }: {
      courseId: string;
      classDays: string[];
    }) => adminApi.enrollUser(userId, courseId, classDays),
    onSuccess: async (_data, vars) => {
      const title =
        coursesQuery.data?.courses.find((course) => course.slug === vars.courseId)
          ?.title ?? tx("دوره", "Course");
      const message = fill(
        tx("«{title}» به این هنرجو اضافه شد.", "“{title}” was added for this student."),
        { title },
      );
      setActionError(null);
      setActionSuccess(message);
      announceSaved(message);
      setSearch("");
      setPendingDays((current) => {
        const next = { ...current };
        delete next[vars.courseId];
        return next;
      });
      await invalidate();
    },
    onError: (err) => {
      setActionSuccess(null);
      setActionError(
        audienceError(err, tx("افزودن دوره انجام نشد.", "Couldn’t add the course."), locale),
      );
    },
  });

  const updateDays = useMutation({
    mutationFn: ({
      courseId,
      classDays,
    }: {
      courseId: string;
      classDays: string[];
    }) => adminApi.updateEnrollmentDays(userId, courseId, classDays),
    onSuccess: async () => {
      setActionError(null);
      setActionSuccess(tx("روزهای کلاس این دوره ذخیره شد.", "Class days for this course were saved."));
      announceSaved(tx("روزهای کلاس این دوره ذخیره شد.", "Class days for this course were saved."));
      await invalidate();
    },
    onError: (err) => {
      setActionSuccess(null);
      setActionError(
        audienceError(
          err,
          tx("ذخیره روزهای کلاس انجام نشد.", "Couldn’t save the class days."),
          locale,
        ),
      );
    },
  });

  const unenroll = useMutation({
    mutationFn: (courseId: string) => adminApi.unenrollUser(userId, courseId),
    onSuccess: async () => {
      setActionError(null);
      setActionSuccess(tx("دسترسی دوره حذف شد.", "Course access was removed."));
      await invalidate();
    },
    onError: (err) => {
      setActionSuccess(null);
      setActionError(
        audienceError(err, tx("حذف دوره انجام نشد.", "Couldn’t remove the course."), locale),
      );
    },
  });

  return (
    <Card className="rounded-2xl border-slate-200 shadow-sm">
      <div className="border-b border-slate-100 px-5 py-4">
        <h3 className="text-sm font-bold text-slate-900">
          {tx("دوره‌های این هنرجو", "This student’s courses")}
        </h3>
        <p className="mt-1 text-xs text-slate-500">
          {tx(
            "اول روز کلاس را از روزهای استاد انتخاب کنید، بعد دوره را اضافه کنید.",
            "Pick the class day from the teacher’s days, then add the course.",
          )}
        </p>
      </div>

      <div className="space-y-5 p-5">
        <div className="space-y-2">
          <div className="relative">
            <Search className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
            <Input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder={tx("جستجوی دوره، استاد یا ساز…", "Search course, teacher, or instrument…")}
              className="rounded-xl bg-white ps-10"
            />
          </div>
          {coursesQuery.isError ? (
            <p className="text-sm text-rose-600">
              {audienceError(
                coursesQuery.error,
                tx("فهرست دوره‌ها در دسترس نیست.", "The course list isn’t available."),
                locale,
              )}
            </p>
          ) : availableCourses.length === 0 ? (
            <p className="rounded-xl border border-dashed border-slate-200 bg-slate-50 px-4 py-6 text-center text-sm text-slate-500">
              {enrolledSlugs.size > 0 && !search.trim()
                ? tx(
                    "همه دوره‌های موجود برای این هنرجو اضافه شده‌اند.",
                    "Every available course is already added for this student.",
                  )
                : tx("دوره‌ای برای افزودن پیدا نشد.", "No course to add.")}
            </p>
          ) : (
            <ul className="divide-y divide-slate-100 overflow-hidden rounded-xl border border-slate-200">
              {availableCourses.map((course) => {
                const allowedDays = courseAllowedDays(course);
                const selected = pendingDays[course.slug] ?? [];
                return (
                  <li
                    key={course.id}
                    className="flex flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="min-w-0">
                      <p className="font-semibold text-slate-900">{course.title}</p>
                      <p className="text-xs text-slate-500">
                        {course.teacher} · {course.instrument} ·{" "}
                        {formatDays(course.days, course.day, locale)} {course.timeShort}
                      </p>
                    </div>
                    <div className="flex min-w-[12rem] flex-col gap-2 sm:items-end">
                      <AdminClassDaysField
                        allowedDays={allowedDays}
                        value={selected}
                        disabled={enroll.isPending}
                        onChange={(classDays) =>
                          setPendingDays((current) => ({
                            ...current,
                            [course.slug]: classDays,
                          }))
                        }
                      />
                      <Button
                        type="button"
                        size="sm"
                        className="rounded-xl"
                        disabled={
                          enroll.isPending ||
                          resolvedEnrollDays(allowedDays, selected).length === 0
                        }
                        onClick={() =>
                          enroll.mutate({
                            courseId: course.slug,
                            classDays: resolvedEnrollDays(allowedDays, selected),
                          })
                        }
                      >
                        <Plus className="size-3.5" />
                        {tx("افزودن", "Add")}
                      </Button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {enrollments.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50 px-4 py-8 text-center text-sm text-slate-500">
            <BookOpen className="mx-auto mb-2 size-8 text-slate-300" />
            {tx(
              "این هنرجو هنوز به هیچ دوره‌ای دسترسی ندارد.",
              "This student doesn’t have access to a course yet.",
            )}
          </div>
        ) : (
          <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200">
            {enrollments.map((item) => (
              <li
                key={item.id}
                className="flex flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      href={adminRoutes.course(item.course.id)}
                      className="font-semibold text-slate-900 hover:text-brand"
                    >
                      {item.course.title}
                    </Link>
                    <Badge variant="secondary" className="rounded-lg">
                      {item.course.instrument}
                    </Badge>
                  </div>
                  <p className="mt-1 text-xs text-slate-500">
                    {item.course.teacher}
                    {item.currentSessionNumber
                      ? ` · ${fill(tx("جلسه جاری {n}", "Current session {n}"), {
                          n: digits(item.currentSessionNumber),
                        })}`
                      : ""}
                  </p>
                  {parseDays(item.course.days, item.course.day).length > 0 ? (
                    <div className="mt-3 max-w-md">
                      <p className="mb-1.5 text-[11px] text-slate-500">
                        {tx("روزهای کلاس این هنرجو در این دوره", "This student’s days in this course")}
                      </p>
                      <WeekdayPicker
                        size="sm"
                        options={parseDays(item.course.days, item.course.day)}
                        value={parseDays(item.classDays)}
                        disabled={updateDays.isPending}
                        onChange={(classDays) =>
                          updateDays.mutate({
                            courseId: item.course.id,
                            classDays,
                          })
                        }
                      />
                    </div>
                  ) : null}
                  <div className="mt-3 max-w-xs space-y-1.5">
                    <div className="flex items-center justify-between text-[11px] text-slate-500">
                      <span>{tx("پیشرفت دوره", "Course progress")}</span>
                      <span className="font-sans font-semibold tabular-nums text-brand">
                        {digits(item.progress ?? 0)}
                        {tx("٪", "%")}
                      </span>
                    </div>
                    <Progress value={item.progress ?? 0} />
                    <p className="text-[11px] text-slate-400">
                      {fill(tx("{done} از {total} جلسه", "{done} of {total} sessions"), {
                        done: digits(item.sessionsDone ?? 0),
                        total: digits(item.sessionsTotal ?? 0),
                      })}
                    </p>
                  </div>
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="rounded-xl text-rose-600 hover:bg-rose-50 hover:text-rose-700"
                  disabled={unenroll.isPending}
                  onClick={() => unenroll.mutate(item.course.id)}
                >
                  <Trash2 className="size-3.5" />
                  {tx("حذف دسترسی", "Remove access")}
                </Button>
              </li>
            ))}
          </ul>
        )}

        {actionError ? (
          <p className="text-sm text-rose-600">{actionError}</p>
        ) : null}
        {actionSuccess ? (
          <p className="text-sm text-emerald-600">{actionSuccess}</p>
        ) : null}
      </div>
    </Card>
  );
}
