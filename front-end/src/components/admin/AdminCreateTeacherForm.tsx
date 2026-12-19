"use client";

import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Plus, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { adminApi } from "@/lib/api/admin-client";
import { adminQueryKeys } from "@/lib/api/admin-queries";
import { useI18n } from "@/i18n/I18nProvider";
import { audienceError } from "@/lib/api/errors";
import { announceSaved } from "@/lib/save-feedback";
import { useSyncedEnglishName } from "@/lib/use-synced-english-name";

type AdminCreateTeacherFormProps = {
  onClose: () => void;
};

export function AdminCreateTeacherForm({
  onClose,
}: AdminCreateTeacherFormProps) {
  const { tx, m, locale } = useI18n();
  const queryClient = useQueryClient();
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const firstNameEnField = useSyncedEnglishName();
  const lastNameEnField = useSyncedEnglishName();
  const firstNameEn = firstNameEnField.english;
  const lastNameEn = lastNameEnField.english;
  const [nationalId, setNationalId] = useState("");
  const [title, setTitle] = useState(() => tx("استاد پیانو", "Piano teacher"));
  const [instrument, setInstrument] = useState(() => tx("پیانو", "Piano"));
  const [room, setRoom] = useState("");
  const [phone, setPhone] = useState("");
  const [bio, setBio] = useState("");
  const [error, setError] = useState<string | null>(null);

  const create = useMutation({
    mutationFn: () =>
      adminApi.createTeacher({
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        firstNameEn: firstNameEn.trim(),
        lastNameEn: lastNameEn.trim(),
        nationalId: nationalId.trim(),
        title: title.trim(),
        instrument: instrument.trim(),
        room: room.trim() || undefined,
        phone: phone.trim() || undefined,
        bio: bio.trim() || undefined,
      }),
    onSuccess: async () => {
      announceSaved(tx("استاد ثبت شد.", "Teacher saved."));
      await queryClient.invalidateQueries({ queryKey: ["admin", "users"] });
      await queryClient.invalidateQueries({ queryKey: adminQueryKeys.stats });
      onClose();
    },
    onError: (err) => {
      setError(
        audienceError(err, tx("ثبت استاد انجام نشد.", "Couldn’t save the teacher."), locale),
      );
    },
  });

  return (
    <Card className="rounded-2xl border-brand/20 bg-brand/5 p-5 shadow-sm">
      <div className="mb-4 flex items-center justify-between">
        <h3 className="text-sm font-bold text-slate-900">
          {tx("استاد جدید", "New teacher")}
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

      <form
        onSubmit={(event) => {
          event.preventDefault();
          setError(null);
          create.mutate();
        }}
        className="grid gap-4 sm:grid-cols-2"
      >
        <div className="space-y-1.5">
          <Label htmlFor="teacher-firstName">{tx("نام فارسی", "Persian first name")}</Label>
          <Input
            id="teacher-firstName"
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
          <Label htmlFor="teacher-lastName">
            {tx("نام خانوادگی فارسی", "Persian last name")}
          </Label>
          <Input
            id="teacher-lastName"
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
          <Label htmlFor="teacher-firstNameEn">
            {tx("نام انگلیسی", "English first name")}
          </Label>
          <Input
            id="teacher-firstNameEn"
            dir="ltr"
            value={firstNameEn}
            onChange={(e) =>
              firstNameEnField.onEnglishChange(e.target.value, firstName)
            }
            className="rounded-xl bg-white text-left"
            placeholder="Babak"
            autoCapitalize="words"
            pattern="[A-Za-z]+([ '\-][A-Za-z]+)*"
            title={tx("فقط حروف انگلیسی", "Latin letters only")}
            required
            minLength={2}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="teacher-lastNameEn">
            {tx("نام خانوادگی انگلیسی", "English last name")}
          </Label>
          <Input
            id="teacher-lastNameEn"
            dir="ltr"
            value={lastNameEn}
            onChange={(e) =>
              lastNameEnField.onEnglishChange(e.target.value, lastName)
            }
            className="rounded-xl bg-white text-left"
            placeholder="Rashidian"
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
          <Label htmlFor="teacher-nationalId">{tx("کد ملی", "National ID")}</Label>
          <Input
            id="teacher-nationalId"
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
          <Label htmlFor="teacher-title">{tx("عنوان", "Title")}</Label>
          <Input
            id="teacher-title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="rounded-xl bg-white"
            placeholder={tx("استاد پیانو", "Piano teacher")}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="teacher-instrument">{tx("ساز", "Instrument")}</Label>
          <Input
            id="teacher-instrument"
            value={instrument}
            onChange={(e) => setInstrument(e.target.value)}
            className="rounded-xl bg-white"
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="teacher-room">{tx("اتاق / استودیو", "Room / studio")}</Label>
          <Input
            id="teacher-room"
            value={room}
            onChange={(e) => setRoom(e.target.value)}
            className="rounded-xl bg-white"
          />
        </div>
        <div className="space-y-1.5 sm:col-span-2">
          <Label htmlFor="teacher-phone">{tx("تلفن", "Phone")}</Label>
          <Input
            id="teacher-phone"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            className="rounded-xl bg-white"
            dir="ltr"
          />
        </div>
        <div className="space-y-1.5 sm:col-span-2">
          <Label htmlFor="teacher-bio">{tx("معرفی کوتاه", "Short bio")}</Label>
          <Input
            id="teacher-bio"
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            className="rounded-xl bg-white"
          />
        </div>
        <div className="flex flex-wrap gap-2 sm:col-span-2">
          <Button
            type="submit"
            className="rounded-xl"
            disabled={create.isPending}
          >
            <Plus className="size-4" />
            {create.isPending
              ? tx("در حال ثبت…", "Saving…")
              : tx("ثبت استاد", "Save teacher")}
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
