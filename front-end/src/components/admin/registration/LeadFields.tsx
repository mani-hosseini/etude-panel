"use client";

import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { JalaliDateField } from "@/components/ui/jalali-date-field";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { WeekdayPicker } from "@/components/ui/weekday-picker";
import { useI18n } from "@/i18n/I18nProvider";
import {
  COURSE_INTERESTS,
  REFERRAL_SOURCES,
  REGISTRATION_STATUSES,
  TIME_PREFERENCES,
  ageGroupLabel,
  interestLabel,
  referralLabel,
  statusMeta,
  tehranDistricts,
  timeLabel,
  type LeadDraft,
  type RegistrationStatus,
} from "@/lib/registration-pipeline";
import { cn } from "@/lib/utils";

type LeadFieldsProps = {
  value: LeadDraft;
  onChange: (patch: Partial<LeadDraft>) => void;
  extras?: boolean;
};

export function LeadFields({ value, onChange, extras = false }: LeadFieldsProps) {
  const { tx, locale, dir, fill } = useI18n();
  const group = ageGroupLabel(value.age, locale);
  const districts = tehranDistricts(locale);

  return (
    <div className="space-y-6">
      <Section n={1} title={tx("مشخصات هنرجو", "Student details")}>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label={tx("نام", "First name")}>
            <Input
              value={value.firstName}
              onChange={(e) => onChange({ firstName: e.target.value })}
              placeholder={tx("مثلاً آوا", "e.g. Ava")}
            />
          </Field>
          <Field label={tx("نام خانوادگی", "Last name")}>
            <Input
              value={value.lastName}
              onChange={(e) => onChange({ lastName: e.target.value })}
              placeholder={tx("مثلاً محمدی", "e.g. Mohammadi")}
            />
          </Field>
          <Field label={tx("شماره تماس", "Phone")}>
            <Input
              dir="ltr"
              inputMode="tel"
              value={value.phone}
              onChange={(e) => onChange({ phone: e.target.value })}
              placeholder="0912…"
              className="text-left"
            />
          </Field>
          <Field
            label={
              group
                ? fill(tx("سن · {group}", "Age · {group}"), { group })
                : tx("سن", "Age")
            }
          >
            <Input
              inputMode="numeric"
              dir="ltr"
              value={value.age}
              onChange={(e) => onChange({ age: e.target.value.replace(/\D/g, "") })}
              placeholder={tx("مثلاً ۹", "e.g. 9")}
              className="text-left"
            />
          </Field>
          <Field label={tx("محدوده سکونت", "Area")}>
            <Select
              value={value.district || undefined}
              onValueChange={(district) => onChange({ district })}
            >
              <SelectTrigger>
                <SelectValue placeholder={tx("منطقه تهران", "Tehran district")} />
              </SelectTrigger>
              <SelectContent dir={dir} className="max-h-72">
                {districts.map((item) => (
                  <SelectItem key={item.id} value={item.id}>
                    {item.label} — {item.hint}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
          <Field label={tx("نحوه آشنایی", "How they found us")}>
            <Select
              value={value.referralSource}
              onValueChange={(referralSource) =>
                onChange({ referralSource: referralSource as LeadDraft["referralSource"] })
              }
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent dir={dir}>
                {REFERRAL_SOURCES.map((source) => (
                  <SelectItem key={source} value={source}>
                    {referralLabel(source, locale)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
        </div>
      </Section>

      <Section n={2} title={tx("تاریخ تماس و پیگیری", "Call and follow-up dates")}>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label={tx("تاریخ همین تماس", "This call")}>
            <JalaliDateField
              value={value.contactDate}
              onChange={(contactDate) => onChange({ contactDate })}
            />
          </Field>
          <Field label={tx("کی دوباره زنگ بزنم؟", "When should I call again?")}>
            <JalaliDateField
              value={value.followUpDate}
              onChange={(followUpDate) => onChange({ followUpDate })}
              placeholder={tx("اگر لازم است", "If needed")}
              allowEmpty
            />
          </Field>
        </div>
      </Section>

      <Section n={3} title={tx("الان کجای کار است؟", "Where does this stand?")}>
        <div className="grid grid-cols-2 gap-2">
          {REGISTRATION_STATUSES.map((status) => {
            const meta = statusMeta(status, locale);
            const active = value.status === status;
            return (
              <button
                key={status}
                type="button"
                onClick={() => onChange({ status })}
                className={cn(
                  "rounded-xl border px-3 py-2.5 text-start text-sm font-semibold transition",
                  active
                    ? `${meta.tone} ring-2 ring-brand/15`
                    : "border-slate-200 bg-white text-slate-600 hover:border-slate-300",
                )}
              >
                {meta.label}
              </button>
            );
          })}
        </div>
      </Section>

      {extras ? (
        <Section n={4} title={tx("جزئیات کلاس و خانواده", "Class and family")}>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label={tx("نام ولی / همراه", "Parent or companion")}>
              <Input
                value={value.parentName}
                onChange={(e) => onChange({ parentName: e.target.value })}
                placeholder={tx("اگر کودک یا نوجوان است", "If they are a child or teen")}
              />
            </Field>
            <Field label={tx("تلفن دوم", "Second phone")}>
              <Input
                dir="ltr"
                inputMode="tel"
                value={value.secondaryPhone}
                onChange={(e) => onChange({ secondaryPhone: e.target.value })}
                placeholder={tx("اختیاری", "Optional")}
                className="text-left"
              />
            </Field>
            <Field label={tx("علاقه‌مندی", "Interest")}>
              <Select
                value={value.interest}
                onValueChange={(interest) =>
                  onChange({ interest: interest as LeadDraft["interest"] })
                }
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent dir={dir}>
                  {COURSE_INTERESTS.map((item) => (
                    <SelectItem key={item} value={item}>
                      {interestLabel(item, locale)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
            <Field label={tx("ساعت ترجیحی", "Preferred time")}>
              <Select
                value={value.timePreference}
                onValueChange={(timePreference) =>
                  onChange({
                    timePreference: timePreference as LeadDraft["timePreference"],
                  })
                }
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent dir={dir}>
                  {TIME_PREFERENCES.map((item) => (
                    <SelectItem key={item} value={item}>
                      {timeLabel(item, locale)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
          </div>
          <div className="mt-3">
            <Label className="mb-2 block">{tx("روزهای پیشنهادی", "Preferred days")}</Label>
            <WeekdayPicker
              value={value.preferredDays}
              onChange={(preferredDays) => onChange({ preferredDays })}
              min={0}
              size="sm"
            />
          </div>
        </Section>
      ) : null}
    </div>
  );
}

function Section({
  n,
  title,
  children,
}: {
  n: number;
  title: string;
  children: React.ReactNode;
}) {
  const { digits } = useI18n();
  return (
    <section className="space-y-3">
      <div className="flex items-center gap-2">
        <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-slate-900 text-[11px] font-bold text-white">
          {digits(n)}
        </span>
        <h4 className="text-sm font-bold text-slate-900">{title}</h4>
      </div>
      {children}
    </section>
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
    <label className="block space-y-1.5">
      <Label className="text-xs text-slate-500">{label}</Label>
      {children}
    </label>
  );
}
