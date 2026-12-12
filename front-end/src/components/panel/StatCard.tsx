"use client";

import { Card, CardContent } from "@/components/ui/card";
import { useI18n } from "@/i18n/I18nProvider";
import { presentText } from "@/lib/format";
import { cn } from "@/lib/utils";

type StatCardProps = {
  label: string;
  value: string;
  hint: string;
  index?: number;
  className?: string;
};

export function StatCard({
  label,
  value,
  hint,
  className,
}: StatCardProps) {
  const { digits, locale } = useI18n();
  const show = (text: string) =>
    locale === "en"
      ? presentText(text, "en").replace(/٪/g, "%")
      : digits(text);

  return (
    <Card className={cn("h-full shadow-none", className)}>
      <CardContent className="p-3 sm:p-4">
        <p className="truncate font-sans text-[11px] text-muted-foreground sm:text-xs">
          {label}
        </p>
        <p className="mt-1.5 font-sans text-xl font-bold tabular-nums text-navy sm:mt-2 sm:text-2xl">
          {show(value)}
        </p>
        <p className="mt-1 truncate font-sans text-[11px] text-muted-foreground sm:text-xs">
          {show(hint)}
        </p>
      </CardContent>
    </Card>
  );
}
