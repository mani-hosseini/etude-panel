"use client";

import { useState } from "react";
import Link from "next/link";
import { Award, Presentation } from "lucide-react";

import { PageHeader } from "@/components/panel/PageHeader";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { useI18n } from "@/i18n/I18nProvider";
import { api } from "@/lib/api/client";
import { audienceError } from "@/lib/api/errors";
import { useCoursesQuery } from "@/lib/api/queries";
import { displayStoredText } from "@/lib/format";
import { saveBlob } from "@/lib/download";
import { routes } from "@/lib/routes";
import { cn } from "@/lib/utils";

export function CertificatesPage() {
  const { tx, digits, locale, m, fill } = useI18n();
  const query = useCoursesQuery();
  const [downloading, setDownloading] = useState<string | null>(null);
  const [downloadError, setDownloadError] = useState<string | null>(null);

  if (query.isPending) {
    return <Skeleton className="h-64 rounded-3xl" />;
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

  const courses = query.data.courses;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={tx("دستاوردها", "Achievements")}
        title={m.nav.certificates}
        description={tx(
          "مدارک پایان دورهٔ دوره‌هایی که در آن‌ها ثبت‌نام کرده‌اید.",
          "Certificates for the courses you are enrolled in.",
        )}
      />

      {downloadError ? (
        <p className="text-sm text-rose-600">{downloadError}</p>
      ) : null}
      {courses.length === 0 ? (
        <div className="surface-panel p-10 text-center text-sm text-muted-foreground">
          {tx("هنوز دوره‌ای ثبت نشده است.", "You are not enrolled in a course yet.")}
        </div>
      ) : (
        <div className="rise-list grid gap-4">
          {courses.map((course) => (
            <article
              key={course.id}
              className="surface-panel flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6"
            >
              <div className="flex min-w-0 items-start gap-3">
                <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand">
                  <Award className="size-5" strokeWidth={1.75} />
                </span>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-base font-bold text-foreground">
                      {displayStoredText(course.title, locale)}
                    </h3>
                    <Badge
                      variant={course.certificateReady ? "default" : "secondary"}
                      className="rounded-lg"
                    >
                      {course.certificateReady
                        ? tx("آماده دریافت", "Ready to download")
                        : tx("در حال تکمیل", "In progress")}
                    </Badge>
                  </div>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {course.teacher}
                  </p>
                  <p className="mt-2 font-sans text-xs font-semibold tabular-nums text-navy">
                    {fill(
                      tx(
                        "پیشرفت: {done}/{total} جلسه",
                        "Progress: {done}/{total} sessions",
                      ),
                      {
                        done: digits(course.sessionsDone),
                        total: digits(course.sessionsTotal),
                      },
                    )}
                  </p>
                </div>
              </div>

              <div className="flex shrink-0 flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={!course.certificateReady || downloading === course.id}
                  onClick={async () => {
                    if (!course.certificateReady) return;
                    setDownloadError(null);
                    setDownloading(course.id);
                    try {
                      const blob = await api.downloadCertificate(course.id);
                      saveBlob(blob, `etude-certificate-${course.id}.html`);
                    } catch (error) {
                      setDownloadError(
                        audienceError(
                          error,
                          tx("دانلود مدرک انجام نشد.", "Couldn’t download the certificate."),
                          locale,
                        ),
                      );
                    } finally {
                      setDownloading(null);
                    }
                  }}
                  className={cn(
                    "inline-flex items-center justify-center gap-2 rounded-2xl px-4 py-3 text-sm font-semibold",
                    course.certificateReady
                      ? "bg-brand text-white"
                      : "cursor-not-allowed bg-muted text-muted-foreground",
                  )}
                >
                  <Presentation className="size-4" />
                  {course.certificateReady
                    ? tx("دریافت مدرک", "Download certificate")
                    : tx("هنوز آماده نیست", "Not ready yet")}
                </button>
                <Link
                  href={routes.courseSessions(course.id)}
                  className="rounded-2xl px-3 py-3 text-xs font-semibold text-brand"
                >
                  {tx("جلسات دوره", "Course sessions")}
                </Link>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
