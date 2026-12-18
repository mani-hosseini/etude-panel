"use client";

import { Minus, Plus } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useI18n } from "@/i18n/I18nProvider";
import { formatJalali } from "@/lib/jalali";
import { cn } from "@/lib/utils";
import {
  AXES,
  MAX_LESSONS,
  MAX_ROWS,
  categoryLabel,
  exerciseLabel,
  type Axis,
  type Draft,
  type Drafts,
} from "./session-work";

export function SessionExerciseForm({
  drafts,
  addingBook,
  setAddingBook,
  newTitle,
  setNewTitle,
  titleOptionsFor,
  patchDraft,
  rememberTitle,
  persistCustomTitle,
  patchLesson,
  removeLesson,
  addLesson,
  removeDraft,
  addDraft,
  canSubmit,
  pendingCount,
  saving,
  heldOn,
  error,
  message,
  onSubmit,
}: {
  drafts: Drafts;
  addingBook: { axis: Axis; rowId: string } | null;
  setAddingBook: (
    value:
      | { axis: Axis; rowId: string }
      | null
      | ((
          current: { axis: Axis; rowId: string } | null,
        ) => { axis: Axis; rowId: string } | null),
  ) => void;
  newTitle: string;
  setNewTitle: (value: string) => void;
  titleOptionsFor: (axis: Axis) => string[];
  patchDraft: (axis: Axis, rowId: string, patch: Partial<Draft>) => void;
  rememberTitle: (axis: Axis, value: string) => void;
  persistCustomTitle: (axis: Axis, rowId: string, value: string) => void;
  patchLesson: (
    axis: Axis,
    rowId: string,
    lessonId: string,
    value: string,
  ) => void;
  removeLesson: (axis: Axis, rowId: string, lessonId: string) => void;
  addLesson: (axis: Axis, rowId: string) => void;
  removeDraft: (axis: Axis, rowId: string) => void;
  addDraft: (axis: Axis) => void;
  canSubmit: boolean;
  pendingCount: number;
  saving: boolean;
  heldOn: string;
  error: string | null;
  message: string | null;
  onSubmit: () => void;
}) {
  const { tx, digits, locale, fill } = useI18n();
  return (
<form
  className="space-y-3"
  onSubmit={(event) => {
    event.preventDefault();
    if (canSubmit) onSubmit();
  }}
>
  <div className="grid gap-3 sm:grid-cols-2">
    {AXES.map((axis) => {
      const rows = drafts[axis];
      const options = titleOptionsFor(axis);
      const canAdd = rows.length < MAX_ROWS;
      return (
        <div
          key={axis}
          className={cn(
            "space-y-2 rounded-2xl border border-border/80 p-3",
            axis === "قطعه" && "sm:col-span-2",
          )}
        >
          <p className="text-xs font-semibold text-navy">
            {categoryLabel(axis, tx)}
          </p>
          <div className="space-y-3">
            {rows.map((row, index) => {
              const lessons =
                Array.isArray(row.lessons) && row.lessons.length > 0
                  ? row.lessons
                  : [{ id: `${row.id}-lesson`, value: "" }];
              return (
              <div
                key={row.id}
                className={cn(
                  "space-y-2",
                  index > 0 && "border-t border-dashed border-border/80 pt-3",
                )}
              >
                {axis === "قطعه" ? (
                  <div className="flex items-center gap-2">
                    <Input
                      value={row.title}
                      onChange={(event) =>
                        patchDraft(axis, row.id, {
                          title: event.target.value,
                        })
                      }
                      placeholder={
                        index === 0
                          ? tx("نام قطعه", "Piece name")
                          : tx("قطعه بعدی", "Next piece")
                      }
                    />
                    {rows.length > 1 ? (
                      <button
                        type="button"
                        onClick={() => removeDraft(axis, row.id)}
                        className="inline-flex size-9 shrink-0 items-center justify-center rounded-xl text-muted-foreground ring-1 ring-border hover:text-destructive"
                        aria-label={tx("حذف قطعه", "Remove piece")}
                      >
                        <Minus className="size-4" />
                      </button>
                    ) : null}
                  </div>
                ) : (
                  <>
                    <div className="flex flex-wrap gap-1.5">
                      {options.map((item) => (
                        <button
                          key={item}
                          type="button"
                          onClick={() => {
                            patchDraft(axis, row.id, { title: item });
                            rememberTitle(axis, item);
                            setAddingBook(null);
                          }}
                          className={cn(
                            "rounded-full px-2.5 py-1 text-[11px] font-medium ring-1 transition",
                            row.title === item
                              ? "bg-brand-50 text-navy ring-brand"
                              : "bg-white text-muted-foreground ring-border hover:text-navy",
                          )}
                        >
                          {exerciseLabel(item, locale)}
                        </button>
                      ))}
                      <button
                        type="button"
                        onClick={() =>
                          setAddingBook((current) =>
                            current?.axis === axis &&
                            current.rowId === row.id
                              ? null
                              : { axis, rowId: row.id },
                          )
                        }
                        className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] text-muted-foreground ring-1 ring-dashed ring-border hover:text-navy"
                      >
                        <Plus className="size-3" />
                        {tx("جدید", "New")}
                      </button>
                    </div>
                    {addingBook?.axis === axis &&
                    addingBook.rowId === row.id ? (
                      <div className="flex gap-2">
                        <Input
                          value={newTitle}
                          onChange={(event) =>
                            setNewTitle(event.target.value)
                          }
                          placeholder={tx("عنوان جدید", "New title")}
                          autoFocus
                          onKeyDown={(event) => {
                            if (event.key === "Enter") {
                              event.preventDefault();
                              persistCustomTitle(
                                axis,
                                row.id,
                                newTitle,
                              );
                            }
                          }}
                        />
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          className="shrink-0"
                          disabled={!newTitle.trim()}
                          onClick={() =>
                            persistCustomTitle(
                              axis,
                              row.id,
                              newTitle,
                            )
                          }
                        >
                          {tx("افزودن", "Add")}
                        </Button>
                      </div>
                    ) : null}
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="shrink-0 text-sm font-medium text-navy">
                        {tx("درس", "Lesson")}
                      </span>
                      {lessons.map((lesson, lessonIndex) => (
                        <div
                          key={lesson.id}
                          className="flex items-center gap-1"
                        >
                          <Input
                            value={lesson.value}
                            onChange={(event) =>
                              patchLesson(
                                axis,
                                row.id,
                                lesson.id,
                                event.target.value,
                              )
                            }
                            inputMode="numeric"
                            placeholder={lessonIndex === 0 ? digits(4) : ""}
                            className="h-11 w-16 text-center text-base"
                            autoComplete="off"
                          />
                          {lessons.length > 1 ? (
                            <button
                              type="button"
                              onClick={() =>
                                removeLesson(axis, row.id, lesson.id)
                              }
                              className="inline-flex size-9 shrink-0 items-center justify-center rounded-full text-muted-foreground ring-1 ring-border hover:text-destructive"
                              aria-label={tx("حذف درس", "Remove lesson")}
                            >
                              <Minus className="size-4" />
                            </button>
                          ) : null}
                        </div>
                      ))}
                      <button
                        type="button"
                        disabled={lessons.length >= MAX_LESSONS}
                        onClick={() => addLesson(axis, row.id)}
                        className="inline-flex size-9 shrink-0 items-center justify-center rounded-full text-navy ring-1 ring-border hover:bg-brand-50 disabled:opacity-40"
                        aria-label={tx("افزودن درس", "Add lesson")}
                      >
                        <Plus className="size-4" />
                      </button>
                      {rows.length > 1 ? (
                        <button
                          type="button"
                          onClick={() => removeDraft(axis, row.id)}
                          className="text-[11px] text-muted-foreground hover:text-destructive"
                        >
                          {tx("حذف تمرین", "Remove exercise")}
                        </button>
                      ) : null}
                    </div>
                  </>
                )}
              </div>
              );
            })}
          </div>
          <button
            type="button"
            disabled={!canAdd}
            onClick={() => addDraft(axis)}
            className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-medium text-navy ring-1 ring-dashed ring-brand/40 hover:bg-brand-50 disabled:opacity-40"
          >
            <Plus className="size-3" />
            {axis === "قطعه"
              ? tx("قطعه", "Piece")
              : tx("تمرین", "Exercise")}
          </button>
        </div>
      );
    })}
  </div>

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

  <div className="flex flex-wrap items-center gap-2 border-t border-border pt-4">
    <Button type="submit" disabled={!canSubmit}>
      {saving
        ? tx("در حال ثبت…", "Saving…")
        : pendingCount > 1
          ? fill(tx("ثبت {count} تمرین", "Save {count} exercises"), {
              count: digits(pendingCount),
            })
          : heldOn
            ? fill(tx("ثبت تمرین {date}", "Save exercise {date}"), {
                date: formatJalali(heldOn, "—", locale),
              })
            : tx("ثبت تمرین", "Save exercise")}
    </Button>
  </div>
</form>
  );
}
