"use client";

import { JalaliDateField } from "@/components/ui/jalali-date-field";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useI18n } from "@/i18n/I18nProvider";

const HOURS = Array.from({ length: 24 }, (_, hour) =>
  String(hour).padStart(2, "0"),
);
const MINUTES = Array.from({ length: 12 }, (_, index) =>
  String(index * 5).padStart(2, "0"),
);

type JalaliDateTimeFieldProps = {
  date: string;
  time: string;
  onDateChange: (iso: string) => void;
  onTimeChange: (time: string) => void;
};

export function tehranLocalToIso(date: string, time: string) {
  return new Date(`${date}T${time}:00+03:30`).toISOString();
}

export function JalaliDateTimeField({
  date,
  time,
  onDateChange,
  onTimeChange,
}: JalaliDateTimeFieldProps) {
  const { tx, digits } = useI18n();
  const [hour = "", minute = ""] = time.split(":");

  const setHour = (nextHour: string) => {
    onTimeChange(`${nextHour}:${minute || "00"}`);
  };
  const setMinute = (nextMinute: string) => {
    onTimeChange(`${hour || "00"}:${nextMinute}`);
  };

  return (
    <div className="grid gap-2 sm:grid-cols-[minmax(0,1.4fr)_minmax(0,0.6fr)_minmax(0,0.6fr)]">
      <JalaliDateField
        value={date}
        onChange={onDateChange}
        allowEmpty
        placeholder={tx("انتخاب تاریخ شمسی", "Choose a Jalali date")}
      />
      <Select
        value={hour || undefined}
        onValueChange={setHour}
        disabled={!date}
      >
        <SelectTrigger className="h-12 rounded-xl px-4">
          <SelectValue placeholder={tx("ساعت", "Hour")} />
        </SelectTrigger>
        <SelectContent>
          {HOURS.map((item) => (
            <SelectItem key={item} value={item}>
              {digits(item)}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <Select
        value={minute || undefined}
        onValueChange={setMinute}
        disabled={!date}
      >
        <SelectTrigger className="h-12 rounded-xl px-4">
          <SelectValue placeholder={tx("دقیقه", "Minute")} />
        </SelectTrigger>
        <SelectContent>
          {MINUTES.map((item) => (
            <SelectItem key={item} value={item}>
              {digits(item)}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
