"use client";

import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";

import { StudentLevelSelect } from "@/components/admin/StudentLevelSelect";
import { useI18n } from "@/i18n/I18nProvider";
import { audienceError } from "@/lib/api/errors";
import { studioApi } from "@/lib/api/studio";
import { studioKeys } from "@/lib/api/studio-queries";
import { announceSaved } from "@/lib/save-feedback";
import { parseStudentLevel } from "@/lib/student-level";

export function TeacherStudentLevel({
  studentId,
  level,
}: {
  studentId: string;
  level: number | string | null | undefined;
}) {
  const queryClient = useQueryClient();
  const { tx, digits, locale, fill } = useI18n();
  const [value, setValue] = useState(String(parseStudentLevel(level)));
  const [error, setError] = useState<string | null>(null);
  const [prevLevel, setPrevLevel] = useState(level);

  if (level !== prevLevel) {
    setPrevLevel(level);
    setValue(String(parseStudentLevel(level)));
  }

  const save = useMutation({
    mutationFn: (next: number) => studioApi.setLevel(studentId, next),
    onSuccess: async (result) => {
      setError(null);
      setValue(String(result.level));
      announceSaved(
        fill(tx("سطح هنرجو {level} ذخیره شد.", "Student level {level} saved."), {
          level: digits(result.level),
        }),
      );
      await queryClient.invalidateQueries({ queryKey: studioKeys.students });
      await queryClient.invalidateQueries({ queryKey: studioKeys.overview });
      await queryClient.invalidateQueries({
        queryKey: studioKeys.student(studentId),
      });
    },
    onError: (err) => {
      setValue(String(parseStudentLevel(level)));
      setError(
        audienceError(
          err,
          tx("سطح هنرجو ذخیره نشد.", "The student level could not be saved."),
          locale,
        ),
      );
    },
  });

  return (
    <div
      className="space-y-1.5"
      onClick={(event) => {
        event.preventDefault();
        event.stopPropagation();
      }}
    >
      <StudentLevelSelect
        value={value}
        disabled={save.isPending}
        onValueChange={(next) => {
          setValue(next);
          save.mutate(Number(next));
        }}
      />
      {error ? <p className="text-[11px] text-rose-600">{error}</p> : null}
    </div>
  );
}
