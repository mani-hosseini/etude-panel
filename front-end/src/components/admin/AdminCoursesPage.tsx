"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { BookOpen, Plus, Search } from "lucide-react";

import { AdminConfirmDelete } from "@/components/admin/AdminConfirmDelete";
import { AdminPageHeader } from "@/components/admin/AdminPageHeader";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { adminApi } from "@/lib/api/admin-client";
import { useAdminCoursesQuery } from "@/lib/api/admin-queries";
import { useI18n } from "@/i18n/I18nProvider";
import { audienceError } from "@/lib/api/errors";
import { displayWeekday } from "@/lib/format";
import { adminRoutes } from "@/lib/routes";
import { cn } from "@/lib/utils";

function courseStatusLabel(
  status: string,
  tx: (fa: string, en: string) => string,
) {
  if (status === "ACTIVE") return tx("فعال", "Active");
  if (status === "UPCOMING") return tx("به‌زودی", "Coming soon");
  if (status === "COMPLETED") return tx("پایان‌یافته", "Completed");
  return status;
}

export function AdminCoursesPage() {
  const { tx, digits, m, locale, fill } = useI18n();
  const queryClient = useQueryClient();
  const [page, setPage] = useState(1);
  const [searchDraft, setSearchDraft] = useState("");
  const [search, setSearch] = useState("");

  const params = useMemo(
    () => ({ page, limit: 20, search: search || undefined }),
    [page, search],
  );
  const query = useAdminCoursesQuery(params);

  const remove = useMutation({
    mutationFn: (id: string) => adminApi.deleteCourse(id),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["admin", "courses"] });
    },
  });

  if (query.isPending) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-16 rounded-2xl" />
        <Skeleton className="h-72 rounded-2xl" />
      </div>
    );
  }

  if (query.isError) {
    return (
      <Card className="rounded-2xl border-rose-200 bg-rose-50 p-8 text-center text-sm text-rose-700">
        {audienceError(
          query.error,
          tx("فهرست دوره‌ها الان در دسترس نیست.", "The course list isn’t available right now."),
          locale,
        )}
      </Card>
    );
  }

  const { courses, meta } = query.data;
  const totalPages = meta?.totalPages ?? 1;

  return (
    <div className="space-y-6">
      <AdminPageHeader
        eyebrow={tx("مدیریت محتوا", "Content")}
        title={tx("دوره‌ها", "Courses")}
        description={tx(
          "ساخت، ویرایش و حذف دوره‌ها و جلسات آموزشی.",
          "Create, edit, and delete courses and sessions.",
        )}
        actions={
          <Button asChild className="rounded-xl">
            <Link href={adminRoutes.courseNew}>
              <Plus className="size-4" />
              {tx("دوره جدید", "New course")}
            </Link>
          </Button>
        }
      />

      <div className="flex gap-2">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
          <Input
            value={searchDraft}
            onChange={(e) => setSearchDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                setPage(1);
                setSearch(searchDraft.trim());
              }
            }}
            placeholder={tx(
              "جستجو عنوان، استاد یا اسلاگ…",
              "Search title, teacher, or slug…",
            )}
            className="rounded-xl bg-white pe-3 ps-10"
          />
        </div>
        <Button
          type="button"
          variant="outline"
          className="rounded-xl"
          onClick={() => {
            setPage(1);
            setSearch(searchDraft.trim());
          }}
        >
          {m.action.search}
        </Button>
      </div>

      <Card className="overflow-hidden rounded-2xl border-slate-200 shadow-sm">
        {courses.length === 0 ? (
          <div className="flex flex-col items-center gap-3 px-6 py-16 text-center">
            <BookOpen className="size-10 text-slate-300" />
            <p className="text-sm text-slate-500">
              {tx("هنوز دوره‌ای ثبت نشده.", "No courses yet.")}
            </p>
            <Button asChild className="rounded-xl">
              <Link href={adminRoutes.courseNew}>
                {tx("ایجاد اولین دوره", "Create the first course")}
              </Link>
            </Button>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {courses.map((course) => (
              <div
                key={course.id}
                className="flex flex-col gap-3 px-4 py-4 transition hover:bg-slate-50/80 sm:flex-row sm:items-center sm:justify-between sm:px-5"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      href={adminRoutes.course(course.slug)}
                    className="truncate text-sm font-bold text-slate-900 hover:text-brand"
                  >
                    {course.title}
                  </Link>
                    <Badge
                      variant="secondary"
                      className={cn(
                        "rounded-lg",
                        course.isActive
                          ? "bg-emerald-50 text-emerald-700"
                          : "bg-slate-100 text-slate-600",
                      )}
                    >
                      {course.isActive ? tx("فعال", "Active") : tx("غیرفعال", "Inactive")}
                    </Badge>
                    <Badge variant="outline" className="rounded-lg">
                      {courseStatusLabel(course.status, tx)}
                    </Badge>
                  </div>
                  <p className="mt-1 truncate text-xs text-slate-500">
                    {course.teacher} · {displayWeekday(course.day, locale)}{" "}
                    {course.timeShort} ·{" "}
                    {fill(tx("{count} جلسه", "{count} sessions"), {
                      count: digits(course.sessionsCount),
                    })}{" "}
                    ·{" "}
                    {fill(tx("{count} هنرجو", "{count} students"), {
                      count: digits(course.enrollmentsCount),
                    })}
                  </p>
                  <p
                    className="mt-0.5 font-mono text-[11px] text-slate-400"
                    dir="ltr"
                  >
                    {course.slug}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <Button asChild variant="outline" size="sm" className="rounded-xl">
                    <Link href={adminRoutes.course(course.slug)}>
                      {tx("مدیریت", "Manage")}
                    </Link>
                  </Button>
                  <AdminConfirmDelete
                    title={tx("حذف دوره؟", "Delete this course?")}
                    description={fill(
                      tx(
                        "دوره «{title}» و تمام جلسات و اسلایدهایش حذف می‌شود.",
                        "“{title}” and all of its sessions and slides will be deleted.",
                      ),
                      { title: course.title },
                    )}
                    onConfirm={() => remove.mutate(course.id)}
                    disabled={remove.isPending}
                  />
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>

      {totalPages > 1 ? (
        <div className="flex items-center justify-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="rounded-xl"
            disabled={page <= 1}
            onClick={() => setPage((p) => p - 1)}
          >
            {tx("قبلی", "Previous")}
          </Button>
          <span className="text-xs text-slate-500">
            {fill(tx("{page} از {total}", "{page} of {total}"), {
              page: digits(page),
              total: digits(totalPages),
            })}
          </span>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="rounded-xl"
            disabled={page >= totalPages}
            onClick={() => setPage((p) => p + 1)}
          >
            {tx("بعدی", "Next")}
          </Button>
        </div>
      ) : null}
    </div>
  );
}
