"use client";

import Link from "next/link";

import { AdminCourseStudentsPanel } from "@/components/admin/AdminCourseStudentsPanel";
import { AdminPageHeader } from "@/components/admin/AdminPageHeader";
import { CourseSessionsPanel } from "@/components/admin/course/CourseSessionsPanel";
import { CourseTipsPanel } from "@/components/admin/course/CourseTipsPanel";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useAdminCourseQuery } from "@/lib/api/admin-queries";
import { useI18n } from "@/i18n/I18nProvider";
import { audienceError } from "@/lib/api/errors";
import { displayWeekday } from "@/lib/format";
import { adminRoutes } from "@/lib/routes";

export function AdminCourseDetailPage({ courseSlug }: { courseSlug: string }) {
  const { tx, digits, locale, dir, fill } = useI18n();
  const courseQuery = useAdminCourseQuery(courseSlug);

  if (courseQuery.isPending) {
    return <Skeleton className="h-96 rounded-2xl" />;
  }

  if (courseQuery.isError || !courseQuery.data) {
    return (
      <Card className="rounded-2xl border-rose-200 bg-rose-50">
        <CardContent className="p-8 text-center text-sm text-rose-700">
          {audienceError(
            courseQuery.error,
            tx("دوره یافت نشد.", "Course not found."),
            locale,
          )}
        </CardContent>
      </Card>
    );
  }

  const course = courseQuery.data;

  return (
    <div className="space-y-6 text-start">
      <AdminPageHeader
        backHref={adminRoutes.courses}
        backLabel={tx("بازگشت به دوره‌ها", "Back to courses")}
        title={course.title}
        description={course.subtitle}
        actions={
          <Button asChild variant="outline" className="rounded-xl">
            <Link href={adminRoutes.courseEdit(course.slug)}>
              {tx("ویرایش مشخصات", "Edit details")}
            </Link>
          </Button>
        }
      />

      <div className="flex flex-wrap justify-start gap-2">
        <Badge className="rounded-lg bg-brand/10 text-brand hover:bg-brand/10">
          {fill(tx("{count} جلسه", "{count} sessions"), {
            count: digits(course.sessionsCount),
          })}
        </Badge>
        <Badge variant="outline" className="rounded-lg">
          {fill(tx("{count} هنرجو", "{count} students"), {
            count: digits(course.enrollmentsCount),
          })}
        </Badge>
        <Badge variant="secondary" className="rounded-lg">
          {course.teacher}
        </Badge>
        {course.day ? (
          <Badge variant="outline" className="rounded-lg">
            {displayWeekday(course.day, locale)} · {course.timeShort}
          </Badge>
        ) : null}
      </div>

      <Tabs defaultValue="sessions" dir={dir}>
        <TabsList className="grid w-full grid-cols-2 sm:grid-cols-4">
          <TabsTrigger value="sessions">{tx("جلسات", "Sessions")}</TabsTrigger>
          <TabsTrigger value="students">{tx("هنرجویان", "Students")}</TabsTrigger>
          <TabsTrigger value="tips">{tx("نکات تمرین", "Practice tips")}</TabsTrigger>
          <TabsTrigger value="settings">{tx("تنظیمات", "Settings")}</TabsTrigger>
        </TabsList>

        <TabsContent value="sessions">
          <CourseSessionsPanel
            courseId={course.id}
            courseSlug={course.slug}
            courseTimeShort={course.timeShort}
            sessions={course.sessions}
          />
        </TabsContent>
        <TabsContent value="students">
          <AdminCourseStudentsPanel
            courseSlug={course.slug}
            courseDays={course.days ?? []}
            courseDay={course.day}
            enrollments={course.enrollments ?? []}
          />
        </TabsContent>
        <TabsContent value="tips">
          <CourseTipsPanel courseId={course.id} />
        </TabsContent>
        <TabsContent value="settings">
          <Card className="rounded-2xl border-slate-200 shadow-sm">
            <CardContent className="space-y-2 p-5 text-sm text-slate-600">
              <p>
                {tx("وضعیت:", "Status:")}{" "}
                {course.isActive ? tx("فعال", "Active") : tx("غیرفعال", "Inactive")}
              </p>
              <p>
                {tx("اسلاگ:", "Slug:")}{" "}
                <span className="font-mono" dir="ltr">
                  {course.slug}
                </span>
              </p>
              <p className="text-xs text-slate-400">
                {tx(
                  "برای ویرایش کامل مشخصات از دکمه «ویرایش مشخصات» استفاده کنید.",
                  "Use Edit details to change the full course profile.",
                )}
              </p>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
