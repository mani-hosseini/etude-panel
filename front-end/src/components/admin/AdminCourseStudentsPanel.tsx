"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Plus, Search, Trash2, Users } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { StudentLevelBadge } from "@/components/ui/student-level-badge";
import { UserAvatar } from "@/components/ui/user-avatar";
import {
  adminApi,
  type AdminCourseEnrollment,
} from "@/lib/api/admin-client";
import {
  adminQueryKeys,
  useAdminUsersQuery,
} from "@/lib/api/admin-queries";
import { useI18n } from "@/i18n/I18nProvider";
import { localizedPersonName } from "@/lib/teacher-studio";
import { audienceError } from "@/lib/api/errors";
import { parseDays } from "@/lib/format";
import { adminRoutes } from "@/lib/routes";
import { WeekdayPicker } from "@/components/ui/weekday-picker";
import {
  AdminClassDaysField,
  resolvedEnrollDays,
} from "@/components/admin/AdminClassDaysField";
import { announceSaved } from "@/lib/save-feedback";

type AdminCourseStudentsPanelProps = {
  courseSlug: string;
  courseDays?: string[];
  courseDay?: string;
  enrollments: AdminCourseEnrollment[];
};

export function AdminCourseStudentsPanel({
  courseSlug,
  courseDays,
  courseDay,
  enrollments,
}: AdminCourseStudentsPanelProps) {
  const { tx, digits, locale, fill } = useI18n();
  const allowedDays = parseDays(courseDays, courseDay);
  const queryClient = useQueryClient();
  const studentsQuery = useAdminUsersQuery({
    role: "STUDENT",
    limit: 200,
    isActive: true,
  });
  const [search, setSearch] = useState("");
  const [pendingDays, setPendingDays] = useState<Record<string, string[]>>({});
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);

  const enrolledIds = useMemo(
    () => new Set(enrollments.map((item) => item.user.id)),
    [enrollments],
  );

  const availableStudents = useMemo(() => {
    const q = search.trim();
    return (studentsQuery.data?.users ?? []).filter((user) => {
      if (enrolledIds.has(user.id)) return false;
      if (!q) return true;
      return `${localizedPersonName(user, "fa")} ${localizedPersonName(user, "en")} ${user.nationalId ?? ""} ${user.phone ?? ""}`
        .toLowerCase()
        .includes(q.toLowerCase());
    });
  }, [studentsQuery.data?.users, enrolledIds, search]);

  const invalidate = async () => {
    await queryClient.invalidateQueries({
      queryKey: adminQueryKeys.course(courseSlug),
    });
    await queryClient.invalidateQueries({ queryKey: ["admin", "courses"] });
    await queryClient.invalidateQueries({ queryKey: ["admin", "course"] });
    await queryClient.invalidateQueries({ queryKey: ["admin", "users"] });
    await queryClient.invalidateQueries({ queryKey: ["admin", "user"] });
  };

  const enroll = useMutation({
    mutationFn: ({
      userId,
      classDays,
    }: {
      userId: string;
      classDays: string[];
    }) => adminApi.enrollUser(userId, courseSlug, classDays),
    onSuccess: async (_data, vars) => {
      const added = studentsQuery.data?.users.find(
        (user) => user.id === vars.userId,
      );
      const name = added
        ? localizedPersonName(added, locale)
        : tx("هنرجو", "Student");
      const message = fill(
        tx("«{name}» به این دوره اضافه شد.", "“{name}” was added to this course."),
        { name },
      );
      setActionError(null);
      setActionSuccess(message);
      announceSaved(message);
      setSearch("");
      setPendingDays((current) => {
        const next = { ...current };
        delete next[vars.userId];
        return next;
      });
      await invalidate();
    },
    onError: (err) => {
      setActionSuccess(null);
      setActionError(
        audienceError(err, tx("افزودن هنرجو انجام نشد.", "Couldn’t add the student."), locale),
      );
    },
  });

  const updateDays = useMutation({
    mutationFn: ({
      userId,
      classDays,
    }: {
      userId: string;
      classDays: string[];
    }) => adminApi.updateEnrollmentDays(userId, courseSlug, classDays),
    onSuccess: async () => {
      setActionError(null);
      setActionSuccess(tx("روزهای کلاس هنرجو ذخیره شد.", "The student’s class days were saved."));
      announceSaved(tx("روزهای کلاس هنرجو ذخیره شد.", "The student’s class days were saved."));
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
    mutationFn: (userId: string) => adminApi.unenrollUser(userId, courseSlug),
    onSuccess: async () => {
      setActionError(null);
      setActionSuccess(tx("هنرجو از این دوره حذف شد.", "The student was removed from this course."));
      await invalidate();
    },
    onError: (err) => {
      setActionSuccess(null);
      setActionError(
        audienceError(
          err,
          tx("حذف هنرجو از دوره انجام نشد.", "Couldn’t remove the student from the course."),
          locale,
        ),
      );
    },
  });

  return (
    <Card className="rounded-2xl border-slate-200 shadow-sm">
      <div className="border-b border-slate-100 px-5 py-4">
        <h3 className="text-sm font-bold text-slate-900">
          {tx("هنرجویان این دوره", "Students in this course")}
        </h3>
        <p className="mt-1 text-xs text-slate-500">
          {tx(
            "اول روز کلاس این هنرجو را از روزهای استاد انتخاب کنید، بعد اضافه کنید.",
            "Pick this student’s class day from the teacher’s days, then add them.",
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
              placeholder={tx("جستجوی نام یا کد ملی…", "Search name or national ID…")}
              className="rounded-xl bg-white ps-10"
            />
          </div>
          {studentsQuery.isError ? (
            <p className="text-sm text-rose-600">
              {audienceError(
                studentsQuery.error,
                tx("فهرست هنرجوها در دسترس نیست.", "The student list isn’t available."),
                locale,
              )}
            </p>
          ) : availableStudents.length === 0 ? (
            <p className="rounded-xl border border-dashed border-slate-200 bg-slate-50 px-4 py-6 text-center text-sm text-slate-500">
              {enrolledIds.size > 0 && !search.trim()
                ? tx(
                    "همه هنرجویان فعال در این دوره هستند.",
                    "Every active student is already in this course.",
                  )
                : tx("هنرجویی برای افزودن پیدا نشد.", "No student to add.")}
            </p>
          ) : (
            <ul className="divide-y divide-slate-100 overflow-hidden rounded-xl border border-slate-200">
              {availableStudents.map((student) => (
                <li
                  key={student.id}
                  className="flex flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <UserAvatar
                      className="size-9"
                      avatarUrl={student.avatarUrl}
                      alt={localizedPersonName(student, locale)}
                    />
                    <div className="min-w-0">
                      <p className="font-semibold text-slate-900" dir="auto">
                        {localizedPersonName(student, locale)}
                      </p>
                      <p className="text-xs text-slate-500">
                        {student.nationalId ? (
                          <>
                            <span dir="ltr">{student.nationalId}</span>
                            {" · "}
                          </>
                        ) : null}
                        {fill(tx("سطح {level}", "Level {level}"), {
                          level: digits(student.level ?? "1"),
                        })}
                      </p>
                    </div>
                  </div>
                  <div className="flex min-w-[12rem] flex-col gap-2 sm:items-end">
                    <AdminClassDaysField
                      allowedDays={allowedDays}
                      value={pendingDays[student.id] ?? []}
                      disabled={enroll.isPending}
                      onChange={(classDays) =>
                        setPendingDays((current) => ({
                          ...current,
                          [student.id]: classDays,
                        }))
                      }
                    />
                    <Button
                      type="button"
                      size="sm"
                      className="rounded-xl"
                      disabled={
                        enroll.isPending ||
                        resolvedEnrollDays(
                          allowedDays,
                          pendingDays[student.id] ?? [],
                        ).length === 0
                      }
                      onClick={() =>
                        enroll.mutate({
                          userId: student.id,
                          classDays: resolvedEnrollDays(
                            allowedDays,
                            pendingDays[student.id] ?? [],
                          ),
                        })
                      }
                    >
                      <Plus className="size-3.5" />
                      {tx("افزودن", "Add")}
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        {enrollments.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50 px-4 py-8 text-center text-sm text-slate-500">
            <Users className="mx-auto mb-2 size-8 text-slate-300" />
            {tx("هنوز هنرجویی در این دوره نیست.", "No students in this course yet.")}
          </div>
        ) : (
          <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200">
            {enrollments.map((item) => (
              <li
                key={item.id}
                className="flex flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <UserAvatar
                    className="size-9"
                    avatarUrl={item.user.avatarUrl}
                    alt={localizedPersonName(item.user, locale)}
                  />
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <Link
                        href={adminRoutes.user(item.user.id)}
                        className="font-semibold text-slate-900 hover:text-brand"
                        dir="auto"
                      >
                        {localizedPersonName(item.user, locale)}
                      </Link>
                      <StudentLevelBadge level={item.user.level} />
                      <Badge
                        variant={item.user.isActive ? "success" : "warning"}
                      >
                        {item.user.isActive ? tx("فعال", "Active") : tx("غیرفعال", "Inactive")}
                      </Badge>
                    </div>
                    <p className="mt-1 text-xs text-slate-500">
                      {item.user.nationalId ? (
                        <>
                          <span dir="ltr">{item.user.nationalId}</span>
                          {" · "}
                        </>
                      ) : null}
                      {fill(
                        tx(
                          "جلسه جاری {n} · عضویت از {date}",
                          "Current session {n} · member since {date}",
                        ),
                        {
                          n: digits(item.currentSessionNumber ?? 1),
                          date: new Date(item.joinedAt).toLocaleDateString(
                            locale === "en" ? "en-GB" : "fa-IR",
                          ),
                        },
                      )}
                    </p>
                    {allowedDays.length > 0 ? (
                      <div className="mt-3 max-w-md">
                        <p className="mb-1.5 text-[11px] text-slate-500">
                          {tx("روزهای کلاس این هنرجو", "This student’s class days")}
                        </p>
                        <WeekdayPicker
                          size="sm"
                          options={allowedDays}
                          value={parseDays(item.classDays)}
                          disabled={updateDays.isPending}
                          onChange={(classDays) =>
                            updateDays.mutate({
                              userId: item.user.id,
                              classDays,
                            })
                          }
                        />
                      </div>
                    ) : null}
                  </div>
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="rounded-xl text-rose-600 hover:bg-rose-50 hover:text-rose-700"
                  disabled={unenroll.isPending}
                  onClick={() => unenroll.mutate(item.user.id)}
                >
                  <Trash2 className="size-3.5" />
                  {tx("حذف از دوره", "Remove from course")}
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
