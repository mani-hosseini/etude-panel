"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ClipboardCheck, Eye, EyeOff, Save } from "lucide-react";

import { AuthHistoryList } from "@/components/auth/AuthHistoryList";
import { AdminConfirmDelete } from "@/components/admin/AdminConfirmDelete";
import { AdminPageHeader } from "@/components/admin/AdminPageHeader";
import { AdminStudentCoursesPanel } from "@/components/admin/AdminStudentCoursesPanel";
import { AdminTeacherCoursesPanel } from "@/components/admin/AdminTeacherCoursesPanel";
import { ExamGradeField } from "@/components/admin/exam/ExamGradeField";
import { ExamStatusBadge } from "@/components/exams/ExamStatusBadge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { StudentLevelBadge } from "@/components/ui/student-level-badge";
import { UserAvatar } from "@/components/ui/user-avatar";
import { StudentLevelSelect } from "@/components/admin/StudentLevelSelect";
import { announceSaved } from "@/lib/save-feedback";
import { useI18n } from "@/i18n/I18nProvider";
import {
  alternatePersonName,
  localizedPersonName,
} from "@/lib/teacher-studio";
import { Skeleton } from "@/components/ui/skeleton";
import { adminApi } from "@/lib/api/admin-client";
import {
  adminQueryKeys,
  useAdminAuthHistoryQuery,
  useAdminExamsQuery,
  useAdminUserQuery,
} from "@/lib/api/admin-queries";
import { audienceError } from "@/lib/api/errors";
import { useSyncedEnglishName } from "@/lib/use-synced-english-name";
import { parseStudentLevel } from "@/lib/student-level";
import { toFa } from "@/lib/format";
import { adminRoutes } from "@/lib/routes";

type AdminUserDetailPageProps = {
  userId: string;
};

const USER_EXAMS_PARAMS = { limit: 100 } as const;

function AdminUserEditForm({
  user,
  onSaved,
}: {
  user: NonNullable<ReturnType<typeof useAdminUserQuery>["data"]>;
  onSaved: () => Promise<void>;
}) {
  const [firstName, setFirstName] = useState(user.firstName);
  const [lastName, setLastName] = useState(user.lastName);
  const firstNameEnField = useSyncedEnglishName(
    user.firstName,
    user.firstNameEn ?? "",
  );
  const lastNameEnField = useSyncedEnglishName(
    user.lastName,
    user.lastNameEn ?? "",
  );
  const firstNameEn = firstNameEnField.english;
  const lastNameEn = lastNameEnField.english;
  const [level, setLevel] = useState(() => String(parseStudentLevel(user.level)));
  const [phone, setPhone] = useState(user.phone ?? "");
  const [nationalId, setNationalId] = useState(user.nationalId ?? "");
  const [address, setAddress] = useState(user.address ?? "");
  const [password, setPassword] = useState("");
  const [title, setTitle] = useState(user.title ?? "");
  const [instrument, setInstrument] = useState(user.instrument ?? "");
  const [room, setRoom] = useState(user.room ?? "");
  const [bio, setBio] = useState(user.bio ?? "");
  const [showPassword, setShowPassword] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);
  const isStudent = user.role === "STUDENT";
  const isTeacher = user.role === "TEACHER";

  const saveUser = useMutation({
    mutationFn: () =>
      adminApi.updateUser(user.id, {
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        firstNameEn: firstNameEn.trim(),
        lastNameEn: lastNameEn.trim(),
        ...(isStudent
          ? {
              level,
              address: address.trim(),
            }
          : {}),
        ...(isStudent || isTeacher
          ? { nationalId: nationalId.trim() }
          : {}),
        ...(isTeacher
          ? {
              title: title.trim(),
              instrument: instrument.trim(),
              room: room.trim(),
              bio: bio.trim(),
            }
          : {}),
        phone: phone.trim(),
        ...(password.trim() ? { password: password.trim() } : {}),
      }),
    onSuccess: async () => {
      setActionError(null);
      setActionSuccess("اطلاعات کاربر ذخیره شد.");
      announceSaved("اطلاعات کاربر ذخیره شد.");
      setPassword("");
      await onSaved();
    },
    onError: (err) => {
      setActionSuccess(null);
      setActionError(audienceError(err, "ذخیره اطلاعات انجام نشد."));
    },
  });

  return (
    <Card className="rounded-2xl border-slate-200 shadow-sm">
      <div className="border-b border-slate-100 px-5 py-4">
        <h3 className="text-sm font-bold text-slate-900">ویرایش کاربر</h3>
        <p className="mt-1 text-xs text-slate-500">
          {isStudent || isTeacher
            ? "نام کاربری و رمز ورود هر دو کد ملی است"
            : "اطلاعات کاربر را ویرایش کنید؛ رمز فعلی قابل مشاهده نیست"}
        </p>
      </div>
      <form
        className="space-y-4 p-5"
        onSubmit={(e) => {
          e.preventDefault();
          setActionSuccess(null);
          setActionError(null);
          saveUser.mutate();
        }}
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="admin-firstName">نام فارسی</Label>
            <Input
              id="admin-firstName"
              value={firstName}
              onChange={(e) => {
                const value = e.target.value;
                setFirstName(value);
                firstNameEnField.onPersianChange(value);
              }}
              className="rounded-xl"
              required
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="admin-lastName">نام خانوادگی فارسی</Label>
            <Input
              id="admin-lastName"
              value={lastName}
              onChange={(e) => {
                const value = e.target.value;
                setLastName(value);
                lastNameEnField.onPersianChange(value);
              }}
              className="rounded-xl"
              required
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="admin-firstNameEn">نام انگلیسی</Label>
            <Input
              id="admin-firstNameEn"
              dir="ltr"
              value={firstNameEn}
              onChange={(e) =>
                firstNameEnField.onEnglishChange(e.target.value, firstName)
              }
              className="rounded-xl text-left"
              placeholder="Ava"
              autoCapitalize="words"
              pattern="[A-Za-z]+([ '\-][A-Za-z]+)*"
              title="فقط حروف انگلیسی"
              minLength={2}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="admin-lastNameEn">نام خانوادگی انگلیسی</Label>
            <Input
              id="admin-lastNameEn"
              dir="ltr"
              value={lastNameEn}
              onChange={(e) =>
                lastNameEnField.onEnglishChange(e.target.value, lastName)
              }
              className="rounded-xl text-left"
              placeholder="Mohammadi"
              autoCapitalize="words"
              pattern="[A-Za-z]+([ '\-][A-Za-z]+)*"
              title="فقط حروف انگلیسی"
              minLength={2}
            />
          </div>
          <p className="text-xs text-slate-500 sm:col-span-2">
            با نوشتن نام فارسی، املای انگلیسی همان لحظه پر می‌شود. اگر لازم بود می‌توانید اصلاحش کنید.
          </p>
          {isStudent || isTeacher ? (
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="admin-nationalId">کد ملی / نام کاربری</Label>
              <Input
                id="admin-nationalId"
                inputMode="numeric"
                dir="ltr"
                value={nationalId}
                onChange={(e) => setNationalId(e.target.value)}
                className="rounded-xl text-left"
              />
            </div>
          ) : null}
          {isStudent ? (
            <>
              <div className="space-y-1.5">
                <Label htmlFor="admin-level">سطح هنرجو</Label>
                <StudentLevelSelect
                  id="admin-level"
                  value={level}
                  onValueChange={setLevel}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="admin-phone">شماره تلفن</Label>
                <Input
                  id="admin-phone"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="rounded-xl"
                  dir="ltr"
                />
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="admin-address">آدرس</Label>
                <Input
                  id="admin-address"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  className="rounded-xl"
                />
              </div>
            </>
          ) : null}
          {isTeacher ? (
            <>
              <div className="space-y-1.5">
                <Label htmlFor="admin-title">عنوان</Label>
                <Input
                  id="admin-title"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="rounded-xl"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="admin-instrument">ساز</Label>
                <Input
                  id="admin-instrument"
                  value={instrument}
                  onChange={(e) => setInstrument(e.target.value)}
                  className="rounded-xl"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="admin-room">اتاق / استودیو</Label>
                <Input
                  id="admin-room"
                  value={room}
                  onChange={(e) => setRoom(e.target.value)}
                  className="rounded-xl"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="admin-teacher-phone">تلفن</Label>
                <Input
                  id="admin-teacher-phone"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="rounded-xl"
                  dir="ltr"
                />
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="admin-bio">معرفی</Label>
                <Input
                  id="admin-bio"
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  className="rounded-xl"
                />
              </div>
            </>
          ) : null}
          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="admin-password">
              {isStudent || isTeacher ? "رمز ورود" : "رمز عبور"}
            </Label>
            <div className="flex gap-2">
              <Input
                id="admin-password"
                type={showPassword ? "text" : "password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="rounded-xl"
                dir={isStudent || isTeacher ? "ltr" : undefined}
                placeholder={
                  isStudent || isTeacher
                    ? "برای حفظ رمز فعلی خالی بگذارید"
                    : "رمز عبور جدید (برای حفظ رمز فعلی خالی بگذارید)"
                }
                autoComplete="new-password"
              />
              <Button
                type="button"
                variant="outline"
                className="shrink-0 rounded-xl"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? "مخفی کردن رمز" : "نمایش رمز"}
              >
                {showPassword ? (
                  <EyeOff className="size-4" />
                ) : (
                  <Eye className="size-4" />
                )}
              </Button>
            </div>
            <p className="text-[11px] text-slate-500">
              رمز فعلی به دلایل امنیتی نمایش داده نمی‌شود. برای تغییر رمز، مقدار جدید را وارد کنید.
            </p>
          </div>
        </div>
        {actionError ? (
          <p className="text-sm text-rose-600">{actionError}</p>
        ) : null}
        {actionSuccess ? (
          <p className="text-sm text-emerald-600">{actionSuccess}</p>
        ) : null}
        <Button
          type="submit"
          className="rounded-xl"
          disabled={saveUser.isPending}
        >
          <Save className="size-4" />
          {saveUser.isPending ? "در حال ذخیره…" : "ذخیره تغییرات"}
        </Button>
      </form>
    </Card>
  );
}

export function AdminUserDetailPage({ userId }: AdminUserDetailPageProps) {
  const { locale } = useI18n();
  const router = useRouter();
  const queryClient = useQueryClient();
  const userQuery = useAdminUserQuery(userId);
  const examsQuery = useAdminExamsQuery(USER_EXAMS_PARAMS);
  const historyQuery = useAdminAuthHistoryQuery({
    userId,
    page: 1,
    limit: 20,
  });

  const gradeRows = useMemo(() => {
    const exams = examsQuery.data?.exams ?? [];
    const byExam = new Map(
      (userQuery.data?.examGrades ?? []).map((row) => [row.examId, row]),
    );
    if (exams.length === 0) {
      return userQuery.data?.examGrades ?? [];
    }
    return exams.map((exam) => {
      const grade = byExam.get(exam.id);
      return {
        examId: exam.id,
        title: exam.title,
        status: exam.status,
        score: grade?.score ?? null,
        gradedAt: grade?.gradedAt ?? null,
      };
    });
  }, [examsQuery.data?.exams, userQuery.data?.examGrades]);

  const invalidate = async () => {
    await queryClient.invalidateQueries({ queryKey: adminQueryKeys.user(userId) });
    await queryClient.invalidateQueries({ queryKey: ["admin", "users"] });
    await queryClient.invalidateQueries({ queryKey: adminQueryKeys.stats });
  };

  const removeUser = useMutation({
    mutationFn: () => adminApi.deleteUser(userId),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["admin", "users"] });
      await queryClient.invalidateQueries({ queryKey: adminQueryKeys.stats });
      router.replace(adminRoutes.users);
    },
  });

  if (userQuery.isPending) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-16 rounded-2xl" />
        <Skeleton className="h-64 rounded-2xl" />
      </div>
    );
  }

  if (userQuery.isError || !userQuery.data) {
    return (
      <Card className="rounded-2xl border-rose-200 bg-rose-50 p-8 text-center text-sm text-rose-700">
        {audienceError(userQuery.error, "هنرجو یافت نشد.")}
      </Card>
    );
  }

  const user = userQuery.data;
  const isStudent = user.role === "STUDENT";
  const isTeacher = user.role === "TEACHER";

  return (
    <div className="space-y-6">
      <AdminPageHeader
        eyebrow="مدیریت کاربران"
        title={localizedPersonName(user, locale)}
        description={
          isStudent
            ? `${user.isActive ? "فعال" : "غیرفعال"}`
            : isTeacher
              ? user.title || "استاد"
              : user.email ?? "ادمین"
        }
        backHref={adminRoutes.users}
        backLabel="لیست کاربران"
        actions={
          isStudent || isTeacher ? (
            <AdminConfirmDelete
              title={isTeacher ? "حذف استاد" : "حذف هنرجو"}
              description={`آیا از حذف «${user.displayName}» مطمئن هستید؟ این عمل قابل بازگشت نیست.`}
              triggerLabel={isTeacher ? "حذف استاد" : "حذف هنرجو"}
              iconOnly={false}
              disabled={removeUser.isPending}
              onConfirm={() => removeUser.mutate()}
            />
          ) : null
        }
      />

      <Card className="rounded-2xl border-slate-200 p-5 shadow-sm">
        <div className="mb-4 flex items-center gap-3">
          <UserAvatar
            className="size-12"
            avatarUrl={user.avatarUrl}
            alt={localizedPersonName(user, locale)}
          />
          <div>
            <p className="font-semibold text-slate-900" dir="auto">
              {localizedPersonName(user, locale)}
            </p>
            {alternatePersonName(user, locale) ? (
              <p
                className="text-xs text-slate-500"
                dir={locale === "en" ? "rtl" : "ltr"}
              >
                {alternatePersonName(user, locale)}
              </p>
            ) : null}
            <p className="text-xs text-slate-500">
              {isStudent ? "هنرجو" : isTeacher ? "استاد" : (user.email ?? "ادمین")}
              {user.nationalId ? ` · ${user.nationalId}` : ""}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant={user.role === "ADMIN" ? "default" : "secondary"}>
            {user.role === "ADMIN"
              ? "ادمین"
              : user.role === "TEACHER"
                ? "استاد"
                : "هنرجو"}
          </Badge>
          <Badge variant={user.isActive ? "success" : "warning"}>
            {user.isActive ? "فعال" : "غیرفعال"}
          </Badge>
          {isStudent ? <StudentLevelBadge level={user.level} /> : null}
        </div>
        <p className="mt-3 text-xs text-slate-500">
          عضویت از {toFa(new Date(user.createdAt).toLocaleDateString("fa-IR"))}
        </p>
        {isStudent ? (
          <div className="mt-4 space-y-2">
            <div className="flex items-center justify-between text-xs text-slate-600">
              <span>میانگین پیشرفت اسلایدها</span>
              <span className="font-sans font-semibold tabular-nums text-brand">
                {toFa(user.avgProgress ?? 0)}٪
              </span>
            </div>
            <Progress value={user.avgProgress ?? 0} />
          </div>
        ) : null}
      </Card>

      <AdminUserEditForm
        key={`${user.id}-${user.updatedAt}`}
        user={user}
        onSaved={invalidate}
      />

      {isStudent ? (
        <Card className="overflow-hidden rounded-2xl border-slate-200 shadow-sm">
          <div className="border-b border-slate-100 px-5 py-4">
            <h3 className="text-sm font-bold text-slate-900">نمره میان‌ترم</h3>
            <p className="mt-1 text-xs text-slate-500">
              نمره از ۱۰۰ را همین‌جا وارد کنید؛ لازم نیست هنرجو PDF فرستاده باشد.
            </p>
          </div>
          {examsQuery.isPending && gradeRows.length === 0 ? (
            <div className="space-y-3 px-5 py-4">
              <Skeleton className="h-12 rounded-xl" />
              <Skeleton className="h-12 rounded-xl" />
            </div>
          ) : gradeRows.length === 0 ? (
            <div className="px-5 py-10 text-center text-sm text-slate-500">
              <ClipboardCheck className="mx-auto mb-2 size-8 text-slate-300" />
              هنوز آزمونی ساخته نشده است.
            </div>
          ) : (
            <ul className="divide-y divide-slate-100">
              {gradeRows.map((item) => (
                <li
                  key={item.examId}
                  className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0">
                    <p className="font-semibold text-slate-900">{item.title}</p>
                    <div className="mt-1 flex flex-wrap items-center gap-2">
                      <ExamStatusBadge status={item.status} />
                    </div>
                  </div>
                  <ExamGradeField
                    examId={item.examId}
                    userId={user.id}
                    score={item.score}
                    invalidateKeys={[
                      adminQueryKeys.user(user.id),
                      adminQueryKeys.exam(item.examId),
                      adminQueryKeys.exams(USER_EXAMS_PARAMS),
                    ]}
                  />
                </li>
              ))}
            </ul>
          )}
        </Card>
      ) : null}

      {isStudent ? (
        <AdminStudentCoursesPanel
          userId={user.id}
          enrollments={user.enrollments}
        />
      ) : null}

      {isTeacher ? (
        <AdminTeacherCoursesPanel
          userId={user.id}
          taughtCourses={user.taughtCourses ?? []}
        />
      ) : null}

      <Card className="overflow-hidden rounded-2xl border-slate-200 shadow-sm">
        <div className="border-b border-slate-100 px-5 py-4">
          <h3 className="text-sm font-bold text-slate-900">تاریخچه ورود و خروج</h3>
          <p className="mt-1 text-xs text-slate-500">
            {user.role === "TEACHER"
              ? "ورود استاد تا ۱۴ روز بدون فعالیت حفظ می‌شود."
              : user.role === "ADMIN"
                ? "ورود مدیر تا ۲۴ ساعت بدون فعالیت حفظ می‌شود."
                : "ورود هنرجو تا ۳۰ روز بدون فعالیت حفظ می‌شود."}
          </p>
        </div>
        <div className="px-5 py-2">
          <AuthHistoryList
            events={historyQuery.data?.events ?? []}
            loading={historyQuery.isPending}
            error={
              historyQuery.isError
                ? audienceError(historyQuery.error, "تاریخچه ورود در دسترس نیست.")
                : null
            }
          />
        </div>
      </Card>

      {removeUser.isError ? (
        <p className="text-sm text-rose-600">
          {audienceError(removeUser.error, "حذف هنرجو انجام نشد.")}
        </p>
      ) : null}
    </div>
  );
}
