"use client";

import { useEffect, useState } from "react";
import { ChevronDown, Search } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import {
  type LessonLogLesson,
  type LessonLogSession,
  type LessonLogStudent,
  type LessonLogParams,
} from "@/lib/api/admin-client";
import { useAdminLessonLogQuery } from "@/lib/api/admin-queries";
import { useI18n } from "@/i18n/I18nProvider";
import { localizedPersonName } from "@/lib/teacher-studio";
import type { Locale } from "@/i18n/types";
import { audienceError } from "@/lib/api/errors";
import { formatDateTimeFa } from "@/lib/format";
import { formatJalali } from "@/lib/jalali";
import { cn } from "@/lib/utils";

const ALL = "all";

function wasEdited(item: LessonLogLesson) {
  return (
    new Date(item.updatedAt).getTime() - new Date(item.enteredAt).getTime() >
    60_000
  );
}

type LogCopy = {
  tx: (fa: string, en: string) => string;
  digits: (value: string | number) => string;
  fill: (template: string, vars: Record<string, string | number>) => string;
  locale: Locale;
};

function sessionLabel(session: LessonLogSession, copy: LogCopy) {
  return [
    session.courseTitle,
    session.heldOn
      ? formatJalali(session.heldOn)
      : session.sessionNumber != null
        ? copy.fill(copy.tx("نوبت {n}", "Session {n}"), {
            n: copy.digits(session.sessionNumber),
          })
        : null,
    copy.fill(copy.tx("ترم {n}", "Term {n}"), { n: copy.digits(session.term) }),
  ]
    .filter(Boolean)
    .join(" · ");
}

function latestSessionLabel(student: LessonLogStudent, copy: LogCopy) {
  const session = student.sessions[student.sessions.length - 1];
  if (!session) return "";
  if (session.heldOn) {
    return copy.fill(copy.tx("تا {date}", "Through {date}"), {
      date: formatJalali(session.heldOn),
    });
  }
  if (session.sessionNumber != null) {
    return copy.fill(copy.tx("تا نوبت {n}", "Through session {n}"), {
      n: copy.digits(session.sessionNumber),
    });
  }
  return copy.fill(copy.tx("ترم {n}", "Term {n}"), { n: copy.digits(session.term) });
}

export function AdminLessonLogPage() {
  const { tx, digits, locale, dir, fill } = useI18n();
  const copy: LogCopy = { tx, digits, locale, fill };
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [teacherId, setTeacherId] = useState(ALL);
  const [studentId, setStudentId] = useState(ALL);
  const [category, setCategory] = useState(ALL);
  const [page, setPage] = useState(1);
  const [openId, setOpenId] = useState<string | null>(null);
  const filterKey = `${page}|${teacherId}|${studentId}|${category}|${debouncedSearch}`;
  const [prevFilterKey, setPrevFilterKey] = useState(filterKey);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      const next = search.trim();
      setDebouncedSearch((current) => {
        if (current !== next) setPage(1);
        return next;
      });
    }, 300);
    return () => window.clearTimeout(timer);
  }, [search]);

  if (filterKey !== prevFilterKey) {
    setPrevFilterKey(filterKey);
    setOpenId(null);
  }

  const params: LessonLogParams = {
    page,
    limit: 20,
    search: debouncedSearch || undefined,
    teacherId: teacherId === ALL ? undefined : teacherId,
    studentId: studentId === ALL ? undefined : studentId,
    category: category === ALL ? undefined : category,
  };
  const logQuery = useAdminLessonLogQuery(params);
  const data = logQuery.data;
  const studentTotal = data?.meta.total ?? 0;

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-2xl font-bold tracking-tight text-slate-900">
          {tx("لاگ درس‌ها", "Lesson log")}
        </h2>
        <p className="mt-0.5 text-sm text-slate-500">
          {tx(
            "هنرجوها به ترتیب نام زیر استادشان هستند. درس‌های هر نفر با باز کردن ردیف دیده می‌شود.",
            "Students are listed by name under their teacher. Open a row to see each person’s lessons.",
          )}
        </p>
      </div>

      <div className="grid gap-3 rounded-3xl border border-slate-200 bg-white p-4 shadow-sm sm:grid-cols-2 xl:grid-cols-4">
        <label className="relative sm:col-span-2 xl:col-span-1">
          <Search className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
          <Input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder={tx(
              "جستجوی استاد، هنرجو، کتاب یا درس",
              "Search teacher, student, book, or lesson",
            )}
            className="h-10 rounded-xl ps-9"
          />
        </label>
        <Select
          value={teacherId}
          onValueChange={(value) => {
            setTeacherId(value);
            setPage(1);
          }}
        >
          <SelectTrigger className="h-10 rounded-xl">
            <SelectValue placeholder={tx("همه استادها", "All teachers")} />
          </SelectTrigger>
          <SelectContent dir={dir} className="max-h-72">
            <SelectItem value={ALL}>{tx("همه استادها", "All teachers")}</SelectItem>
            {(data?.teachers ?? []).map((teacher) => (
              <SelectItem key={teacher.id} value={teacher.id}>
                {localizedPersonName(teacher, locale)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select
          value={studentId}
          onValueChange={(value) => {
            setStudentId(value);
            setPage(1);
          }}
        >
          <SelectTrigger className="h-10 rounded-xl">
            <SelectValue placeholder={tx("همه هنرجوها", "All students")} />
          </SelectTrigger>
          <SelectContent dir={dir} className="max-h-72">
            <SelectItem value={ALL}>{tx("همه هنرجوها", "All students")}</SelectItem>
            {(data?.students ?? []).map((student) => (
              <SelectItem key={student.id} value={student.id}>
                {localizedPersonName(student, locale)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select
          value={category}
          onValueChange={(value) => {
            setCategory(value);
            setPage(1);
          }}
        >
          <SelectTrigger className="h-10 rounded-xl">
            <SelectValue placeholder={tx("همه محورها", "All tracks")} />
          </SelectTrigger>
          <SelectContent dir={dir}>
            <SelectItem value={ALL}>{tx("همه محورها", "All tracks")}</SelectItem>
            {(data?.categories ?? []).map((item) => (
              <SelectItem key={item} value={item}>
                {item}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {logQuery.isPending ? (
        <div className="space-y-3">
          <Skeleton className="h-14 rounded-3xl" />
          <Skeleton className="h-14 rounded-3xl" />
          <Skeleton className="h-14 rounded-3xl" />
        </div>
      ) : logQuery.isError ? (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 p-8 text-center text-sm text-rose-700">
          {audienceError(
            logQuery.error,
            tx("لاگ درس‌ها الان در دسترس نیست.", "The lesson log isn’t available right now."),
            locale,
          )}
        </div>
      ) : data && studentTotal === 0 ? (
        <div className="rounded-3xl border border-dashed border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
          {tx("درسی با این فیلتر ثبت نشده است.", "No lessons match this filter.")}
        </div>
      ) : data ? (
        <>
          <p className="text-xs text-slate-500">
            {fill(tx("{students} هنرجو · {lessons} درس", "{students} students · {lessons} lessons"), {
              students: digits(studentTotal),
              lessons: digits(data.lessonCount),
            })}
          </p>
          <div className="space-y-4">
            {data.groups.map((group) => (
              <section
                key={group.teacher.id}
                className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm"
              >
                <header className="border-b border-slate-100 bg-slate-50 px-4 py-3">
                  <h3 className="text-sm font-bold text-slate-900">
                    {localizedPersonName(group.teacher, locale)}
                  </h3>
                </header>
                <ul>
                  {group.students.map((student) => (
                    <StudentRow
                      key={student.id}
                      student={student}
                      open={openId === student.id}
                      copy={copy}
                      onToggle={() =>
                        setOpenId((current) =>
                          current === student.id ? null : student.id,
                        )
                      }
                    />
                  ))}
                </ul>
              </section>
            ))}
          </div>
          {data.meta.totalPages > 1 ? (
            <div className="flex items-center justify-between gap-3">
              <Button
                type="button"
                variant="outline"
                className="rounded-xl"
                disabled={!data.meta.hasPrevPage}
                onClick={() => setPage((current) => Math.max(1, current - 1))}
              >
                {tx("قبلی", "Previous")}
              </Button>
              <p className="text-sm text-slate-500">
                {fill(tx("صفحه {page} از {total}", "Page {page} of {total}"), {
                  page: digits(data.meta.page),
                  total: digits(data.meta.totalPages),
                })}
              </p>
              <Button
                type="button"
                variant="outline"
                className="rounded-xl"
                disabled={!data.meta.hasNextPage}
                onClick={() => setPage((current) => current + 1)}
              >
                {tx("بعدی", "Next")}
              </Button>
            </div>
          ) : null}
        </>
      ) : null}
    </div>
  );
}

function StudentRow({
  student,
  open,
  copy,
  onToggle,
}: {
  student: LessonLogStudent;
  open: boolean;
  copy: LogCopy;
  onToggle: () => void;
}) {
  const { locale } = useI18n();
  return (
    <li className="border-b border-slate-100 last:border-b-0">
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        className="flex w-full items-center gap-3 px-4 py-3 text-start transition hover:bg-slate-50"
      >
        <ChevronDown
          className={cn(
            "size-4 shrink-0 text-slate-400 transition-transform",
            open && "rotate-180",
          )}
        />
        <span className="min-w-0 flex-1 truncate text-sm font-semibold text-slate-900">
          {localizedPersonName(student.student, locale)}
        </span>
        <span className="shrink-0 text-xs text-slate-500">
          {latestSessionLabel(student, copy)}
        </span>
        <span className="shrink-0 rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
          {copy.fill(copy.tx("{count} درس", "{count} lessons"), {
            count: copy.digits(student.lessonCount),
          })}
        </span>
      </button>
      {open ? (
        <div className="space-y-3 bg-slate-50/70 px-4 py-3 sm:px-11">
          {student.sessions.map((session) => (
            <div key={session.id}>
              <p className="mb-1.5 text-[11px] font-semibold text-slate-500">
                {sessionLabel(session, copy)}
              </p>
              <ul className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
                {session.lessons.map((lesson) => (
                  <li
                    key={lesson.id}
                    className="border-b border-slate-100 px-3 py-2 last:border-b-0"
                  >
                    <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
                      <span className="rounded-md bg-brand/10 px-1.5 py-0.5 text-[10px] font-semibold text-brand">
                        {lesson.category || copy.tx("درس", "Lesson")}
                      </span>
                      <span className="text-sm font-medium text-slate-800">
                        {lesson.title || copy.tx("بدون عنوان", "Untitled")}
                      </span>
                      <span className="text-sm text-slate-600">
                        {lesson.lessons || "—"}
                      </span>
                      <span className="ms-auto text-[11px] text-slate-400">
                        {formatDateTimeFa(
                          wasEdited(lesson) ? lesson.updatedAt : lesson.enteredAt,
                          copy.locale,
                        )}
                        {wasEdited(lesson) ? copy.tx(" · ویرایش", " · edited") : ""}
                      </span>
                    </div>
                    {lesson.note ? (
                      <p className="mt-1 text-xs leading-relaxed text-slate-500">
                        {lesson.note}
                      </p>
                    ) : null}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      ) : null}
    </li>
  );
}
