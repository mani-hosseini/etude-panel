"use client";

import { notFound, useSearchParams } from "next/navigation";

import { AttachmentGallery } from "@/components/panel/session/AttachmentGallery";
import { ExerciseGallery } from "@/components/panel/session/ExerciseGallery";
import { SlideDeck } from "@/components/slides/SlideDeck";
import { Skeleton } from "@/components/ui/skeleton";
import { useI18n } from "@/i18n/I18nProvider";
import { audienceError } from "@/lib/api/errors";
import {
  queryErrorMessage,
  useAssignmentsQuery,
  useSessionAttachmentsQuery,
  useSessionExercisesQuery,
  useSessionQuery,
  useSessionsQuery,
  useSessionSlidesQuery,
} from "@/lib/api/queries";
import { presentText } from "@/lib/format";
import {
  classDateLabel,
  sessionEnteredDate,
  storedDateLabel,
} from "@/lib/jalali";
import { routes, type SessionPlayViewKind } from "@/lib/routes";
import { homeworkForStudentSession, isSessionOpen } from "@/lib/session-access";
import { decodeCourseParam } from "@/lib/slug";
import { toDeckSlides } from "@/lib/slides";
import { parseTerm } from "@/lib/term";

function parsePlayView(value: string | null): SessionPlayViewKind {
  if (value === "attachments" || value === "exercises") return value;
  return "slides";
}

type SessionPlayViewProps = {
  sessionId: string;
  courseId?: string;
};

export function SessionPlayView({
  sessionId,
  courseId,
}: SessionPlayViewProps) {
  const { tx, locale, fill } = useI18n();
  const searchParams = useSearchParams();
  const view = parsePlayView(searchParams.get("view"));
  const selectedTerm = parseTerm(searchParams.get("term"));
  const paramCourseId = decodeCourseParam(courseId) ?? courseId;
  const sessionQuery = useSessionQuery(sessionId, paramCourseId, selectedTerm);
  const sessionsQuery = useSessionsQuery(paramCourseId, selectedTerm);
  const assignmentsQuery = useAssignmentsQuery();
  const contentEnabled =
    sessionQuery.isSuccess && isSessionOpen(sessionQuery.data);
  const slidesQuery = useSessionSlidesQuery(
    sessionId,
    paramCourseId,
    contentEnabled && view === "slides",
    selectedTerm,
  );
  const attachmentsQuery = useSessionAttachmentsQuery(
    sessionId,
    paramCourseId,
    contentEnabled && view === "attachments",
    selectedTerm,
  );
  const exercisesQuery = useSessionExercisesQuery(
    sessionId,
    paramCourseId,
    contentEnabled && view === "exercises",
    selectedTerm,
  );

  const contentPending =
    view === "attachments"
      ? attachmentsQuery.isPending
      : view === "exercises"
        ? exercisesQuery.isPending
        : slidesQuery.isPending;

  if (sessionQuery.isPending || (contentEnabled && contentPending)) {
    return (
      <div className="flex h-dvh items-center justify-center bg-[#01040a] text-white/70">
        <Skeleton className="h-8 w-40 bg-white/10" />
      </div>
    );
  }

  if (sessionQuery.isError) {
    const message = queryErrorMessage(sessionQuery.error);
    if (message.includes("یافت نشد")) notFound();
    return (
      <div className="flex h-dvh items-center justify-center bg-[#01040a] px-6 text-center text-sm text-white/80">
        {audienceError(
          sessionQuery.error,
          tx(
            "الان امکان انجام این کار نیست. کمی بعد دوباره تلاش کنید.",
            "This can’t be done right now. Try again in a moment.",
          ),
          locale,
        )}
      </div>
    );
  }

  if (!isSessionOpen(sessionQuery.data)) {
    notFound();
  }

  const resolvedCourseId =
    paramCourseId ?? sessionQuery.data.courseId ?? undefined;
  const term =
    selectedTerm ??
    sessionQuery.data.term ??
    sessionsQuery.data?.selectedTerm ??
    sessionsQuery.data?.currentTerm;
  const sessionWork = homeworkForStudentSession(
    sessionQuery.data,
    sessionsQuery.data?.sessions ?? [],
    assignmentsQuery.data ?? [],
    term,
  );
  const enteredDate =
    sessionEnteredDate(sessionWork, sessionQuery.data.homeworkTitle) ||
    storedDateLabel(sessionQuery.data.heldOn) ||
    storedDateLabel(sessionQuery.data.registeredOn);
  const rawLabel =
    sessionQuery.data.sessionDate || classDateLabel(sessionQuery.data.heldOn);
  const sessionLabel = enteredDate
    ? fill(tx("تکالیف در {date} ثبت شده", "Assignments recorded on {date}"), {
        date: presentText(enteredDate, locale),
      })
    : rawLabel === "تاریخ ثبت نشده"
      ? tx("تاریخ ثبت نشده", "Date not recorded")
      : presentText(rawLabel, locale);
  const backHref = resolvedCourseId
    ? routes.courseSession(
        resolvedCourseId,
        sessionId,
        view === "slides" ? undefined : view,
        term,
      )
    : routes.sessions;

  if (view === "attachments") {
    if (attachmentsQuery.isError) {
      notFound();
    }

    return (
      <AttachmentGallery
        mode="fullscreen"
        attachments={attachmentsQuery.data?.attachments ?? []}
        sessionLabel={sessionLabel}
        backHref={backHref}
      />
    );
  }

  if (view === "exercises") {
    if (exercisesQuery.isError) {
      notFound();
    }

    return (
      <div className="min-h-dvh bg-[#f6f7fb] px-3 py-4 sm:px-6">
        <ExerciseGallery
          exercises={exercisesQuery.data?.exercises ?? []}
          sessionLabel={sessionLabel}
        />
      </div>
    );
  }

  if (slidesQuery.isError || !slidesQuery.data) {
    notFound();
  }

  return (
    <SlideDeck
      mode="fullscreen"
      slides={toDeckSlides(slidesQuery.data.slides)}
      sessionLabel={sessionLabel}
      sessionId={sessionId}
      courseId={resolvedCourseId}
      backHref={backHref}
      homeworkTitle={sessionQuery.data.homeworkTitle}
      homeworkSource={sessionQuery.data.homeworkSource}
      homeworkNote={sessionQuery.data.homeworkNote}
      homework={sessionWork}
      absent={sessionQuery.data.attendanceStatus === "absent"}
    />
  );
}
