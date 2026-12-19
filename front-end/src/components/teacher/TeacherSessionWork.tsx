"use client";

import { useEffect, useMemo, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { RotateCcw } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { JalaliDateField } from "@/components/ui/jalali-date-field";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useI18n } from "@/i18n/I18nProvider";
import { ApiError } from "@/lib/api/client";
import { audienceError } from "@/lib/api/errors";
import {
  studioApi,
  type StudioAssignment,
  type StudioStudentSession,
} from "@/lib/api/studio";
import { studioKeys } from "@/lib/api/studio-queries";
import { calendarApi } from "@/lib/api/calendar";
import { buildLocalNow } from "@/lib/calendar/local";
import { formatJalali } from "@/lib/jalali";
import { teacherSessionStatus } from "@/lib/session-access";
import {
  assignmentsForSession,
  nextOpenTeacherSessionId,
  previousSessionForReview,
} from "@/lib/teacher-studio";
import { announceSaved } from "@/lib/save-feedback";
import { cn } from "@/lib/utils";
import { SessionExerciseForm } from "@/components/teacher/SessionExerciseForm";
import { useHydrated } from "@/hooks/useHydrated";
import {
  AXES,
  CLASS_MARKS,
  DEFAULT_TITLES,
  LAST_TITLES_KEY,
  MAX_LESSONS,
  MAX_ROWS,
  TITLES_STORAGE_KEY,
  categoryLabel,
  collectItems,
  exerciseLabel,
  initialDrafts,
  makeDraft,
  makeLesson,
  readAbsenceDates,
  readCustomTitles,
  readLastTitles,
  rememberAbsenceDate,
  sessionOptionLabel,
  uniqueTitles,
  type AttendanceStatus,
  type Axis,
  type Draft,
  type Drafts,
  type SessionLabelCopy,
} from "@/components/teacher/session-work";


export function TeacherSessionWork({
  studentId,
  sessions,
  assignments,
  sessionId,
  term,
  onSessionIdChange,
  onLastSessionSaved,
}: {
  studentId: string;
  sessions: StudioStudentSession[];
  assignments: StudioAssignment[];
  sessionId: string;
  term?: number;
  onSessionIdChange: (id: string) => void;
  onLastSessionSaved?: () => void;
}) {
  const queryClient = useQueryClient();
  const { tx, digits, locale, m, fill } = useI18n();
  const noSession = tx("جلسه‌ای انتخاب نشده", "No session selected");
  const dateRequired = tx(
    "تاریخ این کلاس را وارد کنید.",
    "Enter the date for this class.",
  );
  const needExercise = tx(
    "حداقل یک تمرین را کامل کنید.",
    "Complete at least one exercise.",
  );
  const noLastWeekSession = tx(
    "جلسه‌ای برای هفته گذشته پیدا نشد.",
    "No session was found for last week.",
  );
  const noLastWeekWork = tx(
    "برای هفته گذشته تمرینی ثبت نشده است.",
    "No exercises were saved for last week.",
  );
  const alreadyCopied = tx(
    "تمرین‌های هفته گذشته قبلاً برای این جلسه ثبت شده‌اند.",
    "Last week’s exercises are already saved for this session.",
  );
  const accessLabel: Record<string, string> = {
    available: tx("در دسترس", "Available"),
    upcoming: tx("به‌زودی", "Coming up"),
    locked: tx("قفل", "Locked"),
  };
  const sessionCopy: SessionLabelCopy = {
    noDate: tx("بدون تاریخ", "No date"),
    missed: tx("کلاس تشکیل نشد", "Class not held"),
    current: tx("نوبت جاری", "Current turn"),
    saved: tx("ثبت‌شده", "Saved"),
    access: accessLabel,
  };
  const session =
    sessions.find((item) => item.id === sessionId) ??
    (sessionId ? null : sessions[0] ?? null);
  const [drafts, setDrafts] = useState<Drafts>(initialDrafts);
  const [customTitles, setCustomTitles] = useState(readCustomTitles);
  const [addingBook, setAddingBook] = useState<{
    axis: Axis;
    rowId: string;
  } | null>(null);
  const [newTitle, setNewTitle] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const sessionKey = session?.id ?? "";
  const sessionHeldOn = session?.heldOn ?? "";
  const [heldOn, setHeldOn] = useState(sessionHeldOn);
  const [absenceDates, setAbsenceDates] = useState<Record<string, string>>({});
  const hydrated = useHydrated();
  const [storageReady, setStorageReady] = useState(false);
  const [prevSessionKey, setPrevSessionKey] = useState(sessionKey);
  const [prevSessionHeldOn, setPrevSessionHeldOn] = useState(sessionHeldOn);

  if (hydrated && !storageReady) {
    setStorageReady(true);
    setCustomTitles(readCustomTitles());
    setAbsenceDates(readAbsenceDates());
    setDrafts(initialDrafts());
  }

  if (sessionKey !== prevSessionKey) {
    setPrevSessionKey(sessionKey);
    setPrevSessionHeldOn(sessionHeldOn);
    setHeldOn(sessionHeldOn);
    setDrafts(initialDrafts());
    setAddingBook(null);
    setNewTitle("");
    setMessage(null);
    setError(null);
  } else if (sessionHeldOn !== prevSessionHeldOn) {
    setPrevSessionHeldOn(sessionHeldOn);
    if (sessionHeldOn) setHeldOn(sessionHeldOn);
  }

  useEffect(() => {
    if (session?.heldOn) return;
    let cancelled = false;
    void calendarApi
      .now("panel")
      .then((now) => {
        if (!cancelled) setHeldOn(now.gregorian.text);
      })
      .catch(() => {
        if (!cancelled) setHeldOn(buildLocalNow(Date.now()).gregorian.text);
      });
    return () => {
      cancelled = true;
    };
  }, [session?.id, session?.heldOn]);
  const currentAttendance = useMemo(
    () => (session?.attendance as AttendanceStatus | null) ?? null,
    [session],
  );

  const sessionAssignments = assignmentsForSession(
    assignments,
    session,
    term,
  );
  const isLastSession = Boolean(
    session &&
      !sessions.some(
        (item) =>
          item.courseId === session.courseId &&
          item.number === session.number + 1,
      ),
  );

  const titleOptionsFor = (axis: Axis) =>
    uniqueTitles(
      DEFAULT_TITLES[axis],
      customTitles[axis],
      assignments
        .filter((item) => item.category === axis)
        .map((item) => item.title),
    );

  const patchDraft = (axis: Axis, rowId: string, patch: Partial<Draft>) => {
    setDrafts((current) => ({
      ...current,
      [axis]: current[axis].map((row) =>
        row.id === rowId ? { ...row, ...patch } : row,
      ),
    }));
  };

  const addDraft = (axis: Axis) => {
    setDrafts((current) => {
      if (current[axis].length >= MAX_ROWS) return current;
      return {
        ...current,
        [axis]: [...current[axis], makeDraft("")],
      };
    });
  };

  const addLesson = (axis: Axis, rowId: string) => {
    setDrafts((current) => ({
      ...current,
      [axis]: current[axis].map((row) =>
        row.id === rowId && row.lessons.length < MAX_LESSONS
          ? { ...row, lessons: [...row.lessons, makeLesson()] }
          : row,
      ),
    }));
  };

  const patchLesson = (axis: Axis, rowId: string, lessonId: string, value: string) => {
    setDrafts((current) => ({
      ...current,
      [axis]: current[axis].map((row) =>
        row.id !== rowId
          ? row
          : {
              ...row,
              lessons: row.lessons.map((lesson) =>
                lesson.id === lessonId ? { ...lesson, value } : lesson,
              ),
            },
      ),
    }));
  };

  const removeLesson = (axis: Axis, rowId: string, lessonId: string) => {
    setDrafts((current) => ({
      ...current,
      [axis]: current[axis].map((row) => {
        if (row.id !== rowId) return row;
        if (row.lessons.length <= 1) {
          return { ...row, lessons: [makeLesson()] };
        }
        return {
          ...row,
          lessons: row.lessons.filter((lesson) => lesson.id !== lessonId),
        };
      }),
    }));
  };

  const removeDraft = (axis: Axis, rowId: string) => {
    setDrafts((current) => {
      if (current[axis].length <= 1) {
        return {
          ...current,
          [axis]: [
            makeDraft(axis === "قطعه" ? "" : current[axis][0]?.title ?? ""),
          ],
        };
      }
      return {
        ...current,
        [axis]: current[axis].filter((row) => row.id !== rowId),
      };
    });
    setAddingBook((current) =>
      current?.axis === axis && current.rowId === rowId ? null : current,
    );
  };

  const rememberTitle = (axis: Axis, value: string) => {
    const trimmed = value.trim();
    if (!trimmed) return;
    const next = { ...readLastTitles(), [axis]: trimmed };
    if (typeof window !== "undefined") {
      window.localStorage.setItem(LAST_TITLES_KEY, JSON.stringify(next));
    }
  };

  const persistCustomTitle = (axis: Axis, rowId: string, value: string) => {
    const trimmed = value.trim();
    if (!trimmed) return;
    setCustomTitles((current) => {
      const next = {
        ...current,
        [axis]: uniqueTitles(current[axis] ?? [], [trimmed]),
      };
      if (typeof window !== "undefined") {
        window.localStorage.setItem(TITLES_STORAGE_KEY, JSON.stringify(next));
      }
      return next;
    });
    patchDraft(axis, rowId, { title: trimmed });
    rememberTitle(axis, trimmed);
    setAddingBook(null);
    setNewTitle("");
  };

  const refresh = () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: studioKeys.student(studentId) }),
      queryClient.invalidateQueries({ queryKey: studioKeys.assignments }),
      queryClient.invalidateQueries({ queryKey: studioKeys.overview }),
      queryClient.invalidateQueries({ queryKey: studioKeys.today }),
    ]);

  const stay = (text: string) => {
    setError(null);
    setMessage(text);
    announceSaved(text, { scroll: false });
  };

  const mark = useMutation({
    mutationFn: (attendance: AttendanceStatus) => {
      if (!session) throw new Error(noSession);
      if (!heldOn) {
        throw new Error(dateRequired);
      }
      if (attendance === "absent") {
        setAbsenceDates(rememberAbsenceDate(session.id, heldOn));
      }
      return studioApi.saveSessionWork(session.id, {
        studentId,
        attendance,
        heldOn,
        ...(term != null ? { term } : {}),
      });
    },
    onSuccess: async (_result, attendance) => {
      if (attendance === "absent" && session) {
        const nextId = nextOpenTeacherSessionId(sessions, session);
        onSessionIdChange(nextId ?? session.id);
        const when = heldOn ? formatJalali(heldOn, "—", locale) : "";
        stay(
          nextId
            ? when
              ? fill(
                  tx(
                    "در {when} کلاس تشکیل نشد. جلسه بعد برای همین هنرجو باز شد.",
                    "On {when} the class was not held. The next session is open for this student.",
                  ),
                  { when },
                )
              : tx(
                  "کلاس تشکیل نشد. جلسه بعد برای همین هنرجو باز شد.",
                  "The class was not held. The next session is open for this student.",
                )
            : when
              ? fill(
                  tx(
                    "در {when} کلاس تشکیل نشد. جلسه برای هنرجو باز می‌شود و پیام غیبت را می‌بیند؛ تکلیفی داده نمی‌شود.",
                    "On {when} the class was not held. The session opens for the student with an absence note, and no work is assigned.",
                  ),
                  { when },
                )
              : tx(
                  "کلاس تشکیل نشد. جلسه برای هنرجو باز می‌شود و پیام غیبت را می‌بیند؛ تکلیفی داده نمی‌شود.",
                  "The class was not held. The session opens for the student with an absence note, and no work is assigned.",
                ),
        );
      } else if (attendance === "offline") {
        if (session) onSessionIdChange(session.id);
        stay(
          tx(
            "کلاس آفلاین ثبت شد و این جلسه برای همین هنرجو باز شد.",
            "The offline class was saved and this session is open for this student.",
          ),
        );
      } else {
        if (session) onSessionIdChange(session.id);
        stay(
          tx(
            "کلاس تشکیل شد و این جلسه برای همین هنرجو باز شد.",
            "The class was held and this session is open for this student.",
          ),
        );
      }
      await refresh();
    },
    onError: (err) => {
      setMessage(null);
      setError(
        err instanceof Error && err.message === dateRequired
          ? err.message
          : audienceError(
              err,
              tx("ثبت حضور انجام نشد.", "Attendance could not be saved."),
              locale,
            ),
      );
    },
  });

  const create = useMutation({
    mutationFn: async () => {
      if (!session) throw new Error(noSession);
      const items = collectItems(drafts);
      if (items.length === 0) {
        throw new Error(needExercise);
      }
      const payload = {
        courseId: session.courseId,
        sessionId: session.id,
        studentIds: [studentId],
        dueLabel: heldOn ? formatJalali(heldOn) : "کلاس بعد",
        ...(term != null ? { term } : {}),
        items: items.map(({ category, title, source, sources }) => ({
          category,
          title,
          source,
          sources,
        })),
      };
      const sourceOnlyItems = payload.items.map(
        ({ category, title, source }) => ({ category, title, source }),
      );
      let created: { saved: number; assignments: unknown[] };
      try {
        created = await studioApi.createAssignments(payload);
      } catch (err) {
        if (
          !(err instanceof ApiError) ||
          (err.status !== 404 && err.status !== 405 && err.status !== 400)
        ) {
          throw err;
        }
        try {
          created = await studioApi.createAssignments({
            ...payload,
            items: sourceOnlyItems,
          });
        } catch (retryErr) {
          if (
            !(retryErr instanceof ApiError) ||
            (retryErr.status !== 404 &&
              retryErr.status !== 405 &&
              retryErr.status !== 400)
          ) {
            throw retryErr;
          }
          const assignments = [];
          for (const item of sourceOnlyItems) {
            assignments.push(
              await studioApi.createAssignment({
                courseId: payload.courseId,
                sessionId: payload.sessionId,
                studentIds: payload.studentIds,
                dueLabel: payload.dueLabel,
                term: payload.term,
                category: item.category,
                title: item.title,
                source: item.source,
              }),
            );
          }
          created = { saved: assignments.length, assignments };
        }
      }
      try {
        await studioApi.confirmSession(studentId, session.id);
      } catch {
        /* homework already saved; confirm is implied */
      }
      return created;
    },
    onSuccess: async (result) => {
      if (session && !isLastSession) onSessionIdChange(session.id);
      for (const axis of AXES) {
        if (axis === "قطعه") continue;
        const kept = drafts[axis].find((row) => row.title.trim())?.title;
        if (kept) rememberTitle(axis, kept);
      }
      setDrafts((current) => {
        const next = { ...current };
        for (const axis of AXES) {
          const keptTitle =
            axis === "قطعه"
              ? ""
              : current[axis].find((row) => row.title.trim())?.title ?? "";
          next[axis] = [makeDraft(keptTitle)];
        }
        return next;
      });
      setAddingBook(null);
      setNewTitle("");
      const when = heldOn
        ? formatJalali(heldOn, "—", locale)
        : tx("این تاریخ", "this date");
      stay(
        result.saved > 1
          ? fill(
              tx(
                "{count} تمرین برای {when} ثبت شد.",
                "{count} exercises were saved for {when}.",
              ),
              { count: digits(result.saved), when },
            )
          : fill(tx("تمرین برای {when} ثبت شد.", "The exercise was saved for {when}."), {
              when,
            }),
      );
      await refresh();
      if (isLastSession) onLastSessionSaved?.();
    },
    onError: (err) => {
      setMessage(null);
      setError(
        err instanceof Error && err.message === needExercise
          ? err.message
          : audienceError(
              err,
              tx("ثبت تمرین انجام نشد.", "The exercise could not be saved."),
              locale,
            ),
      );
    },
  });

  const repeat = useMutation({
    mutationFn: async () => {
      if (!session) throw new Error(noSession);
      const dueLabel = heldOn ? formatJalali(heldOn) : "کلاس بعد";
      const copyFromLoadedAssignments = async () => {
        const previous =
          sessions.find((item) => item.id === session.reviewSessionId) ??
          previousSessionForReview(sessions, session, term ?? 1);
        if (!previous || previous.id === session.id) {
          throw new Error(noLastWeekSession);
        }
        const sourceTerm = session.reviewTerm ?? term;
        const previousItems = assignmentsForSession(
          assignments,
          previous,
          sourceTerm,
        );
        if (previousItems.length === 0) {
          throw new Error(noLastWeekWork);
        }
        const currentItems = assignmentsForSession(assignments, session, term);
        const already = new Set(
          currentItems.map(
            (item) =>
              `${item.category.trim()}\0${item.title.trim()}\0${item.source.trim()}`,
          ),
        );
        const items = previousItems
          .filter(
            (item) =>
              !already.has(
                `${item.category.trim()}\0${item.title.trim()}\0${item.source.trim()}`,
              ),
          )
          .map((item) => ({
            category: item.category,
            title: item.title,
            ...(item.source.trim() ? { source: item.source } : {}),
          }));
        if (items.length === 0) {
          throw new Error(alreadyCopied);
        }
        const created = await studioApi.createAssignments({
          courseId: session.courseId,
          sessionId: session.id,
          studentIds: [studentId],
          dueLabel,
          ...(term != null ? { term } : {}),
          items,
        });
        try {
          await studioApi.confirmSession(studentId, session.id);
        } catch {
          /* homework already saved */
        }
        return created;
      };
      try {
        return await studioApi.repeatPreviousAssignments(session.id, {
          studentId,
          dueLabel,
          ...(term != null ? { term } : {}),
        });
      } catch (err) {
        const missingRoute =
          err instanceof ApiError &&
          (err.status === 404 ||
            err.status === 405 ||
            /cannot post/i.test(err.message));
        if (!missingRoute) throw err;
        return copyFromLoadedAssignments();
      }
    },
    onSuccess: async (result) => {
      if (session && !isLastSession) onSessionIdChange(session.id);
      const when = heldOn
        ? formatJalali(heldOn, "—", locale)
        : tx("این جلسه", "this session");
      stay(
        result.saved > 1
          ? fill(
              tx(
                "{count} تمرین هفته گذشته برای {when} ثبت شد.",
                "{count} exercises from last week were saved for {when}.",
              ),
              { count: digits(result.saved), when },
            )
          : fill(
              tx(
                "تمرین هفته گذشته برای {when} ثبت شد.",
                "Last week’s exercise was saved for {when}.",
              ),
              { when },
            ),
      );
      await refresh();
      if (isLastSession) onLastSessionSaved?.();
    },
    onError: (err) => {
      setMessage(null);
      setError(
        audienceError(
          err,
          tx(
            "تکرار تمرین‌های هفته گذشته انجام نشد.",
            "Last week’s exercises could not be repeated.",
          ),
          locale,
        ),
      );
    },
  });

  const remove = useMutation({
    mutationFn: (id: string) => studioApi.deleteAssignment(id),
    onSuccess: async () => {
      announceSaved(tx("تمرین حذف شد.", "Exercise removed."), { scroll: false });
      await refresh();
    },
  });

  const pendingItems = collectItems(drafts);
  const canSubmit = pendingItems.length > 0 && !create.isPending;

  if (sessions.length === 0) {
    return (
      <p className="py-6 text-center text-sm text-muted-foreground">
        {tx(
          "برای این هنرجو جلسه‌ای در کلاس‌های شما نیست.",
          "This student has no session in your classes.",
        )}
      </p>
    );
  }

  return (
    <div className="space-y-6">
      <WorkBlock
        title={tx("تاریخ برگزاری", "Class date")}
        hint={tx(
          "تاریخ همان روز را بزنید؛ چه کلاس تشکیل شده باشد چه نشده باشد.",
          "Pick the date of that day, whether the class was held or not.",
        )}
      >
      <div className="grid gap-3 sm:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)] sm:items-end">
        <div>
          <Label className="mb-1.5 block">{tx("تاریخ برگزاری", "Class date")}</Label>
          <JalaliDateField value={heldOn} onChange={setHeldOn} />
        </div>
        <div>
          <Label className="mb-1.5 block">
            {tx("نوبت ثبت‌شده", "Recorded session")}
          </Label>
          <Select
            value={session?.id}
            onValueChange={(value) => {
              onSessionIdChange(value);
              setMessage(null);
              setError(null);
            }}
          >
            <SelectTrigger>
              <SelectValue placeholder={tx("انتخاب نوبت", "Choose a session")} />
            </SelectTrigger>
            <SelectContent>
              {sessions.map((item) => (
                <SelectItem key={item.id} value={item.id}>
                  {sessionOptionLabel(
                    item,
                    item.heldOn
                      ? undefined
                      : absenceDates[item.id] ||
                        (item.id === session?.id && item.attendance === "absent"
                          ? heldOn
                          : undefined),
                    sessionCopy,
                    locale,
                  )}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        {session ? (
          <p className="text-xs text-muted-foreground">
            {session.courseTitle} ·{" "}
            {accessLabel[teacherSessionStatus(session.attendance)]}
          </p>
        ) : null}
      </div>

      {session ? (
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-3 sm:max-w-2xl">
          {CLASS_MARKS.map((status) => {
            const selected = currentAttendance === status.id;
            return (
              <button
                key={status.id}
                type="button"
                disabled={mark.isPending || !heldOn}
                onClick={() => mark.mutate(status.id)}
                className={cn(
                  "rounded-2xl px-3 py-2.5 text-sm font-medium ring-1 transition disabled:opacity-60",
                  selected
                    ? status.id === "absent"
                      ? "bg-destructive text-white ring-destructive"
                      : "bg-navy text-white ring-navy"
                    : "bg-white text-muted-foreground ring-border hover:text-navy",
                )}
              >
                {status.id === "present"
                  ? tx("کلاس تشکیل شد", "Class held")
                  : status.id === "offline"
                    ? tx("کلاس آفلاین", "Offline class")
                    : tx("کلاس تشکیل نشد", "Class not held")}
              </button>
            );
          })}
        </div>
      ) : null}
      </WorkBlock>

      {currentAttendance === "absent" ? (
        <div className="space-y-3">
          <p className="rounded-xl bg-rose-50 px-3 py-2.5 text-xs leading-6 text-rose-700">
            {heldOn
              ? fill(
                  tx(
                    "در {when} کلاس تشکیل نشد. جلسه برای هنرجو باز می‌شود و پیام غیبت را می‌بیند؛ تکلیفی به او داده نمی‌شود.",
                    "On {when} the class was not held. The session opens for the student with an absence note, and no work is assigned.",
                  ),
                  { when: formatJalali(heldOn, "—", locale) },
                )
              : tx(
                  "کلاس تشکیل نشد. جلسه برای هنرجو باز می‌شود و پیام غیبت را می‌بیند؛ تکلیفی داده نمی‌شود.",
                  "The class was not held. The session opens for the student with an absence note, and no work is assigned.",
                )}
          </p>
          {error ? (
            <p className="rounded-xl bg-rose-50 px-3 py-2.5 text-sm text-rose-700">
              {error}
            </p>
          ) : null}
          {message ? (
            <p className="rounded-xl bg-emerald-50 px-3 py-2.5 text-sm text-emerald-800">
              {message}
            </p>
          ) : null}
        </div>
      ) : (
        <WorkBlock
          title={
            heldOn
              ? fill(tx("تمرین این کلاس · {date}", "This class’s exercise · {date}"), {
                  date: formatJalali(heldOn, "—", locale),
                })
              : tx("تمرین این کلاس", "This class’s exercise")
          }
          hint={
            isLastSession
              ? tx(
                  "برای هر محور چند تمرین یا قطعه بدهید و یک‌بار ثبت کنید. با ثبت تکلیف آخرین جلسه، ترم بعد باز می‌شود.",
                  "Add several exercises or pieces for each track, then save once. Saving the last session’s work opens the next term.",
                )
              : tx(
                  "کنار درس + بزنید تا شماره درس همان کتاب اضافه شود. + تمرین یک عنوان تازه باز می‌کند. یک‌بار ثبت کافی است.",
                  "Use + beside Lesson to add another lesson number for the same book. + Exercise opens a new title. One save is enough.",
                )
          }
        >
          <Button
            type="button"
            variant="outline"
            className="w-full sm:w-auto"
            disabled={repeat.isPending || create.isPending}
            onClick={() => repeat.mutate()}
          >
            <RotateCcw className={cn("size-4", repeat.isPending && "animate-spin")} />
            {repeat.isPending
              ? tx("در حال تکرار…", "Repeating…")
              : tx("تکرار تمرین‌های هفته گذشته", "Repeat last week’s exercises")}
          </Button>
          {error ? (
            <p className="rounded-xl bg-rose-50 px-3 py-2.5 text-sm text-rose-700">
              {error}
            </p>
          ) : null}
          {message ? (
            <p className="rounded-xl bg-emerald-50 px-3 py-2.5 text-sm text-emerald-800">
              {message}
            </p>
          ) : null}

          {sessionAssignments.length > 0 ? (
            <ul className="space-y-2">
              {sessionAssignments.map((item) => (
                <li
                  key={item.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-border/80 px-3 py-2"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-navy">
                      {exerciseLabel(item.title, locale)}
                      {item.source ? (
                        <span className="font-normal text-muted-foreground">
                          {" "}
                          · {exerciseLabel(item.source, locale)}
                        </span>
                      ) : null}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <Badge variant="outline">
                      {categoryLabel(item.category, tx)}
                    </Badge>
                    <button
                      type="button"
                      onClick={() => remove.mutate(item.id)}
                      className="text-[11px] text-muted-foreground hover:text-destructive"
                    >
                      {m.action.delete}
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          ) : null}

          <SessionExerciseForm
            drafts={drafts}
            addingBook={addingBook}
            setAddingBook={setAddingBook}
            newTitle={newTitle}
            setNewTitle={setNewTitle}
            titleOptionsFor={titleOptionsFor}
            patchDraft={patchDraft}
            rememberTitle={rememberTitle}
            persistCustomTitle={persistCustomTitle}
            patchLesson={patchLesson}
            removeLesson={removeLesson}
            addLesson={addLesson}
            removeDraft={removeDraft}
            addDraft={addDraft}
            canSubmit={canSubmit}
            pendingCount={pendingItems.length}
            saving={create.isPending}
            heldOn={heldOn}
            error={error}
            message={message}
            onSubmit={() => create.mutate()}
          />
        </WorkBlock>
      )}
    </div>
  );
}

function WorkBlock({
  title,
  hint,
  children,
}: {
  title: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <section className="space-y-3">
      <div>
        <h3 className="text-sm font-semibold text-navy">{title}</h3>
        {hint ? (
          <p className="mt-0.5 text-[11px] leading-5 text-muted-foreground">
            {hint}
          </p>
        ) : null}
      </div>
      {children}
    </section>
  );
}
