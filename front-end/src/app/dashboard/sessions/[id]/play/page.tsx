"use client";

import { use, Suspense, useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";

import { SessionPlayView } from "@/components/panel/SessionPlayView";
import { useI18n } from "@/i18n/I18nProvider";
import { routes } from "@/lib/routes";

function LegacyPlayContent({ sessionId }: { sessionId: string }) {
  const { m } = useI18n();
  const router = useRouter();
  const searchParams = useSearchParams();
  const courseId = searchParams.get("courseId") ?? undefined;
  const view = searchParams.get("view");
  const term = Number(searchParams.get("term"));

  useEffect(() => {
    if (courseId) {
      router.replace(
        routes.courseSessionPlay(
          courseId,
          sessionId,
          view === "attachments" || view === "exercises"
            ? view
            : undefined,
          Number.isInteger(term) && term >= 1 ? term : undefined,
        ),
      );
    }
  }, [courseId, sessionId, router, view, term]);

  if (courseId) {
    return (
      <div className="flex h-dvh items-center justify-center bg-[#01040a] text-white/70">
        {m.action.loading}
      </div>
    );
  }

  return <SessionPlayView sessionId={sessionId} />;
}

export default function SessionPlayPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { m } = useI18n();
  const { id } = use(params);
  return (
    <Suspense
      fallback={
        <div className="flex h-dvh items-center justify-center bg-[#01040a] text-white/70">
          {m.action.loading}
        </div>
      }
    >
      <LegacyPlayContent sessionId={id} />
    </Suspense>
  );
}
