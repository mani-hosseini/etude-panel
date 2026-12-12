"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { BookOpen, Plus, Search, Trash2 } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  adminApi,
  type AdminTaughtCourse,
} from "@/lib/api/admin-client";
import {
  adminQueryKeys,
  useAdminCoursesQuery,
} from "@/lib/api/admin-queries";
import { useI18n } from "@/i18n/I18nProvider";
import { audienceError } from "@/lib/api/errors";
import { displayWeekday } from "@/lib/format";
import { announceSaved } from "@/lib/save-feedback";
import { adminRoutes } from "@/lib/routes";

type AdminTeacherCoursesPanelProps = {
  userId: string;
  taughtCourses: AdminTaughtCourse[];
};

export function AdminTeacherCoursesPanel({
  userId,
  taughtCourses,
}: AdminTeacherCoursesPanelProps) {
  const { tx, locale, fill } = useI18n();
  const queryClient = useQueryClient();
  const coursesQuery = useAdminCoursesQuery({ limit: 100 });
  const [search, setSearch] = useState("");
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);

  const taughtSlugs = useMemo(
    () => new Set(taughtCourses.map((item) => item.id)),
    [taughtCourses],
  );

  const availableCourses = useMemo(() => {
    const q = search.trim();
    return (coursesQuery.data?.courses ?? []).filter((course) => {
      if (taughtSlugs.has(course.slug) || course.teacherId === userId) {
        return false;
      }
      if (!q) return true;
      return `${course.title} ${course.instrument} ${course.day}`
        .toLowerCase()
        .includes(q.toLowerCase());
    });
  }, [coursesQuery.data?.courses, taughtSlugs, search, userId]);

  const invalidate = async () => {
    await queryClient.invalidateQueries({ queryKey: adminQueryKeys.user(userId) });
    await queryClient.invalidateQueries({ queryKey: ["admin", "users"] });
    await queryClient.invalidateQueries({ queryKey: ["admin", "courses"] });
    await queryClient.invalidateQueries({ queryKey: ["admin", "course"] });
  };

  const assign = useMutation({
    mutationFn: (courseId: string) =>
      adminApi.assignTaughtCourse(userId, courseId),
    onSuccess: async (_data, courseId) => {
      const title =
        coursesQuery.data?.courses.find((course) => course.slug === courseId)
          ?.title ?? tx("دوره", "Course");
      const message = fill(
        tx(
          "تدریس «{title}» به این استاد داده شد.",
          "“{title}” is now assigned to this teacher.",
        ),
        { title },
      );
      setActionError(null);
      setActionSuccess(message);
      announceSaved(message);
      setSearch("");
      await invalidate();
    },
    onError: (err) => {
      setActionSuccess(null);
      setActionError(
        audienceError(
          err,
          tx("واگذاری دوره انجام نشد.", "Couldn’t assign the course."),
          locale,
        ),
      );
    },
  });

  const unassign = useMutation({
    mutationFn: (courseId: string) =>
      adminApi.unassignTaughtCourse(userId, courseId),
    onSuccess: async () => {
      setActionError(null);
      setActionSuccess(
        tx(
          "دوره از تدریس این استاد برداشته شد.",
          "The course was removed from this teacher.",
        ),
      );
      await invalidate();
    },
    onError: (err) => {
      setActionSuccess(null);
      setActionError(
        audienceError(
          err,
          tx("حذف دوره تدریس انجام نشد.", "Couldn’t remove the teaching course."),
          locale,
        ),
      );
    },
  });

  return (
    <Card className="rounded-2xl border-slate-200 shadow-sm">
      <div className="border-b border-slate-100 px-5 py-4">
        <h3 className="text-sm font-bold text-slate-900">
          {tx("دوره‌های تدریس", "Teaching courses")}
        </h3>
        <p className="mt-1 text-xs text-slate-500">
          {tx(
            "هر دوره‌ای که این استاد باید در پنل خودش و برای هنرجویان مدیریت کند را اینجا اضافه کنید.",
            "Add each course this teacher should manage in their panel and for students.",
          )}
        </p>
      </div>
      <div className="space-y-5 p-5">
        <div className="relative">
          <Search className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
          <Input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder={tx("جستجوی دوره…", "Search courses…")}
            className="rounded-xl bg-white ps-10"
          />
        </div>
        {availableCourses.length === 0 ? (
          <p className="rounded-xl border border-dashed border-slate-200 bg-slate-50 px-4 py-6 text-center text-sm text-slate-500">
            {tx("دوره‌ای برای واگذاری نمانده است.", "No courses left to assign.")}
          </p>
        ) : (
          <ul className="divide-y divide-slate-100 overflow-hidden rounded-xl border border-slate-200">
            {availableCourses.map((course) => (
              <li
                key={course.id}
                className="flex flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0">
                  <p className="font-semibold text-slate-900">{course.title}</p>
                  <p className="text-xs text-slate-500">
                    {course.instrument} · {displayWeekday(course.day, locale)}{" "}
                    {course.timeShort}
                  </p>
                </div>
                <Button
                  type="button"
                  size="sm"
                  className="rounded-xl"
                  disabled={assign.isPending}
                  onClick={() => assign.mutate(course.slug)}
                >
                  <Plus className="size-3.5" />
                  {tx("واگذاری", "Assign")}
                </Button>
              </li>
            ))}
          </ul>
        )}

        {taughtCourses.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50 px-4 py-8 text-center text-sm text-slate-500">
            <BookOpen className="mx-auto mb-2 size-8 text-slate-300" />
            {tx(
              "هنوز دوره‌ای به این استاد داده نشده است.",
              "No course is assigned to this teacher yet.",
            )}
          </div>
        ) : (
          <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200">
            {taughtCourses.map((course) => (
              <li
                key={course.uuid}
                className="flex flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      href={adminRoutes.course(course.id)}
                      className="font-semibold text-slate-900 hover:text-brand"
                    >
                      {course.title}
                    </Link>
                    <Badge variant="secondary">{course.instrument}</Badge>
                  </div>
                  <p className="mt-1 text-xs text-slate-500">
                    {displayWeekday(course.day ?? "", locale)} {course.timeShort}
                  </p>
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="rounded-xl text-rose-600 hover:bg-rose-50 hover:text-rose-700"
                  disabled={unassign.isPending}
                  onClick={() => unassign.mutate(course.id)}
                >
                  <Trash2 className="size-3.5" />
                  {tx("برداشتن", "Remove")}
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
