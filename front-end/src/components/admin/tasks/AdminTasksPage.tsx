"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Check, Plus, UserPlus } from "lucide-react";

import { AdminConfirmDelete } from "@/components/admin/AdminConfirmDelete";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { JalaliDateField } from "@/components/ui/jalali-date-field";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import {
  adminApi,
  type AdminPanelTask,
} from "@/lib/api/admin-client";
import { adminQueryKeys, useAdminTasksQuery } from "@/lib/api/admin-queries";
import { useI18n } from "@/i18n/I18nProvider";
import { audienceError } from "@/lib/api/errors";
import { formatJalali } from "@/lib/jalali";
import { adminRoutes } from "@/lib/routes";
import { announceSaved } from "@/lib/save-feedback";
import { cn } from "@/lib/utils";

type Tab = "open" | "enroll" | "done";

export function AdminTasksPage() {
  const { tx, digits, m, locale } = useI18n();
  const queryClient = useQueryClient();
  const tasksQuery = useAdminTasksQuery();
  const tasks = useMemo(
    () => tasksQuery.data?.tasks ?? [],
    [tasksQuery.data?.tasks],
  );
  const searchParams = useSearchParams();
  const focusLead = searchParams.get("lead");
  const [tab, setTab] = useState<Tab>("open");
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [composer, setComposer] = useState(false);

  const invalidate = () =>
    queryClient.invalidateQueries({ queryKey: adminQueryKeys.tasks });

  const createTask = useMutation({
    mutationFn: () =>
      adminApi.createTask({
        title: title.trim(),
        body: body.trim() || undefined,
        dueDate: dueDate || undefined,
      }),
    onSuccess: async () => {
      await invalidate();
      setTitle("");
      setBody("");
      setDueDate("");
      setComposer(false);
      announceSaved(tx("تسک برای CRM ساخته شد.", "CRM task created."), { scroll: false });
    },
  });

  const toggleDone = useMutation({
    mutationFn: (task: AdminPanelTask) =>
      adminApi.updateTask(task.id, {
        status: task.status === "done" ? "open" : "done",
      }),
    onSuccess: () => invalidate(),
  });

  const removeTask = useMutation({
    mutationFn: (id: string) => adminApi.deleteTask(id),
    onSuccess: () => invalidate(),
  });

  const focused = useMemo(
    () =>
      focusLead
        ? tasks.find((task) => task.kind === "enrollment" && task.leadId === focusLead)
        : undefined,
    [tasks, focusLead],
  );

  const grouped = useMemo(() => {
    const open = tasks.filter((task) => task.status === "open");
    return {
      open,
      enroll: open.filter((task) => task.kind === "enrollment"),
      done: tasks.filter((task) => task.status === "done"),
    };
  }, [tasks]);

  const visible =
    tab === "enroll" ? grouped.enroll : tab === "done" ? grouped.done : grouped.open;
  const [focusedTaskId, setFocusedTaskId] = useState<string | null>(null);

  if (focused && focused.id !== focusedTaskId) {
    setFocusedTaskId(focused.id);
    setTab(focused.status === "done" ? "done" : "open");
  }

  useEffect(() => {
    if (!focused) return;
    const timer = window.setTimeout(() => {
      document
        .getElementById(`task-${focused.id}`)
        ?.scrollIntoView({ behavior: "smooth", block: "center" });
    }, 50);
    return () => window.clearTimeout(timer);
  }, [focused]);

  if (tasksQuery.isPending) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-16 rounded-2xl" />
        <Skeleton className="h-72 rounded-3xl" />
      </div>
    );
  }

  if (tasksQuery.isError) {
    return (
      <div className="rounded-2xl border border-rose-200 bg-rose-50 p-8 text-center text-sm text-rose-700">
        {audienceError(
          tasksQuery.error,
          tx("تسک‌ها الان در دسترس نیست.", "Tasks aren’t available right now."),
          locale,
        )}
      </div>
    );
  }

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || createTask.isPending) return;
    createTask.mutate();
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-slate-900">
            {tx("تسک‌ها", "Tasks")}
          </h2>
          <p className="mt-0.5 text-sm text-slate-500">
            {tx(
              "مدیر کار می‌سازد؛ CRM انجام می‌دهد. ثبت‌نام‌شده‌ها خودشان اینجا می‌آیند.",
              "Admins create the work and CRM follows up. New enrollments show up here on their own.",
            )}
          </p>
        </div>
        <Button onClick={() => setComposer((v) => !v)} className="rounded-xl">
          <Plus className="size-4" />
          {tx("تسک CRM", "CRM task")}
        </Button>
      </div>

      {composer ? (
        <form
          onSubmit={submit}
          className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
        >
          <Input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={tx("مثلاً پیگیری قرارداد تبلیغات", "e.g. follow up the ad contract")}
          />
          <div className="grid gap-3 sm:grid-cols-2">
            <JalaliDateField
              value={dueDate}
              onChange={setDueDate}
              placeholder={tx("مهلت — اختیاری", "Due date — optional")}
              allowEmpty
            />
            <Textarea
              value={body}
              onChange={(e) => setBody(e.target.value)}
              rows={1}
              placeholder={tx("توضیح کوتاه برای CRM", "A short note for CRM")}
              className="min-h-12"
            />
          </div>
          {createTask.isError ? (
            <p className="text-sm text-rose-600">
              {audienceError(
                createTask.error,
                tx("ثبت تسک انجام نشد.", "Couldn’t save the task."),
                locale,
              )}
            </p>
          ) : null}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setComposer(false)}>
              {m.action.cancel}
            </Button>
            <Button type="submit" disabled={!title.trim() || createTask.isPending}>
              {tx("ثبت تسک", "Save task")}
            </Button>
          </div>
        </form>
      ) : null}

      <div className="flex gap-1 rounded-2xl bg-slate-100 p-1">
        {(
          [
            ["open", tx("باز", "Open"), grouped.open.length],
            ["enroll", tx("ثبت در سایت", "Enroll on the site"), grouped.enroll.length],
            ["done", tx("انجام‌شده", "Done"), grouped.done.length],
          ] as const
        ).map(([id, label, count]) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={cn(
              "flex-1 rounded-xl px-3 py-2 text-xs font-semibold transition",
              tab === id ? "bg-white text-slate-900 shadow-sm" : "text-slate-500",
            )}
          >
            {label}
            <span className="ms-1 tabular-nums text-slate-400">{digits(count)}</span>
          </button>
        ))}
      </div>

      {visible.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-200 bg-white px-6 py-16 text-center">
          <p className="text-sm font-medium text-slate-700">
            {tab === "enroll"
              ? tx("هنوز کسی ثبت‌نام نشده.", "No one has enrolled yet.")
              : tab === "done"
                ? tx("هنوز تسکی انجام نشده.", "No tasks are done yet.")
                : tx("تسک بازی نیست.", "No open tasks.")}
          </p>
          <p className="mt-1 text-xs text-slate-400">
            {tab === "enroll"
              ? tx(
                  "وقتی در ثبت‌نام وضعیت «ثبت‌نام شد» شود، اینجا ظاهر می‌شود.",
                  "When a registration is marked Enrolled, it shows up here.",
                )
              : tx("از دکمه بالا یک کار برای CRM بساز.", "Use the button above to create CRM work.")}
          </p>
        </div>
      ) : (
        <ul className="space-y-2">
          {visible.map((task) => (
            <TaskRow
              key={task.id}
              task={task}
              focused={focused?.id === task.id}
              onToggle={() => toggleDone.mutate(task)}
              onRemove={() => removeTask.mutate(task.id)}
            />
          ))}
        </ul>
      )}
    </div>
  );
}

function TaskRow({
  task,
  focused,
  onToggle,
  onRemove,
}: {
  task: AdminPanelTask;
  focused?: boolean;
  onToggle: () => void;
  onRemove: () => void;
}) {
  const { tx, fill } = useI18n();
  const done = task.status === "done";
  const leadHref =
    task.kind === "enrollment" && task.leadId
      ? adminRoutes.registrationLead(task.leadId)
      : null;

  return (
    <li
      id={`task-${task.id}`}
      className={cn(
        "flex items-start gap-3 rounded-2xl border bg-white p-4 transition",
        focused ? "border-brand ring-2 ring-brand/20" : "border-slate-200",
      )}
    >
      <button
        type="button"
        onClick={onToggle}
        className={cn(
          "mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-lg border transition",
          done
            ? "border-emerald-200 bg-emerald-50 text-emerald-700"
            : "border-slate-200 bg-white text-transparent hover:border-brand/40",
        )}
        aria-label={
          done ? tx("باز کردن دوباره", "Reopen") : tx("انجام شد", "Mark done")
        }
      >
        <Check className="size-4" />
      </button>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          {leadHref ? (
            <Link
              href={leadHref}
              className={cn(
                "text-sm font-semibold text-slate-900 hover:text-brand hover:underline",
                done && "text-slate-400 line-through",
              )}
            >
              {task.title}
            </Link>
          ) : (
            <p
              className={cn(
                "text-sm font-semibold text-slate-900",
                done && "text-slate-400 line-through",
              )}
            >
              {task.title}
            </p>
          )}
          {task.kind === "enrollment" ? (
            <span className="inline-flex items-center gap-1 rounded-md bg-brand/10 px-1.5 py-0.5 text-[10px] font-semibold text-brand">
              <UserPlus className="size-3" />
              {tx("ثبت در سایت", "Enroll on the site")}
            </span>
          ) : (
            <span className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-500">
              {tx("از مدیر", "From admin")}
            </span>
          )}
        </div>
        {task.body ? (
          <p className="mt-1 text-xs leading-relaxed text-slate-500">{task.body}</p>
        ) : null}
        <div className="mt-2 flex flex-wrap gap-3 text-[11px] text-slate-400">
          {task.phone ? (
            <a href={`tel:${task.phone}`} className="hover:text-brand" dir="ltr">
              {task.phone}
            </a>
          ) : null}
          {task.dueDate ? (
            <span>
              {fill(tx("مهلت {date}", "Due {date}"), {
                date: formatJalali(task.dueDate),
              })}
            </span>
          ) : null}
          {leadHref ? (
            <Link href={leadHref} className="font-medium text-brand hover:underline">
              {tx("پرونده ثبت‌نام", "Registration file")}
            </Link>
          ) : null}
        </div>
      </div>
      <AdminConfirmDelete
        title={tx("حذف این تسک؟", "Delete this task?")}
        description={tx("از فهرست CRM برداشته می‌شود.", "It will be removed from the CRM list.")}
        onConfirm={onRemove}
      />
    </li>
  );
}
