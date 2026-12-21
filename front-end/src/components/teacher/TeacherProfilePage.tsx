"use client";

import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";

import { AuthHistorySection } from "@/components/auth/AuthHistorySection";
import { PageHeader } from "@/components/panel/PageHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { useStudentSession } from "@/hooks/useStudentSession";
import { localizedPersonName } from "@/lib/teacher-studio";
import { useI18n } from "@/i18n/I18nProvider";
import { audienceError } from "@/lib/api/errors";
import { studioApi } from "@/lib/api/studio";
import {
  studioKeys,
  useStudioOverviewQuery,
  useStudioProfileQuery,
} from "@/lib/api/studio-queries";
import { displayWeekday } from "@/lib/format";
import { announceSaved } from "@/lib/save-feedback";

export function TeacherProfilePage() {
  const session = useStudentSession();
  const profileQuery = useStudioProfileQuery();
  const overview = useStudioOverviewQuery();
  const queryClient = useQueryClient();
  const { tx, digits, locale, m } = useI18n();
  const [form, setForm] = useState({
    title: "",
    instrument: "",
    room: "",
    bio: "",
    phone: "",
  });
  const [saved, setSaved] = useState(false);
  const [hydratedProfile, setHydratedProfile] = useState(false);
  const savedLabel = tx("پروفایل ذخیره شد.", "Profile saved.");

  if (profileQuery.data && !hydratedProfile) {
    const profile = profileQuery.data;
    setHydratedProfile(true);
    setForm({
      title: profile.title ?? "",
      instrument: profile.instrument ?? "",
      room: profile.room ?? "",
      bio: profile.bio ?? "",
      phone: profile.phone ?? "",
    });
  }

  const save = useMutation({
    mutationFn: () => studioApi.updateProfile(form),
    onSuccess: async () => {
      setSaved(true);
      announceSaved(savedLabel);
      window.setTimeout(() => setSaved(false), 2200);
      await queryClient.invalidateQueries({ queryKey: studioKeys.profile });
      await queryClient.invalidateQueries({ queryKey: studioKeys.overview });
    },
  });

  if (profileQuery.isPending) {
    return <Skeleton className="h-80 rounded-2xl" />;
  }

  if (profileQuery.isError || !profileQuery.data) {
    return (
      <div className="rounded-2xl border border-rose-200 bg-rose-50 p-8 text-center text-sm text-rose-700">
        {audienceError(
          profileQuery.error,
          tx("پروفایل استاد در دسترس نیست.", "The teacher profile is unavailable."),
          locale,
        )}
      </div>
    );
  }

  const profile = profileQuery.data;
  const classes = overview.data?.classes ?? [];
  const since = profile.since
    ? new Date(profile.since).toLocaleDateString(
        locale === "en" ? "en-GB" : "fa-IR",
      )
    : "—";

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={tx("حساب استاد", "Teacher account")}
        title={m.nav.profile}
        description={tx(
          "این اطلاعات روی سرور ذخیره می‌شود.",
          "This information is saved on the server.",
        )}
      />

      <section className="overflow-hidden rounded-2xl border border-border bg-card">
        <div className="bg-navy px-5 py-8 text-white sm:px-7">
          <p className="text-[11px] tracking-wide text-brand-300">
            {profile.title || m.teacher}
          </p>
          <h3 className="mt-1 text-2xl font-semibold" dir="auto">
            {localizedPersonName(session, locale)}
          </h3>
          <p className="mt-2 max-w-xl text-sm leading-7 text-white/65">
            {profile.bio ||
              tx("معرفی هنوز ثبت نشده است.", "No introduction has been saved yet.")}
          </p>
        </div>
        <dl className="grid gap-px bg-border sm:grid-cols-2">
          <Row label={tx("ساز", "Instrument")} value={profile.instrument || "—"} />
          <Row label={tx("اتاق ثابت", "Home room")} value={profile.room || "—"} />
          <Row
            label={tx("شروع همکاری", "Started")}
            value={locale === "en" ? since : digits(since)}
          />
          <Row
            label={tx("تعداد هنرجو", "Students")}
            value={digits(profile.studentCount)}
          />
        </dl>
      </section>

      <form
        className="space-y-4 rounded-2xl border border-border bg-card p-5"
        onSubmit={(event) => {
          event.preventDefault();
          save.mutate();
        }}
      >
        <h3 className="text-sm font-semibold text-navy">
          {tx("ویرایش پرونده", "Edit record")}
        </h3>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label={tx("عنوان", "Title")}>
            <Input
              value={form.title}
              onChange={(event) =>
                setForm((current) => ({ ...current, title: event.target.value }))
              }
            />
          </Field>
          <Field label={tx("ساز", "Instrument")}>
            <Input
              value={form.instrument}
              onChange={(event) =>
                setForm((current) => ({
                  ...current,
                  instrument: event.target.value,
                }))
              }
            />
          </Field>
          <Field label={tx("اتاق", "Room")}>
            <Input
              value={form.room}
              onChange={(event) =>
                setForm((current) => ({ ...current, room: event.target.value }))
              }
            />
          </Field>
          <Field label={tx("تلفن", "Phone")}>
            <Input
              dir="ltr"
              value={form.phone}
              onChange={(event) =>
                setForm((current) => ({ ...current, phone: event.target.value }))
              }
            />
          </Field>
        </div>
        <Field label={tx("معرفی", "Introduction")}>
          <Textarea
            className="min-h-28"
            value={form.bio}
            onChange={(event) =>
              setForm((current) => ({ ...current, bio: event.target.value }))
            }
          />
        </Field>
        <Button type="submit" disabled={save.isPending}>
          {tx("ذخیره پروفایل", "Save profile")}
        </Button>
        {saved ? <p className="text-xs text-success">{savedLabel}</p> : null}
        {save.isError ? (
          <p className="text-xs text-rose-600">
            {audienceError(
              save.error,
              tx("ذخیره پروفایل انجام نشد.", "The profile could not be saved."),
              locale,
            )}
          </p>
        ) : null}
      </form>

      <section className="rounded-2xl border border-border bg-card p-5">
        <h3 className="text-sm font-semibold text-navy">
          {tx("روزهای تدریس", "Teaching days")}
        </h3>
        <ul className="mt-3 space-y-2">
          {classes.map((item) => (
            <li
              key={item.id}
              className="flex items-center justify-between rounded-xl border border-border/80 px-3 py-2.5 text-sm"
            >
              <span className="font-medium text-navy">{item.title}</span>
              <span className="text-xs text-muted-foreground">
                {displayWeekday(item.day, locale)} {digits(item.start)}
                {item.end ? `–${digits(item.end)}` : ""}
              </span>
            </li>
          ))}
          {classes.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">
              {tx(
                "هنوز دوره‌ای به این استاد داده نشده است.",
                "No course has been assigned to this teacher yet.",
              )}
            </p>
          ) : null}
        </ul>
      </section>

      <AuthHistorySection
        idleHint={tx(
          "ورود استاد تا ۱۴ روز بدون فعالیت حفظ می‌شود.",
          "Teacher sign-in stays active for 14 days without activity.",
        )}
      />
    </div>
  );
}

function Field({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <Label className="mb-1.5 block">{label}</Label>
      {children}
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="bg-card px-5 py-4">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="mt-1 text-sm font-medium text-navy">{value}</dd>
    </div>
  );
}
