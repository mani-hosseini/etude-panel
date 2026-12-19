"use client";

import { useEffect, useMemo, useState } from "react";
import {
  BellRing,
  CalendarClock,
  MousePointerClick,
  Smartphone,
} from "lucide-react";

import { AdminPageHeader } from "@/components/admin/AdminPageHeader";
import { AdminNotificationOps } from "@/components/admin/notifications/AdminNotificationOps";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  JalaliDateTimeField,
  tehranLocalToIso,
} from "@/components/ui/jalali-datetime-field";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { useI18n } from "@/i18n/I18nProvider";
import { useAdminCoursesQuery, useAdminUsersQuery } from "@/lib/api/admin-queries";
import { tehranPartsFromEpoch } from "@/lib/calendar/clock";
import { formatJalali } from "@/lib/jalali";
import {
  getAdminNotificationHistory,
  getAdminNotificationOverview,
  sendAdminNotification,
  type AdminNotificationCampaign,
  type AdminNotificationOverview,
} from "@/lib/pwa/push";

const AUDIENCES = [
  { id: "USER", fa: "یک هنرجو", en: "One student" },
  { id: "TEACHER_STUDENTS", fa: "هنرجویان یک استاد", en: "A teacher’s students" },
  { id: "COURSE", fa: "یک دوره یا کلاس", en: "One course or class" },
  { id: "STUDENTS", fa: "اطلاعیه عمومی هنرجویان", en: "All students" },
  { id: "ALL", fa: "اطلاعیه عمومی همه", en: "Everyone" },
] as const;

const AUDIENCE_LABEL: Record<string, { fa: string; en: string }> = {
  USER: { fa: "یک هنرجو", en: "One student" },
  TEACHER_STUDENTS: { fa: "هنرجویان یک استاد", en: "Teacher students" },
  COURSE: { fa: "دوره یا کلاس", en: "Course or class" },
  STUDENTS: { fa: "همه هنرجویان", en: "All students" },
  TEACHERS: { fa: "اساتید", en: "Teachers" },
  ADMINS: { fa: "مدیران", en: "Admins" },
  ALL: { fa: "همه کاربران", en: "Everyone" },
};

const STATUS_LABEL: Record<string, { fa: string; en: string }> = {
  SCHEDULED: { fa: "زمان‌بندی‌شده", en: "Scheduled" },
  SENT: { fa: "ارسال‌شده", en: "Sent" },
  PARTIAL: { fa: "ارسال ناقص", en: "Partial" },
  FAILED: { fa: "ناموفق", en: "Failed" },
};

function statusVariant(status: string) {
  if (status === "SENT") return "success" as const;
  if (status === "SCHEDULED") return "default" as const;
  if (status === "PARTIAL") return "warning" as const;
  if (status === "FAILED") return "outline" as const;
  return "secondary" as const;
}

export function AdminNotificationsPage() {
  const { tx, digits, locale } = useI18n();
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [url, setUrl] = useState("/dashboard");
  const [audience, setAudience] =
    useState<(typeof AUDIENCES)[number]["id"]>("STUDENTS");
  const [userId, setUserId] = useState("");
  const [teacherId, setTeacherId] = useState("");
  const [courseId, setCourseId] = useState("");
  const [scheduleDate, setScheduleDate] = useState("");
  const [scheduleTime, setScheduleTime] = useState("");
  const [search, setSearch] = useState("");
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");
  const [overview, setOverview] = useState<AdminNotificationOverview | null>(null);
  const [history, setHistory] = useState<AdminNotificationCampaign[]>([]);

  const students = useAdminUsersQuery({
    page: 1,
    limit: 20,
    role: "STUDENT",
    search: search || undefined,
    isActive: true,
  });
  const teachers = useAdminUsersQuery({
    page: 1,
    limit: 50,
    role: "TEACHER",
    isActive: true,
  });
  const courses = useAdminCoursesQuery({ page: 1, limit: 50, isActive: true });

  const studentOptions = useMemo(
    () => students.data?.users ?? [],
    [students.data],
  );

  const formatWhen = (value: string | null) => {
    if (!value) return "—";
    const parts = tehranPartsFromEpoch(new Date(value).getTime());
    return `${formatJalali(parts.date, "—", locale)} · ${digits(parts.time.slice(0, 5))}`;
  };

  const reload = async () => {
    try {
      const [nextOverview, nextHistory] = await Promise.all([
        getAdminNotificationOverview(),
        getAdminNotificationHistory(),
      ]);
      setOverview(nextOverview);
      setHistory(nextHistory.campaigns ?? []);
    } catch {
      setOverview(null);
      setHistory([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let cancelled = false;
    void Promise.all([
      getAdminNotificationOverview(),
      getAdminNotificationHistory(),
    ])
      .then(([nextOverview, nextHistory]) => {
        if (cancelled) return;
        setOverview(nextOverview);
        setHistory(nextHistory.campaigns ?? []);
      })
      .catch(() => {
        if (cancelled) return;
        setOverview(null);
        setHistory([]);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const isPublicAudience = audience === "STUDENTS" || audience === "ALL";

  const submit = async (confirmPublic = false) => {
    if (scheduleDate && !scheduleTime) {
      setMessage(tx("ساعت ارسال را هم انتخاب کنید.", "Choose a send time too."));
      return;
    }
    if (isPublicAudience && !confirmPublic) {
      setConfirmOpen(true);
      return;
    }
    setBusy(true);
    setMessage("");
    try {
      const result = await sendAdminNotification({
        title,
        body,
        url: url.trim() || undefined,
        audience,
        userId: audience === "USER" ? userId : undefined,
        teacherId: audience === "TEACHER_STUDENTS" ? teacherId : undefined,
        courseId: audience === "COURSE" ? courseId : undefined,
        scheduledAt:
          scheduleDate && scheduleTime
            ? tehranLocalToIso(scheduleDate, scheduleTime)
            : undefined,
        confirmPublic: isPublicAudience ? true : undefined,
      });
      setMessage(
        result.scheduled
          ? tx("ارسال زمان‌بندی شد.", "The send is scheduled.")
          : tx(
              `برای ${result.recipients} نفر ثبت شد. پوش ارسال‌شده: ${result.pushed}`,
              `Saved for ${result.recipients} people. Push sent: ${result.pushed}`,
            ),
      );
      setScheduleDate("");
      setScheduleTime("");
      await reload();
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : tx("ارسال انجام نشد.", "Could not send."),
      );
    } finally {
      setBusy(false);
    }
  };

  const stats = [
    {
      label: tx("کاربران دارای اشتراک", "Users with a subscription"),
      value: overview
        ? digits(overview.activeUsers ?? overview.activeDevices)
        : "—",
      icon: Smartphone,
    },
    {
      label: tx("کل اعلان‌ها", "Total alerts"),
      value: overview ? digits(overview.totalNotifications) : "—",
      icon: BellRing,
    },
    {
      label: tx("نرخ خوانده شدن", "Read rate"),
      value: overview ? `${digits(overview.readRate)}٪` : "—",
      icon: CalendarClock,
    },
    {
      label: tx("نرخ کلیک", "Click rate"),
      value: overview ? `${digits(overview.clickRate)}٪` : "—",
      icon: MousePointerClick,
    },
  ];

  return (
    <div className="space-y-5">
      <AdminPageHeader
        eyebrow={tx("اعلان‌ها", "Notifications")}
        title={tx("مدیریت اعلان‌ها", "Notification management")}
        description={tx(
          "اعلان را برای هنرجو، کلاس یا کل آموزشگاه بفرستید یا با تقویم شمسی زمان‌بندی کنید.",
          "Send or schedule an alert with the Jalali calendar for a student, class, or the academy.",
        )}
      />

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {loading
          ? Array.from({ length: 4 }).map((_, index) => (
              <Skeleton key={index} className="h-28 rounded-2xl" />
            ))
          : stats.map((card) => {
              const Icon = card.icon;
              return (
                <Card key={card.label} className="p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-xs text-muted-foreground">{card.label}</p>
                      <p className="mt-2 text-2xl font-bold text-slate-900">
                        {card.value}
                      </p>
                    </div>
                    <span className="flex size-10 items-center justify-center rounded-2xl bg-brand-50 text-brand">
                      <Icon className="size-4" />
                    </span>
                  </div>
                </Card>
              );
            })}
      </div>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)]">
        <Card>
          <CardHeader>
            <CardTitle>{tx("ارسال اعلان", "Send notification")}</CardTitle>
            <CardDescription>
              {tx(
                "عنوان، مخاطب و در صورت نیاز تاریخ و ساعت تهران را مشخص کنید.",
                "Set the title, audience, and Tehran date and time if needed.",
              )}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4 pt-4">
            <div className="space-y-1.5">
              <Label htmlFor="notify-title">{tx("عنوان", "Title")}</Label>
              <Input
                id="notify-title"
                value={title}
                onChange={(event) => setTitle(event.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="notify-body">{tx("متن", "Message")}</Label>
              <Textarea
                id="notify-body"
                value={body}
                onChange={(event) => setBody(event.target.value)}
                rows={4}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="notify-url">{tx("لینک", "Link")}</Label>
              <Input
                id="notify-url"
                value={url}
                onChange={(event) => setUrl(event.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label>{tx("مخاطب", "Audience")}</Label>
              <Select
                value={audience}
                onValueChange={(value) =>
                  setAudience(value as (typeof AUDIENCES)[number]["id"])
                }
              >
                <SelectTrigger className="h-12 rounded-xl px-4">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {AUDIENCES.map((item) => (
                    <SelectItem key={item.id} value={item.id}>
                      {tx(item.fa, item.en)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            {audience === "USER" ? (
              <div className="space-y-2">
                <Input
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder={tx("جستجوی هنرجو", "Search students")}
                />
                <Select value={userId || undefined} onValueChange={setUserId}>
                  <SelectTrigger className="h-12 rounded-xl px-4">
                    <SelectValue
                      placeholder={tx("هنرجو را انتخاب کنید", "Choose a student")}
                    />
                  </SelectTrigger>
                  <SelectContent>
                    {studentOptions.map((user) => (
                      <SelectItem key={user.id} value={user.id}>
                        {user.displayName}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            ) : null}
            {audience === "TEACHER_STUDENTS" ? (
              <Select
                value={teacherId || undefined}
                onValueChange={setTeacherId}
              >
                <SelectTrigger className="h-12 rounded-xl px-4">
                  <SelectValue
                    placeholder={tx("استاد را انتخاب کنید", "Choose a teacher")}
                  />
                </SelectTrigger>
                <SelectContent>
                  {(teachers.data?.users ?? []).map((user) => (
                    <SelectItem key={user.id} value={user.id}>
                      {user.displayName}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            ) : null}
            {audience === "COURSE" ? (
              <Select value={courseId || undefined} onValueChange={setCourseId}>
                <SelectTrigger className="h-12 rounded-xl px-4">
                  <SelectValue
                    placeholder={tx("دوره را انتخاب کنید", "Choose a course")}
                  />
                </SelectTrigger>
                <SelectContent>
                  {(courses.data?.courses ?? []).map((course) => (
                    <SelectItem key={course.id} value={course.id}>
                      {course.title}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            ) : null}
            <div className="space-y-1.5">
              <Label>{tx("زمان‌بندی ارسال", "Schedule send")}</Label>
              <JalaliDateTimeField
                date={scheduleDate}
                time={scheduleTime}
                onDateChange={(next) => {
                  setScheduleDate(next);
                  if (!next) setScheduleTime("");
                }}
                onTimeChange={setScheduleTime}
              />
              <p className="text-xs text-muted-foreground">
                {tx(
                  "تاریخ شمسی و ساعت به وقت تهران است؛ همان تقویم صفحه تقویم.",
                  "The Jalali date and time follow Tehran, matching the calendar page.",
                )}
              </p>
              {scheduleDate ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="px-0"
                  onClick={() => {
                    setScheduleDate("");
                    setScheduleTime("");
                  }}
                >
                  {tx("ارسال فوری، بدون زمان‌بندی", "Send now, without scheduling")}
                </Button>
              ) : null}
            </div>
            <Button
              type="button"
              className="w-full"
              disabled={busy || title.trim().length < 2 || body.trim().length < 2}
              onClick={() => void submit()}
            >
              {busy ? tx("در حال ارسال…", "Sending…") : tx("ارسال", "Send")}
            </Button>
            {message ? (
              <p className="text-sm text-muted-foreground">{message}</p>
            ) : null}
          </CardContent>
        </Card>

        <div className="space-y-5">
          <Card>
            <CardHeader>
              <CardTitle>{tx("تاریخچه ارسال", "Send history")}</CardTitle>
              <CardDescription>
                {tx(
                  "آخرین ارسال‌ها با وضعیت و تعداد گیرنده.",
                  "Latest sends with status and recipient count.",
                )}
              </CardDescription>
            </CardHeader>
            <CardContent className="pt-4">
              {loading ? (
                <div className="space-y-3">
                  <Skeleton className="h-16 rounded-2xl" />
                  <Skeleton className="h-16 rounded-2xl" />
                </div>
              ) : history.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  {tx("هنوز ارسالی ثبت نشده است.", "No sends yet.")}
                </p>
              ) : (
                <ul className="space-y-3">
                  {history.map((item) => (
                    <li
                      key={item.id}
                      className="rounded-2xl border border-slate-100 bg-slate-50/80 px-3 py-3"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-sm font-semibold text-slate-900">
                          {item.title}
                        </p>
                        <Badge variant={statusVariant(item.status)}>
                          {tx(
                            STATUS_LABEL[item.status]?.fa ?? item.status,
                            STATUS_LABEL[item.status]?.en ?? item.status,
                          )}
                        </Badge>
                      </div>
                      <p className="mt-1 text-xs text-muted-foreground">
                        {tx(
                          AUDIENCE_LABEL[item.audience]?.fa ?? item.audience,
                          AUDIENCE_LABEL[item.audience]?.en ?? item.audience,
                        )}{" "}
                        · {digits(item.recipientCount)} {tx("گیرنده", "recipients")}
                      </p>
                      <p className="mt-1 text-xs text-muted-foreground">
                        {formatWhen(item.sentAt ?? item.scheduledAt ?? item.createdAt)}
                      </p>
                      {item.error ? (
                        <p className="mt-1 text-xs text-rose-600">{item.error}</p>
                      ) : null}
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>{tx("خطاهای ارسال", "Send errors")}</CardTitle>
            </CardHeader>
            <CardContent className="pt-4">
              {(overview?.errors.length ?? 0) === 0 ? (
                <p className="text-sm text-muted-foreground">
                  {tx("خطای بازی ثبت نشده است.", "No open send errors.")}
                </p>
              ) : (
                <ul className="space-y-3">
                  {overview?.errors.map((item) => (
                    <li
                      key={item.id}
                      className="rounded-2xl border border-rose-100 bg-rose-50 px-3 py-3"
                    >
                      <p className="text-sm font-semibold text-slate-900">
                        {item.title}
                      </p>
                      <p className="mt-1 text-xs text-muted-foreground">
                        {item.userName}
                      </p>
                      <p className="mt-1 text-xs text-rose-700">{item.error}</p>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      <AdminNotificationOps />

      <AlertDialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {tx("تأیید ارسال عمومی", "Confirm public send")}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {tx(
                "این اعلان برای گروه بزرگی از کاربران ارسال می‌شود. اگر مطمئن هستید ادامه دهید.",
                "This alert will go to a large group of users. Continue only if you are sure.",
              )}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{tx("انصراف", "Cancel")}</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                setConfirmOpen(false);
                void submit(true);
              }}
            >
              {tx("تأیید و ارسال", "Confirm and send")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
