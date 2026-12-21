"use client";

import { History } from "lucide-react";

import { AuthHistoryList } from "@/components/auth/AuthHistoryList";
import { useI18n } from "@/i18n/I18nProvider";
import { audienceError } from "@/lib/api/errors";
import { useAuthHistoryQuery } from "@/lib/api/queries";

export function AuthHistorySection({
  idleHint,
}: {
  idleHint: string;
}) {
  const { tx, locale } = useI18n();
  const query = useAuthHistoryQuery();

  return (
    <section className="surface-panel p-5 sm:p-6">
      <div className="mb-4 flex items-center gap-2">
        <span className="flex size-9 items-center justify-center rounded-xl bg-brand-50 text-brand">
          <History className="size-4" strokeWidth={1.75} />
        </span>
        <div>
          <h3 className="text-base font-bold">
            {tx("تاریخچه ورود و خروج", "Sign-in history")}
          </h3>
          <p className="text-xs text-muted-foreground">{idleHint}</p>
        </div>
      </div>
      <AuthHistoryList
        events={query.data?.events ?? []}
        loading={query.isPending}
        error={
          query.isError
            ? audienceError(
                query.error,
                tx(
                  "تاریخچه ورود در دسترس نیست.",
                  "Sign-in history is unavailable.",
                ),
                locale,
              )
            : null
        }
      />
    </section>
  );
}
