"use client";

import { useState } from "react";
import Link from "next/link";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Award, BadgeCheck, Music2, Save } from "lucide-react";

import { AvatarUpload } from "@/components/panel/AvatarUpload";
import { AuthHistorySection } from "@/components/auth/AuthHistorySection";
import { NotificationSettings } from "@/components/notifications/NotificationSettings";
import { PageHeader } from "@/components/panel/PageHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { StarRating } from "@/components/ui/star-rating";
import { StudentLevelBadge } from "@/components/ui/student-level-badge";
import { useI18n } from "@/i18n/I18nProvider";
import { useStudentSession } from "@/hooks/useStudentSession";
import { api } from "@/lib/api/client";
import { announceSaved } from "@/lib/save-feedback";
import { audienceError } from "@/lib/api/errors";
import { displayStoredText } from "@/lib/format";
import type { ProfilePayload } from "@/lib/api/types";
import {
  queryKeys,
  useProfileQuery,
} from "@/lib/api/queries";
import { saveSession } from "@/lib/auth";
import { localizedPersonName } from "@/lib/teacher-studio";
import { parseStudentLevel } from "@/lib/student-level";
import { routes } from "@/lib/routes";

function ProfileEditForm({
  student,
  loggedInAt,
}: {
  student: ProfilePayload["student"];
  loggedInAt: string;
}) {
  const { tx, locale, m } = useI18n();
  const queryClient = useQueryClient();
  const [firstName, setFirstName] = useState(student.firstName);
  const [lastName, setLastName] = useState(student.lastName);
  const [phone, setPhone] = useState(student.phone ?? "");
  const [nationalId, setNationalId] = useState(student.nationalId ?? "");
  const [address, setAddress] = useState(student.address ?? "");
  const [password, setPassword] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [formSuccess, setFormSuccess] = useState<string | null>(null);

  const save = useMutation({
    mutationFn: () =>
      api.updateProfile({
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        phone: phone.trim(),
        nationalId: nationalId.trim(),
        address: address.trim(),
        ...(password.trim() ? { password: password.trim() } : {}),
      }),
    onSuccess: async (data) => {
      setFormError(null);
      const saved = tx("اطلاعات با موفقیت ذخیره شد.", "Your details were saved.");
      setFormSuccess(saved);
      announceSaved(saved);
      setPassword("");
      saveSession({
        firstName: data.student.firstName,
        lastName: data.student.lastName,
        firstNameEn: data.student.firstNameEn ?? null,
        lastNameEn: data.student.lastNameEn ?? null,
        displayName: data.student.displayName,
        loggedInAt,
        studentCode: data.student.studentCode,
        audience: "student",
      });
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.profile }),
        queryClient.invalidateQueries({ queryKey: queryKeys.dashboard }),
      ]);
    },
    onError: (err) => {
      setFormSuccess(null);
      setFormError(
        audienceError(
          err,
          tx("ذخیره اطلاعات انجام نشد.", "Couldn’t save your details."),
          locale,
        ),
      );
    },
  });

  return (
    <section className="surface-panel overflow-hidden">
      <div className="border-b border-border px-5 py-4 sm:px-6">
        <h3 className="text-base font-bold">{tx("ویرایش اطلاعات", "Edit details")}</h3>
        <p className="mt-1 text-xs text-muted-foreground">
          {tx(
            "نام و در صورت نیاز رمز عبور خود را به‌روز کنید",
            "Update your name and, if you want, your password",
          )}
        </p>
      </div>
      <form
        className="space-y-4 p-5 sm:p-6"
        onSubmit={(e) => {
          e.preventDefault();
          setFormSuccess(null);
          setFormError(null);
          save.mutate();
        }}
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="profile-firstName">{tx("نام", "First name")}</Label>
            <Input
              id="profile-firstName"
              value={firstName}
              onChange={(e) => setFirstName(e.target.value)}
              className="rounded-xl"
              required
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="profile-lastName">{tx("نام خانوادگی", "Last name")}</Label>
            <Input
              id="profile-lastName"
              value={lastName}
              onChange={(e) => setLastName(e.target.value)}
              className="rounded-xl"
              required
            />
          </div>
          <div className="space-y-1.5">
            <Label>{tx("سطح", "Level")}</Label>
            <div className="flex h-10 items-center justify-between gap-2 rounded-xl border border-input bg-muted/40 px-3">
              <StudentLevelBadge level={student.level} />
              <Link
                href={routes.path}
                className="text-[11px] font-semibold text-brand hover:text-brand-600"
              >
                {m.nav.path}
              </Link>
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="profile-phone">{tx("شماره تلفن", "Phone number")}</Label>
            <Input
              id="profile-phone"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="rounded-xl"
              placeholder="0912…"
              dir="ltr"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="profile-nationalId">{tx("کد ملی", "National ID")}</Label>
            <Input
              id="profile-nationalId"
              value={nationalId}
              onChange={(e) => setNationalId(e.target.value)}
              className="rounded-xl"
              placeholder="001…"
              dir="ltr"
            />
          </div>
          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="profile-address">{tx("آدرس", "Address")}</Label>
            <Input
              id="profile-address"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              className="rounded-xl"
              placeholder={tx("شهر، خیابان، پلاک…", "City, street, number…")}
            />
          </div>
          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="profile-password">{tx("رمز عبور جدید", "New password")}</Label>
            <Input
              id="profile-password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="rounded-xl"
              placeholder={tx(
                "خالی بگذارید اگر نمی‌خواهید عوض شود",
                "Leave blank if you don’t want to change it",
              )}
              autoComplete="new-password"
            />
          </div>
        </div>
        {formError ? (
          <p className="text-sm text-destructive">{formError}</p>
        ) : null}
        {formSuccess ? (
          <p className="text-sm text-emerald-600">{formSuccess}</p>
        ) : null}
        <Button type="submit" className="rounded-xl" disabled={save.isPending}>
          <Save className="size-4" />
          {save.isPending
            ? tx("در حال ذخیره…", "Saving…")
            : tx("ذخیره تغییرات", "Save changes")}
        </Button>
      </form>
    </section>
  );
}

export function ProfilePage() {
  const { tx, digits, locale, m, fill } = useI18n();
  const queryClient = useQueryClient();
  const session = useStudentSession();
  const query = useProfileQuery();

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

  const { student, primaryCourse, achievements, courses } = query.data;
  const fullName = localizedPersonName(student, locale);
  const initial = student.firstName.charAt(0) || tx("ه", "?");

  const invalidateAvatar = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: queryKeys.profile }),
      queryClient.invalidateQueries({ queryKey: queryKeys.dashboard }),
    ]);
  };

  return (
    <div className="space-y-6 pb-4 sm:space-y-8">
      <PageHeader
        eyebrow={tx("هنرجوی اتود", "Etude student")}
        title={tx("پروفایل هنرجو", "Student profile")}
        description={fill(
          tx(
            "اطلاعات شما و دوره‌های ثبت‌شده در {academy}.",
            "Your details and the courses you are enrolled in at {academy}.",
          ),
          {
            academy: tx(
              "پنل هنرجویی آکادمی تخصصی پیانو اتود",
              "Etude Academy student panel",
            ),
          },
        )}
      />

      <section className="brand-gradient relative overflow-hidden rounded-3xl p-5 text-white shadow-lift sm:p-8">
        <div
          aria-hidden
          className="pointer-events-none absolute -right-10 top-0 h-44 w-44 rounded-full bg-white/10 blur-3xl"
        />
        <div
          aria-hidden
          className="pointer-events-none absolute -left-8 bottom-0 h-36 w-36 rounded-full bg-black/15 blur-2xl"
        />

        <div className="relative flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
            <div className="relative mx-auto sm:mx-0">
              <AvatarUpload
                avatarUrl={student.avatarUrl}
                fallbackInitial={initial}
                sizeClassName="size-20 text-3xl sm:size-24 sm:text-4xl"
                onChanged={async () => {
                  await invalidateAvatar();
                }}
              />
              <span className="pointer-events-none absolute bottom-8 -end-1 inline-flex items-center gap-1 rounded-full bg-success px-2 py-0.5 text-[10px] font-semibold text-white">
                <BadgeCheck className="size-3" />
                {tx("تاییدشده", "Verified")}
              </span>
            </div>
            <div className="text-center sm:text-start">
              <h3 className="text-2xl font-bold sm:text-3xl">{fullName}</h3>
              <p className="mt-1.5 text-sm text-white/80">
                {student.programTitle} ·{" "}
                {fill(m.level, {
                  level: digits(parseStudentLevel(student.level)),
                })}
              </p>
              <div className="mt-2 flex justify-center sm:justify-start">
                <StarRating
                  value={student.stars ?? 0}
                  readOnly
                  tone="onDark"
                />
              </div>
              <p className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-white/12 px-3 py-1 text-xs text-white/85">
                <Music2 className="size-3.5" strokeWidth={1.75} />
                {primaryCourse?.teacher ??
                  fill(
                    courses.length === 1
                      ? tx("{count} دوره", "{count} course")
                      : tx("{count} دوره", "{count} courses"),
                    { count: digits(courses.length) },
                  )}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2 sm:gap-3">
            {[
              { label: tx("حضور", "Attendance"), value: digits(student.attendanceRate) },
              { label: m.nav.sessions, value: digits(student.totalHours) },
              { label: tx("دوره", "Course"), value: digits(student.activeCoursesCount) },
            ].map((item) => (
              <div
                key={item.label}
                className="rounded-2xl bg-white/10 px-3 py-3 text-center backdrop-blur-sm"
              >
                <p className="text-[11px] text-white/65">{item.label}</p>
                <p className="mt-1 font-sans text-lg font-bold tabular-nums sm:text-xl">
                  {item.value}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <ProfileEditForm
        key={`${student.id}-${student.displayName}-${student.level}`}
        student={student}
        loggedInAt={session.loggedInAt}
      />

      <NotificationSettings />

      <section className="surface-panel overflow-hidden">
        <div className="border-b border-border px-5 py-4 sm:px-6">
          <h3 className="text-base font-bold">{tx("مسیر یادگیری", "Learning path")}</h3>
          <p className="mt-1 text-xs text-muted-foreground">
            {fill(
              tx(
                "وضعیت فعلی شما در دوره‌های {academy}",
                "Where you are in {academy} courses",
              ),
              {
                academy: tx(
                  "پنل هنرجویی آکادمی تخصصی پیانو اتود",
                  "the Etude Academy student panel",
                ),
              },
            )}
          </p>
        </div>
        <dl className="grid sm:grid-cols-2">
          {[
            { label: tx("دوره فعال", "Active course"), value: student.programTitle },
            {
              label: tx("مدرس", "Teacher"),
              value: primaryCourse?.teacher ?? "—",
            },
            {
              label: tx("سطح", "Level"),
              value: fill(m.level, {
                level: digits(parseStudentLevel(student.level)),
              }),
            },
          ].map((field) => (
            <div
              key={field.label}
              className="flex items-center justify-between gap-3 border-b border-border px-5 py-3.5 last:border-b-0 sm:px-6 sm:odd:border-e"
            >
              <dt className="text-xs text-muted-foreground">{field.label}</dt>
              <dd className="text-sm font-semibold text-navy">{field.value}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section className="surface-panel p-5 sm:p-6">
        <div className="mb-4 flex items-center gap-2">
          <span className="flex size-9 items-center justify-center rounded-xl bg-brand-50 text-brand">
            <Award className="size-4" strokeWidth={1.75} />
          </span>
          <div>
            <h3 className="text-base font-bold">
              {tx("دستاوردهای اخیر", "Recent achievements")}
            </h3>
            <p className="text-xs text-muted-foreground">
              {tx("نشان‌های پیشرفت در مسیر موسیقی", "Progress marks along the music path")}
            </p>
          </div>
        </div>
        <div className="grid gap-3 sm:grid-cols-3">
          {achievements.map((item) => (
            <div
              key={item.id}
              className="rounded-2xl border border-brand-100 bg-linear-to-b from-brand-50/80 to-white p-4"
            >
              <p className="text-sm font-bold text-navy">
                {displayStoredText(item.title, locale)}
              </p>
              <p className="mt-1.5 text-xs leading-6 text-muted-foreground">
                {displayStoredText(item.desc, locale)}
              </p>
            </div>
          ))}
        </div>
      </section>

      <AuthHistorySection
        idleHint={tx(
          "ورود هنرجو تا ۳۰ روز بدون فعالیت حفظ می‌شود.",
          "Student sign-in stays active for 30 days without activity.",
        )}
      />
    </div>
  );
}
