"use client";

import { use } from "react";
import { Suspense } from "react";

import { SessionPlayView } from "@/components/panel/SessionPlayView";
import { useI18n } from "@/i18n/I18nProvider";
import { decodeCourseParam } from "@/lib/slug";

export default function CourseSessionPlayPage({
  params,
}: {
  params: Promise<{ courseId: string; sessionId: string }>;
}) {
  const { m } = useI18n();
  const { courseId, sessionId } = use(params);
  const resolvedCourseId = decodeCourseParam(courseId) ?? courseId;
  return (
    <Suspense
      fallback={
        <div className="flex h-dvh items-center justify-center bg-[#01040a] text-white/70">
          {m.action.loading}
        </div>
      }
    >
      <SessionPlayView courseId={resolvedCourseId} sessionId={sessionId} />
    </Suspense>
  );
}
