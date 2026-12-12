"use client";

import Link from "next/link";
import {
  ArrowLeft,
  ClipboardCheck,
  FileUp,
  GraduationCap,
} from "lucide-react";

import { ExamScoreRing } from "@/components/exams/ExamScoreRing";
import { ExamStatusBadge } from "@/components/exams/ExamStatusBadge";
import { PageHeader } from "@/components/panel/PageHeader";
import { Skeleton } from "@/components/ui/skeleton";
import { useI18n } from "@/i18n/I18nProvider";
import { audienceError } from "@/lib/api/errors";
import { useExamsQuery } from "@/lib/api/queries";
import { displayStoredText, formatExamScore, formatExamScoreValue } from "@/lib/format";
import { routes } from "@/lib/routes";
import { cn } from "@/lib/utils";

export function ExamsPage() {
  const { tx, digits, locale, m } = useI18n();
  const query = useExamsQuery();

  if (query.isPending) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-16 rounded-2xl" />
        <Skeleton className="h-40 rounded-3xl" />
        <Skeleton className="h-48 rounded-3xl" />
      </div>
    );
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

  const exams = query.data.exams;
  const openCount = exams.filter((exam) => exam.canSubmit && !exam.submitted)
    .length;
  const graded = exams.filter((exam) => exam.score != null);
  const average =
    graded.length === 0
      ? null
      : graded.reduce((sum, exam) => sum + (exam.score ?? 0), 0) / graded.length;

  return (
    <div className="space-y-6 pb-4 sm:space-y-8">
      <PageHeader
        eyebrow={tx(
          "پنل هنرجویی آکادمی تخصصی پیانو اتود",
          "Etude Academy student panel",
        )}
        title={tx("آزمون‌ها و نمره‌ها", "Exams and scores")}
        description={tx(
          "برگه و پاسخ‌نامه را بگیرید، اگر لازم بود PDF بفرستید، و نمره میان‌ترم را همین‌جا ببینید.",
          "Download the paper and answer key, send a PDF if you need to, and see the midterm score here.",
        )}
      />

      <section className="brand-gradient relative overflow-hidden rounded-3xl p-5 text-white shadow-lift sm:p-7">
        <div
          aria-hidden
          className="pointer-events-none absolute -left-10 top-0 h-40 w-40 rounded-full bg-white/10 blur-2xl"
        />
        <div
          aria-hidden
          className="pointer-events-none absolute -right-8 bottom-0 h-36 w-36 rounded-full bg-black/10 blur-2xl"
        />
        <div className="relative flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <p className="text-xs text-white/70">
              {tx("کارنامه میان‌ترم", "Midterm record")}
            </p>
            <h3 className="mt-1 text-xl font-bold sm:text-2xl">
              {tx(
                "نمره جدا از ارسال PDF ثبت می‌شود",
                "The score is recorded separately from the PDF",
              )}
            </h3>
            <p className="mt-2 max-w-xl text-sm leading-7 text-white/80">
              {tx(
                "حتی اگر پاسخ‌نامه نفرستاده باشید، نمره شما اینجا دیده می‌شود.",
                "Your score appears here even if you did not send an answer PDF.",
              )}
            </p>
          </div>
          <div className="grid grid-cols-3 gap-2">
            {[
              { label: m.nav.exams, value: digits(exams.length) },
              {
                label: tx("در انتظار ارسال", "Waiting to submit"),
                value: digits(openCount),
              },
              {
                label: tx("میانگین", "Average"),
                value:
                  average == null ? "—" : formatExamScoreValue(average, locale),
              },
            ].map((item) => (
              <div
                key={item.label}
                className="rounded-2xl bg-white/10 px-3 py-2.5 text-center backdrop-blur-sm"
              >
                <p className="text-[11px] text-white/65">{item.label}</p>
                <p className="mt-1 font-sans text-lg font-bold tabular-nums">
                  {item.value}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {exams.length === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-3xl border border-dashed border-border bg-white px-6 py-16 text-center shadow-soft">
          <span className="flex size-14 items-center justify-center rounded-2xl bg-brand/10 text-brand">
            <ClipboardCheck className="size-7" />
          </span>
          <p className="text-sm font-semibold text-navy">
            {tx("آزمونی منتشر نشده", "No exam has been published")}
          </p>
          <p className="max-w-sm text-sm text-muted-foreground">
            {tx(
              "به‌محض انتشار آزمون، برگه، پاسخ‌نامه و نمره میان‌ترم اینجا می‌آید.",
              "When an exam is published, the paper, answer key, and midterm score will show up here.",
            )}
          </p>
        </div>
      ) : (
        <div className="rise-list grid gap-4">
          {exams.map((exam) => (
            <div key={exam.id}>
              <Link
                href={routes.exam(exam.id)}
                className="group grid overflow-hidden rounded-3xl border border-border bg-white shadow-soft transition hover:border-brand/30 hover:shadow-lift sm:grid-cols-[9rem_1fr]"
              >
                <div className="flex items-center justify-center bg-linear-to-b from-brand/10 to-slate-50 py-5 sm:py-0">
                  <ExamScoreRing score={exam.score} size={108} />
                </div>
                <div className="flex flex-col gap-3 p-4 sm:p-5">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h3 className="text-base font-bold text-navy">
                        {displayStoredText(exam.title, locale)}
                      </h3>
                      {exam.description ? (
                        <p className="mt-1 line-clamp-2 text-sm leading-6 text-muted-foreground">
                          {exam.description}
                        </p>
                      ) : null}
                    </div>
                    <ExamStatusBadge status={exam.status} />
                  </div>
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span
                      className={cn(
                        "inline-flex items-center gap-1 rounded-full px-2.5 py-1",
                        exam.submitted
                          ? "bg-emerald-50 text-emerald-700"
                          : "bg-slate-100 text-slate-600",
                      )}
                    >
                      {exam.submitted ? (
                        <GraduationCap className="size-3.5" />
                      ) : (
                        <FileUp className="size-3.5" />
                      )}
                      {exam.submitted
                        ? tx("پاسخ PDF ثبت شده", "PDF answer submitted")
                        : tx("بدون ارسال PDF", "No PDF submitted")}
                    </span>
                    {exam.score != null ? (
                      <span className="rounded-full bg-brand/10 px-2.5 py-1 font-semibold text-brand">
                        {tx("نمره", "Score")} {formatExamScore(exam.score, locale)}
                      </span>
                    ) : (
                      <span className="rounded-full bg-amber-50 px-2.5 py-1 text-amber-800">
                        {tx("نمره هنوز ثبت نشده", "Score not recorded yet")}
                      </span>
                    )}
                  </div>
                  <span className="inline-flex items-center gap-1 text-sm font-semibold text-brand">
                    {tx("مشاهده آزمون", "View exam")}
                    <ArrowLeft className="size-4 transition ltr:rotate-180 ltr:group-hover:translate-x-0.5 rtl:group-hover:-translate-x-0.5" />
                  </span>
                </div>
              </Link>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
