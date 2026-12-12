"use client";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useI18n } from "@/i18n/I18nProvider";
import { STUDENT_LEVELS, STUDENT_LEVEL_STYLE } from "@/lib/student-level";
import { cn } from "@/lib/utils";

type StudentLevelSelectProps = {
  value: string;
  onValueChange: (value: string) => void;
  id?: string;
  includeAll?: boolean;
  disabled?: boolean;
  className?: string;
};

export function StudentLevelSelect({
  value,
  onValueChange,
  id,
  includeAll = false,
  disabled = false,
  className,
}: StudentLevelSelectProps) {
  const { tx, digits, dir, fill } = useI18n();
  return (
    <Select value={value} onValueChange={onValueChange} disabled={disabled}>
      <SelectTrigger id={id} className={cn("rounded-xl bg-white", className)}>
        <SelectValue placeholder={tx("انتخاب سطح", "Choose a level")} />
      </SelectTrigger>
      <SelectContent dir={dir}>
        {includeAll ? (
          <SelectItem value="all">{tx("همه سطوح", "All levels")}</SelectItem>
        ) : null}
        {STUDENT_LEVELS.map((n) => (
          <SelectItem key={n} value={String(n)}>
            <span className="flex items-center gap-2">
              <span
                className="size-2.5 shrink-0 rounded-full"
                style={{ backgroundColor: STUDENT_LEVEL_STYLE[n].color }}
              />
              {fill(tx("سطح {level}", "Level {level}"), { level: digits(n) })}
            </span>
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
