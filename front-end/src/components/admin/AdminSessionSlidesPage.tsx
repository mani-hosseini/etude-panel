"use client";

import { useMemo, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Plus } from "lucide-react";

import { AdminPageHeader } from "@/components/admin/AdminPageHeader";
import { SessionAttachmentsPanel } from "@/components/admin/course/SessionAttachmentsPanel";
import { SessionExercisesPanel } from "@/components/admin/course/SessionExercisesPanel";
import { type SlideFormState } from "@/components/admin/course/SlideEditorForm";
import { SlideList } from "@/components/admin/course/SlideList";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  adminApi,
  type AdminSlide,
  type AdminSlideTerm,
} from "@/lib/api/admin-client";
import {
  adminQueryKeys,
  useAdminCourseQuery,
  useAdminSlidesQuery,
} from "@/lib/api/admin-queries";
import { useI18n } from "@/i18n/I18nProvider";
import { audienceError } from "@/lib/api/errors";
import { adminRoutes } from "@/lib/routes";

const emptySlide: SlideFormState = {
  chapter: "۱",
  title: "",
  goal: "",
  body: "",
  bulletsText: "",
  mistakesText: "",
  termsText: "",
  imageHint: "",
  imageId: "",
  funFact: "",
  kind: "LESSON",
};

function parseLines(text: string) {
  return text
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);
}

function parseTerms(text: string): AdminSlideTerm[] {
  return parseLines(text)
    .map((line) => {
      const [en, fa] = line.split("|").map((p) => p.trim());
      if (!en || !fa) return null;
      return { en, fa };
    })
    .filter((t): t is AdminSlideTerm => Boolean(t));
}

function termsToText(terms: AdminSlide["terms"]) {
  if (!Array.isArray(terms)) return "";
  return terms
    .map((t) => {
      if (!t || typeof t !== "object") return "";
      const row = t as AdminSlideTerm;
      if (!row.en || !row.fa) return "";
      return `${row.en} | ${row.fa}`;
    })
    .filter(Boolean)
    .join("\n");
}

function slideToForm(slide: AdminSlide): SlideFormState {
  return {
    chapter: slide.chapter,
    title: slide.title,
    goal: slide.goal,
    body: slide.body,
    bulletsText: slide.bullets.join("\n"),
    mistakesText: slide.mistakes.join("\n"),
    termsText: termsToText(slide.terms),
    imageHint: slide.imageHint ?? "",
    imageId: slide.imageId ?? "",
    funFact: slide.funFact ?? "",
    kind: slide.kind,
  };
}

function formToPayload(form: SlideFormState) {
  const isVisual = form.kind === "VISUAL";
  return {
    chapter: form.chapter,
    title: form.title,
    goal: form.goal,
    body: form.body || (isVisual ? form.imageHint || form.title : form.body),
    bullets: parseLines(form.bulletsText),
    mistakes: parseLines(form.mistakesText),
    terms: parseTerms(form.termsText),
    // عکس فقط برای اسلاید تصویری ذخیره می‌شود
    imageHint: isVisual ? form.imageHint || undefined : "",
    imageId: isVisual ? form.imageId || undefined : "",
    funFact: form.funFact || undefined,
    kind: form.kind,
  };
}

export function AdminSessionSlidesPage({
  courseSlug,
  sessionNumber,
}: {
  courseSlug: string;
  sessionNumber: number;
}) {
  const { tx, digits, locale, dir, fill } = useI18n();
  const blankSlide = (): SlideFormState => ({ ...emptySlide, chapter: digits(1) });
  const queryClient = useQueryClient();
  const courseQuery = useAdminCourseQuery(courseSlug);
  const session = useMemo(
    () =>
      courseQuery.data?.sessions.find((s) => s.number === sessionNumber) ??
      null,
    [courseQuery.data, sessionNumber],
  );
  const sessionId = session?.id ?? "";
  const courseId = courseQuery.data?.id ?? "";
  const slidesQuery = useAdminSlidesQuery(sessionId);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [form, setForm] = useState<SlideFormState>(blankSlide);
  const [error, setError] = useState<string | null>(null);

  const invalidate = async () => {
    if (sessionId) {
      await queryClient.invalidateQueries({
        queryKey: adminQueryKeys.slides(sessionId),
      });
    }
    await queryClient.invalidateQueries({
      queryKey: adminQueryKeys.course(courseSlug),
    });
    if (courseId && courseId !== courseSlug) {
      await queryClient.invalidateQueries({
        queryKey: adminQueryKeys.course(courseId),
      });
    }
  };

  const save = useMutation({
    mutationFn: async () => {
      const payload = formToPayload(form);
      if (editingId) return adminApi.updateSlide(editingId, payload);
      return adminApi.createSlide(sessionId, payload);
    },
    onSuccess: async () => {
      setCreating(false);
      setEditingId(null);
      setForm(blankSlide());
      setError(null);
      await invalidate();
    },
    onError: (err) => {
      setError(
        audienceError(err, tx("ذخیره اسلاید انجام نشد.", "Couldn’t save the slide."), locale),
      );
    },
  });

  const remove = useMutation({
    mutationFn: (id: string) => adminApi.deleteSlide(id),
    onSuccess: invalidate,
  });

  const reorder = useMutation({
    mutationFn: (slideIds: string[]) =>
      adminApi.reorderSlides(sessionId, slideIds),
    onSuccess: invalidate,
  });

  if (courseQuery.isPending) {
    return <Skeleton className="h-96 rounded-2xl" />;
  }

  if (courseQuery.isError || !courseQuery.data) {
    return (
      <div className="rounded-2xl border border-rose-200 bg-rose-50 p-8 text-center text-sm text-rose-700">
        {audienceError(
          courseQuery.error,
          tx("دوره یافت نشد.", "Course not found."),
          locale,
        )}
      </div>
    );
  }

  if (!session) {
    return (
      <div className="rounded-2xl border border-rose-200 bg-rose-50 p-8 text-center text-sm text-rose-700">
        {fill(
          tx(
            "جلسه شماره {number} در این دوره پیدا نشد.",
            "Session {number} was not found in this course.",
          ),
          { number: digits(sessionNumber) },
        )}
      </div>
    );
  }

  if (slidesQuery.isPending) {
    return <Skeleton className="h-96 rounded-2xl" />;
  }

  if (slidesQuery.isError) {
    return (
      <div className="rounded-2xl border border-rose-200 bg-rose-50 p-8 text-center text-sm text-rose-700">
        {audienceError(
          slidesQuery.error,
          tx("اسلایدها الان در دسترس نیستند.", "Slides aren’t available right now."),
          locale,
        )}
      </div>
    );
  }

  const slides = slidesQuery.data.slides;
  const slug = courseQuery.data.slug;

  const openCreate = () => {
    setEditingId(null);
    setCreating(true);
    setForm(blankSlide());
    setError(null);
  };

  const openEdit = (slide: AdminSlide) => {
    setCreating(false);
    setEditingId(slide.id);
    setForm(slideToForm(slide));
    setError(null);
  };

  const closeEditor = () => {
    setCreating(false);
    setEditingId(null);
    setForm(blankSlide());
    setError(null);
  };

  return (
    <div className="space-y-6 text-start">
      <AdminPageHeader
        backHref={adminRoutes.course(slug)}
        backLabel={tx("بازگشت به دوره", "Back to the course")}
        title={fill(tx("محتوای جلسه {number}", "Session {number} content"), {
          number: digits(session.number),
        })}
        description={session.title || courseQuery.data.title}
      />

      <Tabs defaultValue="slides" className="space-y-4" dir={dir}>
        <TabsList className="h-auto min-h-11 max-w-3xl flex-wrap">
          <TabsTrigger value="slides">
            {fill(tx("اسلایدها ({count})", "Slides ({count})"), {
              count: digits(slides.length),
            })}
          </TabsTrigger>
          <TabsTrigger value="attachments">
            {fill(tx("عکس و ضبط جلسه ({count})", "Photos and recordings ({count})"), {
              count: digits(session.attachmentCount ?? 0),
            })}
          </TabsTrigger>
          <TabsTrigger value="exercises">
            {fill(tx("تمارین ({count})", "Exercises ({count})"), {
              count: digits(session.exerciseCount ?? 0),
            })}
          </TabsTrigger>
        </TabsList>

        <TabsContent value="slides" className="space-y-4">
          <div className="flex items-center justify-between gap-3">
            <p className="text-sm text-slate-500">
              {fill(tx("{count} اسلاید", "{count} slides"), {
                count: digits(slides.length),
              })}
            </p>
            <Button
              type="button"
              className="rounded-xl"
              onClick={openCreate}
              disabled={creating}
            >
              <Plus className="size-4" />
              {tx("اسلاید جدید", "New slide")}
            </Button>
          </div>
          <SlideList
            slides={slides}
            editingId={editingId}
            creating={creating}
            form={form}
            setForm={setForm}
            savePending={save.isPending}
            reorderPending={reorder.isPending}
            formError={error}
            onEdit={openEdit}
            onDelete={(id) => remove.mutate(id)}
            onReorder={(slideIds) => reorder.mutate(slideIds)}
            onSave={() => save.mutate()}
            onCloseEditor={closeEditor}
          />
        </TabsContent>

        <TabsContent value="attachments">
          <SessionAttachmentsPanel key={sessionId} sessionId={sessionId} courseSlug={slug} />
        </TabsContent>

        <TabsContent value="exercises">
          <SessionExercisesPanel sessionId={sessionId} courseSlug={slug} />
        </TabsContent>
      </Tabs>
    </div>
  );
}
