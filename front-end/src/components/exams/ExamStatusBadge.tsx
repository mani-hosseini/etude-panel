"use client";

import { Badge } from "@/components/ui/badge";
import { useI18n } from "@/i18n/I18nProvider";
import type { Locale } from "@/i18n/types";

export type ExamStatusValue = "DRAFT" | "PUBLISHED" | "CLOSED";

export const EXAM_STATUS_LABEL: Record<ExamStatusValue, string> = {
  DRAFT: "پیش‌نویس",
  PUBLISHED: "فعال",
  CLOSED: "بسته‌شده",
};

const EXAM_STATUS_VARIANT: Record<
  ExamStatusValue,
  "secondary" | "success" | "warning"
> = {
  DRAFT: "secondary",
  PUBLISHED: "success",
  CLOSED: "warning",
};

const EXAM_STATUS_LABEL_EN: Record<ExamStatusValue, string> = {
  DRAFT: "Draft",
  PUBLISHED: "Active",
  CLOSED: "Closed",
};

export function examStatusLabel(status: ExamStatusValue, locale: Locale = "fa") {
  return locale === "en" ? EXAM_STATUS_LABEL_EN[status] : EXAM_STATUS_LABEL[status];
}

export function ExamStatusBadge({ status }: { status: ExamStatusValue }) {
  const { locale } = useI18n();
  return (
    <Badge variant={EXAM_STATUS_VARIANT[status]}>
      {examStatusLabel(status, locale)}
    </Badge>
  );
}
