"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  CheckCircle2,
  ChevronRight,
  Download,
  FileText,
  Loader2,
  Lock,
  Printer,
} from "lucide-react";

import { ExamScoreRing } from "@/components/exams/ExamScoreRing";
import { ExamStatusBadge } from "@/components/exams/ExamStatusBadge";
import { PdfDropzone } from "@/components/exams/PdfDropzone";
import { PageHeader } from "@/components/panel/PageHeader";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useI18n } from "@/i18n/I18nProvider";
import { api } from "@/lib/api/client";
import { audienceError } from "@/lib/api/errors";
import { queryKeys, useExamQuery } from "@/lib/api/queries";
import { saveBlob } from "@/lib/download";
import {
  displayPdfName,
  displayStoredText,
  formatBytes,
  formatDateTimeFa,
  formatExamScore,
} from "@/lib/format";
import { announceSaved } from "@/lib/save-feedback";
import { routes } from "@/lib/routes";
import { cn } from "@/lib/utils";

type ExamDetailPageProps = {
  examId: string;
};

export function ExamDetailPage({ examId }: ExamDetailPageProps) {
  const { tx, locale, m, fill } = useI18n();
  const queryClient = useQueryClient();
  const query = useExamQuery(examId);
  const [downloadError, setDownloadError] = useState<string | null>(null);
  const [downloading, setDownloading] = useState<
    "exam" | "answer" | "own" | null
  >(null);

  const submit = useMutation({
    mutationFn: (file: File) => api.submitExamPdf(examId, file),
    onSuccess: async () => {
      announceSaved(tx("پاسخ شما با موفقیت ثبت شد.", "Your answer was saved."));
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.exam(examId) }),
        queryClient.invalidateQueries({ queryKey: queryKeys.exams }),
      ]);
    },
  });

  const downloadFile = async (
    kind: "exam" | "answer" | "own",
    loader: () => Promise<Blob>,
    filename: string,
  ) => {
    setDownloadError(null);
    setDownloading(kind);
    try {
      const blob = await loader();
      saveBlob(blob, filename);
    } catch (error) {
      setDownloadError(
        audienceError(
          error,
          tx("دانلود فایل انجام نشد.", "Couldn’t download the file."),
          locale,
        ),
      );
    } finally {
      setDownloading(null);
    }
  };

  if (query.isPending) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-16 rounded-3xl" />
        <Skeleton className="h-80 rounded-3xl" />
      </div>
    );
  }

  if (query.isError) {
    return (
      <div className="space-y-4">
        <Link
          href={routes.exams}
          className="inline-flex items-center gap-1 text-sm text-slate-500 hover:text-brand"
        >
          <ChevronRight className="size-4 ltr:rotate-180" />
          {tx("بازگشت به آزمون‌ها", "Back to exams")}
        </Link>
        <div className="surface-panel p-8 text-center text-sm text-destructive">
          {audienceError(
            query.error,
            tx("آزمون یافت نشد.", "Exam not found."),
            locale,
          )}
        </div>
      </div>
    );
  }

  const exam = query.data;
  const examName = displayPdfName(
    exam.examFileName,
    tx("برگه-آزمون.pdf", "exam-paper.pdf"),
  );
  const answerName = displayPdfName(
    exam.answerFileName,
    tx("پاسخ-نامه.pdf", "answer-key.pdf"),
  );
  const ownName = displayPdfName(
    exam.submission?.originalName,
    tx("پاسخ-آزمون.pdf", "exam-answer.pdf"),
  );
  const graded = exam.score != null;

  return (
    <div className="space-y-6 pb-4">
      <div>
        <Link
          href={routes.exams}
          className="mb-3 inline-flex items-center gap-1 text-xs text-slate-500 hover:text-brand"
        >
          <ChevronRight className="size-3.5 ltr:rotate-180" />
          {m.nav.exams}
        </Link>
        <PageHeader
          title={displayStoredText(exam.title, locale)}
          description={
            exam.description ||
            tx(
              "نمره میان‌ترم جدا از ارسال PDF ثبت می‌شود. برگه را حل کنید و اگر لازم بود پاسخ را بفرستید.",
              "The midterm score is recorded separately from the PDF. Work through the paper and send your answer if you need to.",
            )
          }
          actions={<ExamStatusBadge status={exam.status} />}
        />
      </div>

      <section className="overflow-hidden rounded-3xl border border-border bg-white shadow-soft">
        <div className="flex flex-col items-center gap-6 p-6 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-5">
            <div className="rounded-full bg-linear-to-b from-brand/10 to-slate-50 p-2">
              <ExamScoreRing score={exam.score} size={124} />
            </div>
            <div>
              <p className="text-xs font-medium tracking-wide text-brand">
                {tx("نمره میان‌ترم", "Midterm score")}
              </p>
              <p className="mt-1 text-lg font-bold text-navy">
                {graded
                  ? formatExamScore(exam.score, locale)
                  : tx("هنوز ثبت نشده", "Not recorded yet")}
              </p>
              <p className="mt-1 max-w-[38ch] text-sm leading-6 text-muted-foreground">
                {graded
                  ? exam.gradedAt
                    ? fill(tx("ثبت در {when}", "Recorded {when}"), {
                        when: formatDateTimeFa(exam.gradedAt, locale),
                      })
                    : tx(
                        "نمره توسط آموزشگاه ثبت شده است.",
                        "The academy has recorded the score.",
                      )
                  : tx(
                      "بعد از تصحیح، نمره اینجا دیده می‌شود؛ لازم نیست حتماً PDF فرستاده باشید.",
                      "After it is marked, the score appears here. You do not have to send a PDF.",
                    )}
              </p>
            </div>
          </div>
          <span
            className={cn(
              "rounded-full px-3 py-1 text-xs",
              exam.submitted
                ? "bg-emerald-50 text-emerald-700"
                : "bg-slate-100 text-slate-600",
            )}
          >
            {exam.submitted
              ? tx("پاسخ PDF ثبت شده", "PDF answer submitted")
              : tx("بدون ارسال PDF", "No PDF submitted")}
          </span>
        </div>
      </section>

      <div className="grid gap-4 lg:grid-cols-2">
        <FileCard
          icon={<Printer className="size-4" />}
          title={tx("پاسخ‌نامه برای پرینت", "Answer key to print")}
          ready={exam.hasAnswerFile}
          missing={tx("پاسخ‌نامه هنوز آماده نیست.", "The answer key is not ready yet.")}
          name={answerName}
          size={exam.answerFileSize}
          downloading={downloading === "answer"}
          actionLabel={tx("دانلود پاسخ‌نامه", "Download answer key")}
          onDownload={() =>
            void downloadFile(
              "answer",
              () => api.downloadExamAnswerKey(examId),
              answerName,
            )
          }
        />
        <FileCard
          icon={<FileText className="size-4" />}
          title={tx("برگه سوالات", "Question paper")}
          ready={exam.hasExamFile}
          missing={tx("برگه سوالات هنوز آماده نیست.", "The question paper is not ready yet.")}
          name={examName}
          size={exam.examFileSize}
          downloading={downloading === "exam"}
          actionLabel={tx("دانلود برگه سوالات", "Download question paper")}
          onDownload={() =>
            void downloadFile(
              "exam",
              () => api.downloadExamPaper(examId),
              examName,
            )
          }
        />
      </div>

      <section className="rounded-3xl border border-border bg-white p-5 shadow-soft">
        <h3 className="text-sm font-bold text-navy">
          {tx("ارسال پاسخ PDF", "Submit a PDF answer")}
        </h3>
        {exam.canSubmit ? (
          <>
            <p className="mt-1 text-xs leading-6 text-muted-foreground">
              {tx(
                "اگر آزمون کتبی است، PDF پاسخ را بفرستید. نمره جداگانه توسط ادمین ثبت می‌شود.",
                "If this is a written exam, send your answer as a PDF. An admin records the score separately.",
              )}
            </p>
            <div className="mt-4">
              <PdfDropzone
                uploading={submit.isPending}
                currentFileName={exam.submission ? ownName : null}
                currentFileSize={exam.submission?.size}
                emptyLabel={tx(
                  "فایل PDF پاسخ را رها کنید یا انتخاب کنید",
                  "Drop your answer PDF or choose a file",
                )}
                onSelect={(file) => submit.mutate(file)}
              />
            </div>
            {submit.isError ? (
              <p className="mt-3 text-xs text-rose-600">
                {audienceError(
                  submit.error,
                  tx("ارسال فایل انجام نشد.", "Couldn’t send the file."),
                  locale,
                )}
              </p>
            ) : null}
            {submit.isSuccess ? (
              <p className="mt-3 inline-flex items-center gap-1 text-xs text-emerald-700">
                <CheckCircle2 className="size-3.5" />
                {tx("پاسخ شما با موفقیت ثبت شد.", "Your answer was saved.")}
              </p>
            ) : null}
          </>
        ) : (
          <div className="mt-3 flex items-start gap-2 rounded-2xl bg-slate-50 px-4 py-3 text-sm text-slate-600">
            <Lock className="mt-0.5 size-4 shrink-0" />
            <p>
              {exam.status === "CLOSED"
                ? "این آزمون بسته شده است."
                : !exam.hasExamFile
                  ? "برگه سوالات هنوز آماده نشده است. می‌توانید پاسخ‌نامه را دانلود و پرینت بگیرید."
                  : "ارسال پاسخ برای این آزمون در حال حاضر ممکن نیست."}
            </p>
          </div>
        )}

        {exam.submission ? (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-100 bg-emerald-50/70 px-4 py-3">
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-emerald-900">
                {ownName}
              </p>
              <p className="text-xs text-emerald-700">
                {formatBytes(exam.submission.size)} ·{" "}
                {formatDateTimeFa(exam.submission.submittedAt)}
              </p>
            </div>
            <Button
              type="button"
              variant="outline"
              className="rounded-xl"
              disabled={downloading === "own"}
              onClick={() =>
                void downloadFile(
                  "own",
                  () => api.downloadOwnExamPdf(examId),
                  ownName,
                )
              }
            >
              {downloading === "own" ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <Download className="size-4" />
              )}
              دانلود فایل من
            </Button>
          </div>
        ) : null}
      </section>

      {downloadError ? (
        <p className="text-sm text-rose-600">{downloadError}</p>
      ) : null}
    </div>
  );
}

function FileCard({
  icon,
  title,
  ready,
  missing,
  name,
  size,
  downloading,
  actionLabel,
  onDownload,
}: {
  icon: ReactNode;
  title: string;
  ready: boolean;
  missing: string;
  name: string;
  size: number | null;
  downloading: boolean;
  actionLabel: string;
  onDownload: () => void;
}) {
  return (
    <section className="rounded-3xl border border-border bg-white p-5 shadow-soft">
      <div className="mb-4 flex items-center gap-3">
        <span className="flex size-10 items-center justify-center rounded-xl bg-brand text-white">
          {icon}
        </span>
        <h3 className="text-sm font-bold text-navy">{title}</h3>
      </div>
      {ready ? (
        <div className="flex flex-col gap-3">
          <p className="truncate text-sm font-semibold text-slate-800">{name}</p>
          {size ? (
            <p className="text-xs text-slate-500">{formatBytes(size)}</p>
          ) : null}
          <Button
            type="button"
            className="rounded-xl"
            disabled={downloading}
            onClick={onDownload}
          >
            {downloading ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <Download className="size-4" />
            )}
            {actionLabel}
          </Button>
        </div>
      ) : (
        <p className="text-sm text-slate-500">{missing}</p>
      )}
    </section>
  );
}
