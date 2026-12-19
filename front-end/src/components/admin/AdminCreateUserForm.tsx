"use client";

import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Plus, X } from "lucide-react";

import { StudentLevelSelect } from "@/components/admin/StudentLevelSelect";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { adminApi } from "@/lib/api/admin-client";
import {
  adminQueryKeys,
  useAdminCoursesQuery,
} from "@/lib/api/admin-queries";
import {
  AdminClassDaysField,
  courseAllowedDays,
  resolvedEnrollDays,
} from "@/components/admin/AdminClassDaysField";
import { useI18n } from "@/i18n/I18nProvider";
import { audienceError } from "@/lib/api/errors";
import { announceSaved } from "@/lib/save-feedback";
import { useSyncedEnglishName } from "@/lib/use-synced-english-name";
import { cn } from "@/lib/utils";

type AdminCreateUserFormProps = {
  onClose: () => void;
};

export function AdminCreateUserForm({ onClose }: AdminCreateUserFormProps) {
  const { tx, m, locale } = useI18n();
  const queryClient = useQueryClient();
  const coursesQuery = useAdminCoursesQuery({ limit: 100 });
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const firstNameEnField = useSyncedEnglishName();
  const lastNameEnField = useSyncedEnglishName();
  const firstNameEn = firstNameEnField.english;
  const lastNameEn = lastNameEnField.english;
  const [nationalId, setNationalId] = useState("");
  const [level, setLevel] = useState("1");
  const [courseSlugs, setCourseSlugs] = useState<string[]>([]);
  const [courseDays, setCourseDays] = useState<Record<string, string[]>>({});
  const [error, setError] = useState<string | null>(null);
  const courses = coursesQuery.data?.courses ?? [];

  const toggleCourse = (slug: string) => {
    const course = courses.find((item) => item.slug === slug);
    const allowed = course ? courseAllowedDays(course) : [];
    setCourseSlugs((current) => {
      if (current.includes(slug)) {
        setCourseDays((days) => {
          const next = { ...days };
          delete next[slug];
          return next;
        });
        return current.filter((item) => item !== slug);
      }
      setCourseDays((days) => ({
        ...days,
        [slug]: allowed.length === 1 ? allowed : [],
      }));
      return [...current, slug];
    });
  };

  const create = useMutation({
    mutationFn: async () => {
      const user = await adminApi.createStudent({
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        firstNameEn: firstNameEn.trim(),
        lastNameEn: lastNameEn.trim(),
        nationalId: nationalId.trim(),
        level,
      });
      for (const slug of courseSlugs) {
        const course = courses.find((item) => item.slug === slug);
        const classDays = resolvedEnrollDays(
          course ? courseAllowedDays(course) : [],
          courseDays[slug] ?? [],
        );
        await adminApi.enrollUser(user.id, slug, classDays);
      }
      return user;
    },
    onSuccess: async () => {
      announceSaved(tx("هنرجو ثبت شد.", "Student saved."));
      await queryClient.invalidateQueries({ queryKey: ["admin", "users"] });
      await queryClient.invalidateQueries({ queryKey: ["admin", "courses"] });
      await queryClient.invalidateQueries({ queryKey: adminQueryKeys.stats });
      onClose();
    },
    onError: (err) => {
      setError(
        audienceError(err, tx("ثبت هنرجو انجام نشد.", "Couldn’t save the student."), locale),
      );
    },
  });

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const missing = courseSlugs.find((slug) => {
      const course = courses.find((item) => item.slug === slug);
      return (
        resolvedEnrollDays(
          course ? courseAllowedDays(course) : [],
          courseDays[slug] ?? [],
        ).length === 0
      );
    });
    if (missing) {
      setError(
        tx(
          "برای هر دوره، روز کلاس این هنرجو را انتخاب کنید.",
          "Choose this student’s class day for each course.",
        ),
      );
      return;
    }
    create.mutate();
  };

  return (
    <Card className="rounded-2xl border-brand/20 bg-brand/5 p-5 shadow-sm">
      <div className="mb-4 flex items-center justify-between">
        <h3 className="text-sm font-bold text-slate-900">
          {tx("هنرجوی جدید", "New student")}
        </h3>
        <Button
          type="button"
          size="icon"
          variant="ghost"
          className="size-8 rounded-xl"
          onClick={onClose}
        >
          <X className="size-4" />
        </Button>
      </div>

      <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="create-firstName">{tx("نام فارسی", "Persian first name")}</Label>
          <Input
            id="create-firstName"
            value={firstName}
            onChange={(e) => {
              const value = e.target.value;
              setFirstName(value);
              firstNameEnField.onPersianChange(value);
            }}
            className="rounded-xl bg-white"
            required
            minLength={2}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="create-lastName">
            {tx("نام خانوادگی فارسی", "Persian last name")}
          </Label>
          <Input
            id="create-lastName"
            value={lastName}
            onChange={(e) => {
              const value = e.target.value;
              setLastName(value);
              lastNameEnField.onPersianChange(value);
            }}
            className="rounded-xl bg-white"
            required
            minLength={2}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="create-firstNameEn">
            {tx("نام انگلیسی", "English first name")}
          </Label>
          <Input
            id="create-firstNameEn"
            dir="ltr"
            value={firstNameEn}
            onChange={(e) =>
              firstNameEnField.onEnglishChange(e.target.value, firstName)
            }
            className="rounded-xl bg-white text-left"
            placeholder="Ava"
            autoCapitalize="words"
            pattern="[A-Za-z]+([ '\-][A-Za-z]+)*"
            title={tx("فقط حروف انگلیسی", "Latin letters only")}
            required
            minLength={2}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="create-lastNameEn">
            {tx("نام خانوادگی انگلیسی", "English last name")}
          </Label>
          <Input
            id="create-lastNameEn"
            dir="ltr"
            value={lastNameEn}
            onChange={(e) =>
              lastNameEnField.onEnglishChange(e.target.value, lastName)
            }
            className="rounded-xl bg-white text-left"
            placeholder="Mohammadi"
            autoCapitalize="words"
            pattern="[A-Za-z]+([ '\-][A-Za-z]+)*"
            title={tx("فقط حروف انگلیسی", "Latin letters only")}
            required
            minLength={2}
          />
        </div>
        <p className="text-xs text-slate-500 sm:col-span-2">
          {tx(
            "با نوشتن نام فارسی، املای انگلیسی همان لحظه پر می‌شود. اگر لازم بود می‌توانید اصلاحش کنید.",
            "The English spelling fills in as you type the Persian name. You can correct it if needed.",
          )}
        </p>
        <div className="space-y-1.5">
          <Label htmlFor="create-nationalId">{tx("کد ملی", "National ID")}</Label>
          <Input
            id="create-nationalId"
            inputMode="numeric"
            dir="ltr"
            value={nationalId}
            onChange={(e) => setNationalId(e.target.value)}
            className="rounded-xl bg-white text-left"
            placeholder={tx("نام کاربری و رمز ورود", "Username and password")}
            required
            minLength={8}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="create-level">{tx("سطح هنرجو", "Student level")}</Label>
          <StudentLevelSelect
            id="create-level"
            value={level}
            onValueChange={setLevel}
          />
        </div>

        {courses.length > 0 ? (
          <div className="space-y-2 sm:col-span-2">
            <Label>{tx("دوره‌های شروع", "Starting courses")}</Label>
            <p className="text-xs text-slate-500">
              {tx(
                "دوره را انتخاب کنید و اگر چند روزه است، روز کلاس این هنرجو را مشخص کنید.",
                "Choose a course, and if it meets on several days, pick this student’s day.",
              )}
            </p>
            <div className="grid gap-2 sm:grid-cols-2">
              {courses.map((course) => {
                const checked = courseSlugs.includes(course.slug);
                const allowedDays = courseAllowedDays(course);
                return (
                  <div
                    key={course.id}
                    className={cn(
                      "space-y-2 rounded-xl border px-3 py-2 text-start transition",
                      checked
                        ? "border-brand bg-brand/5 text-slate-900"
                        : "border-slate-200 bg-white text-slate-700",
                    )}
                  >
                    <button
                      type="button"
                      onClick={() => toggleCourse(course.slug)}
                      className="w-full text-start"
                    >
                      <p className="text-sm font-semibold">{course.title}</p>
                      <p className="mt-0.5 text-[11px] text-slate-500">
                        {course.teacher} · {course.instrument}
                      </p>
                    </button>
                    {checked ? (
                      <AdminClassDaysField
                        allowedDays={allowedDays}
                        value={courseDays[course.slug] ?? []}
                        disabled={create.isPending}
                        onChange={(classDays) =>
                          setCourseDays((current) => ({
                            ...current,
                            [course.slug]: classDays,
                          }))
                        }
                      />
                    ) : null}
                  </div>
                );
              })}
            </div>
          </div>
        ) : null}

        <div className="flex flex-wrap gap-2 sm:col-span-2">
          <Button
            type="submit"
            className="rounded-xl"
            disabled={create.isPending}
          >
            <Plus className="size-4" />
            {create.isPending
              ? tx("در حال ثبت…", "Saving…")
              : tx("ثبت هنرجو", "Save student")}
          </Button>
          <Button
            type="button"
            variant="outline"
            className="rounded-xl"
            onClick={onClose}
          >
            {m.action.cancel}
          </Button>
        </div>
      </form>

      {error ? <p className="mt-3 text-sm text-rose-600">{error}</p> : null}
    </Card>
  );
}
