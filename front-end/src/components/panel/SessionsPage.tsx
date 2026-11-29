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
import type { SessionStatus } from "@/lib/api/types";
import {
  queryErrorMessage,
  useAssignmentsQuery,
  useSessionsQuery,
} from "@/lib/api/queries";
import { toFa, cleanCourseTitle } from "@/lib/format";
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

const statusMeta: Record<
  SessionStatus,
  { label: string; variant: "success" | "warning" | "secondary" }
> = {
  available: { label: "آماده مشاهده", variant: "success" },
  upcoming: { label: "به‌زودی", variant: "warning" },
  locked: { label: "قفل", variant: "secondary" },
};

export function SessionsPage({ courseId }: { courseId?: string } = {}) {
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
          ? "هنوز در دوره‌ای ثبت نشده‌اید. بعد از ثبت‌نام آموزشگاه، جلسات اینجا می‌آید."
          : message}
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
        title={`جلسات · ${course.title}`}
        description="تکلیف و نکته‌هایی که استاد برای هر جلسه می‌گذارد اینجا دیده می‌شود."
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
              { label: "جلسات", value: String(course.sessionsTotal) },
              { label: "آزاد", value: String(available) },
              { label: "پیشرفت", value: `${course.progress}٪` },
            ].map((item) => (
              <div
                key={item.label}
                className="rounded-2xl bg-white/10 px-3 py-2.5 text-center backdrop-blur-sm"
              >
                <p className="text-[11px] text-white/65">{item.label}</p>
                <p className="mt-1 font-sans text-lg font-bold tabular-nums">
                  {toFa(item.value)}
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
              ? { label: "غایب بودید", variant: "secondary" as const }
              : session.current
                ? { label: "جلسه جاری", variant: "success" as const }
                : completed
                  ? { label: "مشاهده شد", variant: "success" as const }
                  : statusMeta[session.status];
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
          const sessionWhen = enteredDate || classDateLabel(session.heldOn);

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
                    {session.title || sessionWhen}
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
                      ? sessionWhen && sessionWhen !== "تاریخ ثبت نشده"
                        ? `در ${sessionWhen} کلاس تشکیل نشد و تکلیفی برایتان ثبت نشده است.`
                        : "شما در این جلسه غایب بودید و تکلیفی برایتان ثبت نشده است."
                      : clickable &&
                          (session.summary ===
                            "محتوای این جلسه پس از برگزاری کلاس فعال می‌شود." ||
                            !session.summary)
                        ? session.homeworkTitle
                          ? `تکلیف این جلسه: ${session.homeworkTitle}${
                              enteredDate
                                ? ` · این تکالیف در ${enteredDate} ثبت شده`
                                : ""
                            }`
                          : enteredDate
                            ? `این تکالیف در ${enteredDate} ثبت شده`
                            : "این جلسه برگزار شده است."
                        : session.summary}
                  </p>
                  {session.topics.length > 0 ? (
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {session.topics.map((topic, topicIndex) => (
                        <span
                          key={`${session.id}-topic-${topicIndex}`}
                          className="rounded-md bg-brand-50 px-2 py-0.5 text-[10px] font-medium text-brand-700"
                        >
                          {topic}
                        </span>
                      ))}
                    </div>
                  ) : null}
                  {isSessionOpen(session) && session.slideCount > 0 ? (
                    <div className="mt-4 space-y-1.5">
                      <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                        <span>پیشرفت اسلایدها</span>
                        <span className="font-sans tabular-nums text-brand">
                          {toFa(session.progressPercent ?? 0)}٪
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
                      {toFa(session.dateLabel)}
                      {session.timeLabel
                        ? ` · ${toFa(session.timeLabel)}`
                        : ""}
                    </span>
                    {session.slideCount > 0 ? (
                      <span className="inline-flex items-center gap-1.5">
                        <Presentation className="size-3.5" strokeWidth={1.75} />
                        {toFa(session.slideCount)} اسلاید
                      </span>
                    ) : clickable ? (
                      <span className="inline-flex items-center gap-1.5">
                        <Check className="size-3.5" strokeWidth={1.75} />
                        {session.homeworkTitle ? "تکلیف ثبت شده" : "برگزار شده"}
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1.5">
                        <Lock className="size-3.5" strokeWidth={1.75} />
                        محتوای بعدی
                      </span>
                    )}
                  </div>
                  {clickable ? (
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-brand">
                      مشاهده محتوا
                      <ArrowLeft className="size-3.5" />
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
