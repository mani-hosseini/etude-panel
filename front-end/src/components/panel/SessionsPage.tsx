"use client";

import { useEffect } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  CalendarClock,
  Check,
  Lock,
  Presentation,
} from "lucide-react";

import { PageHeader } from "@/components/panel/PageHeader";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { TermPills } from "@/components/ui/term-pills";
import { useI18n, type Translate } from "@/i18n/I18nProvider";
import { audienceError } from "@/lib/api/errors";
import type { SessionStatus } from "@/lib/api/types";
import {
  queryErrorMessage,
  useAssignmentsQuery,
  useSessionsQuery,
} from "@/lib/api/queries";
import { cleanCourseTitle, displayStoredText, presentText } from "@/lib/format";
import {
  classDateLabel,
  sessionEnteredDate,
  storedDateLabel,
} from "@/lib/jalali";
import { routes } from "@/lib/routes";
import {
  homeworkForStudentSession,
  isSessionOpen,
  studentHomeSession,
} from "@/lib/session-access";
import { decodeCourseParam } from "@/lib/slug";
import { parseTerm } from "@/lib/term";
import { cn } from "@/lib/utils";

const OPEN_LATER = "محتوای این جلسه پس از برگزاری کلاس فعال می‌شود.";
const NO_DATE = "تاریخ ثبت نشده";

function sessionStatusMeta(
  status: SessionStatus,
  tx: Translate,
): { label: string; variant: "success" | "warning" | "secondary" } {
  if (status === "available") {
    return { label: tx("آماده مشاهده", "Ready to view"), variant: "success" };
  }
  if (status === "upcoming") {
    return { label: tx("به‌زودی", "Coming soon"), variant: "warning" };
  }
  return { label: tx("قفل", "Locked"), variant: "secondary" };
}

export function SessionsPage({ courseId }: { courseId?: string } = {}) {
  const { tx, digits, locale, fill } = useI18n();
  const router = useRouter();
  const searchParams = useSearchParams();
  const queryCourseId = decodeCourseParam(searchParams.get("courseId"));

  useEffect(() => {
    if (!courseId && queryCourseId) {
      router.replace(routes.courseSessions(queryCourseId));
    }
  }, [courseId, queryCourseId, router]);

  const resolvedCourseId =
    decodeCourseParam(courseId) ?? queryCourseId ?? undefined;
  const selectedTerm = parseTerm(searchParams.get("term"));
  const query = useSessionsQuery(resolvedCourseId, selectedTerm);
  const assignmentsQuery = useAssignmentsQuery();

  useEffect(() => {
    if (courseId || queryCourseId) return;
    if (!query.isSuccess) return;
    router.replace(routes.courseSessions(query.data.course.id));
  }, [courseId, queryCourseId, query.isSuccess, query.data, router]);

  const listMode = searchParams.get("list") === "1";
  useEffect(() => {
    if (listMode || !courseId || !query.isSuccess) return;
    const landing = studentHomeSession(query.data.sessions);
    if (!landing) return;
    router.replace(
      routes.courseSession(
        query.data.course.id,
        landing.id,
        undefined,
        selectedTerm,
      ),
    );
  }, [listMode, courseId, query.isSuccess, query.data, router, selectedTerm]);

  if (!courseId && (queryCourseId || query.isSuccess)) {
    return <Skeleton className="h-64 rounded-3xl" />;
  }

  if (query.isPending) {
    return (
      <div className="space-y-6 pb-4">
        <Skeleton className="h-16 rounded-2xl" />
        <Skeleton className="h-40 rounded-3xl" />
      </div>
    );
  }

  if (query.isError) {
    const message = queryErrorMessage(query.error);
    const noCourse =
      message.includes("دوره‌ای برای این هنرجو") ||
      (!resolvedCourseId && message.includes("یافت نشد"));
    return (
      <div className="surface-panel p-8 text-center text-sm text-muted-foreground">
        {noCourse
          ? tx(
              "هنوز در دوره‌ای ثبت نشده‌اید. بعد از ثبت‌نام آموزشگاه، جلسات اینجا می‌آید.",
              "You are not enrolled in a course yet. Sessions will appear here after the academy enrolls you.",
            )
          : audienceError(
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

  const { course, sessions } = query.data;
  const currentTerm = query.data.currentTerm ?? 1;
  const term = query.data.selectedTerm ?? selectedTerm ?? currentTerm;
  if (!listMode && courseId && studentHomeSession(sessions)) {
    return <Skeleton className="h-64 rounded-3xl" />;
  }
  const available = sessions.filter((s) => isSessionOpen(s)).length;

  return (
    <div className="space-y-6 pb-4 sm:space-y-8">
      <PageHeader
        eyebrow={course.teacher}
        title={fill(tx("جلسات · {title}", "Sessions · {title}"), {
          title: course.title,
        })}
        description={tx(
          "تکلیف و نکته‌هایی که استاد برای هر جلسه می‌گذارد اینجا دیده می‌شود.",
          "Exercises and notes the teacher leaves for each session show up here.",
        )}
      />
      {resolvedCourseId ? (
        <TermPills
          currentTerm={currentTerm}
          selectedTerm={term}
          onChange={(next) =>
            router.replace(
              routes.courseSessions(resolvedCourseId, {
                list: true,
                term: next,
              }),
            )
          }
        />
      ) : null}

      <section className="brand-gradient relative overflow-hidden rounded-3xl p-5 text-white shadow-lift sm:p-7">
        <div className="relative flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <p className="text-xs text-white/70">{course.subtitle}</p>
            <h3 className="mt-1 text-xl font-bold sm:text-2xl">
              {cleanCourseTitle(course.title)}
            </h3>
            {course.room ? (
              <p className="mt-2 text-sm text-white/80">{course.room}</p>
            ) : null}
          </div>
          <div className="grid grid-cols-3 gap-2">
            {[
              { label: tx("جلسات", "Sessions"), value: digits(course.sessionsTotal) },
              { label: tx("آزاد", "Open"), value: digits(available) },
              {
                label: tx("پیشرفت", "Progress"),
                value:
                  locale === "en"
                    ? `${digits(course.progress)}%`
                    : `${digits(course.progress)}٪`,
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

      <div className="rise-list grid gap-4">
        {sessions.map((session) => {
          const completed =
            isSessionOpen(session) &&
            session.attendanceStatus !== "absent" &&
            (session.progressPercent ?? 0) >= 100;
          const meta =
            session.attendanceStatus === "absent"
              ? { label: tx("غایب بودید", "You were absent"), variant: "secondary" as const }
              : session.current
                ? { label: tx("جلسه جاری", "Current session"), variant: "success" as const }
                : completed
                  ? { label: tx("مشاهده شد", "Viewed"), variant: "success" as const }
                  : sessionStatusMeta(session.status, tx);
          const clickable = isSessionOpen(session);
          const href = routes.courseSession(
            course.id,
            session.id,
            undefined,
            term,
          );

          const sessionWork = homeworkForStudentSession(
            session,
            sessions,
            assignmentsQuery.data ?? [],
            term,
          );
          const enteredDate =
            sessionEnteredDate(sessionWork, session.homeworkTitle) ||
            storedDateLabel(session.heldOn) ||
            storedDateLabel(session.registeredOn) ||
            storedDateLabel(session.sessionDate);
          const rawWhen = enteredDate || classDateLabel(session.heldOn);
          const sessionWhen =
            rawWhen === NO_DATE
              ? tx("تاریخ ثبت نشده", "Date not recorded")
              : presentText(rawWhen, locale);

          const card = (
            <article
              className={cn(
                "surface-panel group relative overflow-hidden p-5 sm:p-6",
                clickable && "transition-colors hover:border-brand-200",
                !clickable && "opacity-90",
              )}
            >
              <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-lg bg-navy px-2.5 py-1 font-sans text-[11px] font-bold text-white">
                      {sessionWhen}
                    </span>
                    <Badge variant={meta.variant}>{meta.label}</Badge>
                  </div>
                  <h3 className="mt-2 text-lg font-bold text-foreground group-hover:text-brand">
                    {displayStoredText(session.title, locale) || sessionWhen}
                  </h3>
                  <p
                    className={cn(
                      "mt-1.5 text-sm leading-7",
                      session.attendanceStatus === "absent"
                        ? "text-destructive"
                        : "text-muted-foreground",
                    )}
                  >
                    {session.attendanceStatus === "absent"
                      ? rawWhen && rawWhen !== NO_DATE
                        ? fill(
                            tx(
                              "در {date} کلاس تشکیل نشد و تکلیفی برایتان ثبت نشده است.",
                              "Class was not held on {date}, and no exercise was recorded for you.",
                            ),
                            { date: presentText(rawWhen, locale) },
                          )
                        : tx(
                            "شما در این جلسه غایب بودید و تکلیفی برایتان ثبت نشده است.",
                            "You were absent from this session, and no exercise was recorded for you.",
                          )
                      : clickable &&
                          (session.summary === OPEN_LATER || !session.summary)
                        ? session.homeworkTitle
                          ? `${fill(
                              tx(
                                "تکلیف این جلسه: {title}",
                                "This session’s exercise: {title}",
                              ),
                              { title: displayStoredText(session.homeworkTitle, locale) },
                            )}${
                              enteredDate
                                ? ` · ${fill(
                                    tx(
                                      "این تکالیف در {date} ثبت شده",
                                      "These assignments were recorded on {date}",
                                    ),
                                    { date: presentText(enteredDate, locale) },
                                  )}`
                                : ""
                            }`
                          : enteredDate
                            ? fill(
                                tx(
                                  "این تکالیف در {date} ثبت شده",
                                  "These assignments were recorded on {date}",
                                ),
                                { date: presentText(enteredDate, locale) },
                              )
                            : tx("این جلسه برگزار شده است.", "This session was held.")
                        : displayStoredText(session.summary, locale)}
                  </p>
                  {session.topics.length > 0 ? (
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {session.topics.map((topic, topicIndex) => (
                        <span
                          key={`${session.id}-topic-${topicIndex}`}
                          className="rounded-md bg-brand-50 px-2 py-0.5 text-[10px] font-medium text-brand-700"
                        >
                          {displayStoredText(topic, locale)}
                        </span>
                      ))}
                    </div>
                  ) : null}
                  {isSessionOpen(session) && session.slideCount > 0 ? (
                    <div className="mt-4 space-y-1.5">
                      <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                        <span>{tx("پیشرفت اسلایدها", "Slide progress")}</span>
                        <span className="font-sans tabular-nums text-brand">
                          {locale === "en"
                            ? `${digits(session.progressPercent ?? 0)}%`
                            : `${digits(session.progressPercent ?? 0)}٪`}
                        </span>
                      </div>
                      <Progress value={session.progressPercent ?? 0} />
                    </div>
                  ) : null}
                </div>

                <div className="flex shrink-0 flex-col gap-2 sm:items-end">
                  <div className="flex flex-wrap gap-3 text-xs text-muted-foreground sm:justify-end">
                    <span className="inline-flex items-center gap-1.5">
                      <CalendarClock className="size-3.5" strokeWidth={1.75} />
                      {presentText(session.dateLabel, locale)}
                      {session.timeLabel
                        ? ` · ${presentText(session.timeLabel, locale)}`
                        : ""}
                    </span>
                    {session.slideCount > 0 ? (
                      <span className="inline-flex items-center gap-1.5">
                        <Presentation className="size-3.5" strokeWidth={1.75} />
                        {fill(
                          session.slideCount === 1
                            ? tx("{count} اسلاید", "{count} slide")
                            : tx("{count} اسلاید", "{count} slides"),
                          { count: digits(session.slideCount) },
                        )}
                      </span>
                    ) : clickable ? (
                      <span className="inline-flex items-center gap-1.5">
                        <Check className="size-3.5" strokeWidth={1.75} />
                        {session.homeworkTitle
                          ? tx("تکلیف ثبت شده", "Exercise recorded")
                          : tx("برگزار شده", "Held")}
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1.5">
                        <Lock className="size-3.5" strokeWidth={1.75} />
                        {tx("محتوای بعدی", "Coming up")}
                      </span>
                    )}
                  </div>
                  {clickable ? (
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-brand">
                      {tx("مشاهده محتوا", "View content")}
                      <ArrowLeft className="size-3.5 ltr:rotate-180" />
                    </span>
                  ) : null}
                </div>
              </div>
            </article>
          );

          return clickable ? (
            <Link key={session.id} href={href}>
              {card}
            </Link>
          ) : (
            <div key={session.id}>{card}</div>
          );
        })}
      </div>
    </div>
  );
}
