"use client";

import { useMemo, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useI18n } from "@/i18n/I18nProvider";
import { audienceError } from "@/lib/api/errors";
import {
  studioApi,
  type StudioAssignment,
  type StudioStudentSession,
} from "@/lib/api/studio";
import { studioKeys } from "@/lib/api/studio-queries";
import { classDateLabel } from "@/lib/jalali";
import { PATH_TRACKS, TRACK_CATEGORY_MAP } from "@/lib/piano-path";
import { announceSaved } from "@/lib/save-feedback";
import {
  assignmentsForSession,
  previousSessionForReview,
} from "@/lib/teacher-studio";
import { cn } from "@/lib/utils";

function clampScore(value: number) {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(100, Math.round(value)));
}

function trackName(
  key: string,
  tx: (fa: string, en: string) => string,
) {
  if (key === "technique") return tx("تکنیک", "Technique");
  if (key === "theory") return tx("تئوری موسیقی", "Music theory");
  if (key === "solfege") return tx("سلفژ", "Solfège");
  if (key === "piece") return tx("قطعه", "Piece");
  return key;
}

export function TeacherSessionScores({
  studentId,
  session,
  sessions = [],
  assignments,
  term = 1,
  disabled,
}: {
  studentId: string;
  session: StudioStudentSession | null;
  sessions?: StudioStudentSession[];
  assignments: StudioAssignment[];
  term?: number;
  disabled?: boolean;
}) {
  const queryClient = useQueryClient();
  const { tx, digits, locale, fill } = useI18n();
  const reviewSession = useMemo(
    () => previousSessionForReview(sessions, session, term),
    [sessions, session, term],
  );
  const reviewTerm =
    session?.reviewTerm ??
    (session?.number === 1 && term > 1 ? term - 1 : term);
  const sessionAssignments = useMemo(
    () => assignmentsForSession(assignments, reviewSession, reviewTerm),
    [assignments, reviewSession, reviewTerm],
  );

  const rows = useMemo(
    () =>
      PATH_TRACKS.map((track) => ({
        track,
        items: sessionAssignments.filter(
          (item) =>
            (TRACK_CATEGORY_MAP[item.category] ?? "technique") === track.key,
        ),
      })),
    [sessionAssignments],
  );

  const savedScores = useMemo(() => {
    const next: Record<string, number> = {};
    for (const item of sessionAssignments) {
      const target = item.targets.find((row) => row.studentId === studentId);
      if (target) next[target.id] = clampScore(target.score ?? 0);
    }
    return next;
  }, [sessionAssignments, studentId]);

  const savedKey = Object.entries(savedScores)
    .map(([id, score]) => `${id}:${score}`)
    .join("|");

  const [drafts, setDrafts] = useState<Record<string, number>>(savedScores);
  const scoreSyncKey = `${reviewSession?.id ?? ""}|${studentId}|${savedKey}`;
  const [prevScoreSyncKey, setPrevScoreSyncKey] = useState(scoreSyncKey);

  if (scoreSyncKey !== prevScoreSyncKey) {
    setPrevScoreSyncKey(scoreSyncKey);
    setDrafts(savedScores);
  }

  const dirty = Object.entries(drafts).some(
    ([id, score]) => score !== (savedScores[id] ?? 0),
  );
  const scorableCount = Object.keys(savedScores).length;

  const save = useMutation({
    mutationFn: () =>
      studioApi.saveScores(
        Object.entries(drafts).map(([targetId, score]) => ({
          targetId,
          score: clampScore(score),
        })),
      ),
    onSuccess: async (result) => {
      announceSaved(
        result.saved === 1
          ? tx("۱ نمره از ۰ تا ۱۰۰ ثبت شد.", "1 score from 0 to 100 was saved.")
          : fill(
              tx(
                "{count} نمره از ۰ تا ۱۰۰ ثبت شد.",
                "{count} scores from 0 to 100 were saved.",
              ),
              { count: digits(result.saved) },
            ),
      );
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: studioKeys.student(studentId) }),
        queryClient.invalidateQueries({ queryKey: studioKeys.assignments }),
        queryClient.invalidateQueries({ queryKey: studioKeys.overview }),
      ]);
    },
  });

  const setScore = (targetId: string, value: number) => {
    setDrafts((prev) => ({ ...prev, [targetId]: clampScore(value) }));
  };

  if (!session) {
    return (
      <p className="text-xs text-muted-foreground">
        {tx("جلسه‌ای انتخاب نشده است.", "No session is selected.")}
      </p>
    );
  }

  if (disabled) {
    return (
      <p className="text-xs leading-6 text-muted-foreground">
        {tx(
          "کلاس تشکیل نشد؛ نمره اجرا برای این جلسه ثبت نمی‌شود.",
          "The class was not held, so no performance score is saved for this session.",
        )}
      </p>
    );
  }

  const wrappedLast =
    session.number === 1 && reviewSession != null && reviewSession.number > 1;

  if (!reviewSession || (wrappedLast && scorableCount === 0)) {
    return (
      <p className="text-xs leading-6 text-muted-foreground">
        {tx(
          "جلسه اول است. نمره تمرین‌ها از جلسه بعد ثبت می‌شود.",
          "This is the first session. Exercise scores are saved from the next session.",
        )}
      </p>
    );
  }

  if (scorableCount === 0) {
    return (
      <p className="text-xs leading-6 text-muted-foreground">
        {fill(
          tx(
            "هنوز تکلیفی برای {date} ثبت نشده تا نمره بگیرد.",
            "No work has been saved for {date} to score yet.",
          ),
          {
            date: classDateLabel(
              reviewSession.heldOn,
              tx("تاریخ ثبت نشده", "Date not saved"),
              locale,
            ),
          },
        )}
      </p>
    );
  }

  return (
    <div className="space-y-3">
      <ul className="space-y-3">
        {rows.map(({ track, items }) => (
          <li key={track.key} className="rounded-2xl border border-border/80 p-3">
            <p className="text-[11px] font-medium text-muted-foreground">
              {trackName(track.key, tx)}
            </p>
            {items.length === 0 ? (
              <p className="mt-1.5 text-sm text-muted-foreground">
                {tx("تمرینی برای این محور ثبت نشده", "No exercise saved for this track")}
              </p>
            ) : (
              <ul className="mt-2 space-y-4">
                {items.map((item) => {
                  const target = item.targets.find(
                    (row) => row.studentId === studentId,
                  );
                  if (!target) return null;
                  const score = drafts[target.id] ?? savedScores[target.id] ?? 0;
                  return (
                    <li key={item.id} className="space-y-2">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="text-sm font-medium leading-6 text-navy">
                            {item.title}
                          </p>
                          {item.source ? (
                            <p className="text-[11px] text-muted-foreground">
                              {item.source}
                            </p>
                          ) : null}
                        </div>
                        <div className="flex shrink-0 items-center gap-1.5">
                          <Input
                            type="number"
                            min={0}
                            max={100}
                            value={score}
                            className="h-9 w-16 text-center"
                            onChange={(event) =>
                              setScore(target.id, Number(event.target.value))
                            }
                          />
                          <span className="text-[11px] text-muted-foreground">
                            / {digits(100)}
                          </span>
                        </div>
                      </div>
                      <label className="block">
                        <span className="sr-only">
                          {tx("نمره با نوار پیشرفت", "Score slider")}
                        </span>
                        <span className="relative block h-2.5">
                          <span className="absolute inset-0 overflow-hidden rounded-full bg-brand-100">
                            <span
                              className="block h-full rounded-full bg-linear-to-l from-brand to-brand-600"
                              style={{ width: `${score}%` }}
                            />
                          </span>
                          <input
                            type="range"
                            min={0}
                            max={100}
                            step={1}
                            value={score}
                            onChange={(event) =>
                              setScore(target.id, Number(event.target.value))
                            }
                            className={cn(
                              "absolute inset-0 w-full cursor-pointer appearance-none bg-transparent",
                              "[&::-webkit-slider-thumb]:size-4 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-navy [&::-webkit-slider-thumb]:shadow-sm",
                              "[&::-moz-range-thumb]:size-4 [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:border-0 [&::-moz-range-thumb]:bg-navy",
                            )}
                          />
                        </span>
                      </label>
                    </li>
                  );
                })}
              </ul>
            )}
          </li>
        ))}
      </ul>

      {save.isError ? (
        <p className="text-xs text-rose-700">
          {audienceError(
            save.error,
            tx("ثبت نمرات انجام نشد.", "Scores could not be saved."),
            locale,
          )}
        </p>
      ) : null}

      <Button
        type="button"
        className="w-full"
        disabled={save.isPending || scorableCount === 0 || !dirty}
        onClick={() => save.mutate()}
      >
        {save.isPending
          ? tx("در حال ثبت…", "Saving…")
          : tx("ثبت نهایی نمرات", "Save scores")}
      </Button>
    </div>
  );
}
