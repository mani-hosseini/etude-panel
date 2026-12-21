"use client";

import Link from "next/link";
import { useMemo, useState } from "react";

import { AdminPageHeader } from "@/components/admin/AdminPageHeader";
import { AuthHistoryList } from "@/components/auth/AuthHistoryList";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useI18n } from "@/i18n/I18nProvider";
import { useAdminAuthHistoryQuery } from "@/lib/api/admin-queries";
import { audienceError } from "@/lib/api/errors";
import type { AuthEventType, AuthHistoryRole } from "@/lib/api/auth-history";
import { adminRoutes } from "@/lib/routes";

const TYPE_FILTERS: Array<{ id: "" | AuthEventType; label: string }> = [
  { id: "", label: "همه" },
  { id: "LOGIN", label: "ورود" },
  { id: "LOGOUT", label: "خروج" },
  { id: "LOGIN_FAILED", label: "ناموفق" },
];

const ROLE_FILTERS: Array<{ id: "" | AuthHistoryRole; label: string }> = [
  { id: "", label: "همه نقش‌ها" },
  { id: "STUDENT", label: "هنرجو" },
  { id: "TEACHER", label: "استاد" },
  { id: "ADMIN", label: "مدیر" },
];

export function AdminAuthHistoryPage() {
  const { locale } = useI18n();
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [type, setType] = useState<"" | AuthEventType>("");
  const [role, setRole] = useState<"" | AuthHistoryRole>("");
  const params = useMemo(
    () => ({
      page,
      limit: 30,
      search: search.trim() || undefined,
      type: type || undefined,
      role: role || undefined,
    }),
    [page, role, search, type],
  );
  const query = useAdminAuthHistoryQuery(params);
  const events = query.data?.events ?? [];
  const meta = query.data?.meta;

  return (
    <div className="space-y-6">
      <AdminPageHeader
        eyebrow="امنیت نشست"
        title="تاریخچه ورود و خروج"
        description="ورود هنرجو ۳۰ روز، استاد ۱۴ روز و مدیر ۲۴ ساعت بدون فعالیت حفظ می‌شود."
      />

      <Card className="rounded-2xl border-slate-200 p-4 shadow-sm sm:p-5">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
          <Input
            value={search}
            onChange={(event) => {
              setSearch(event.target.value);
              setPage(1);
            }}
            placeholder="جستجو با نام، شناسه یا IP"
            className="lg:max-w-sm"
          />
          <div className="flex flex-wrap gap-2">
            {TYPE_FILTERS.map((item) => (
              <Button
                key={item.id || "all-types"}
                type="button"
                size="sm"
                variant={type === item.id ? "default" : "outline"}
                onClick={() => {
                  setType(item.id);
                  setPage(1);
                }}
              >
                {item.label}
              </Button>
            ))}
          </div>
          <div className="flex flex-wrap gap-2">
            {ROLE_FILTERS.map((item) => (
              <Button
                key={item.id || "all-roles"}
                type="button"
                size="sm"
                variant={role === item.id ? "default" : "outline"}
                onClick={() => {
                  setRole(item.id);
                  setPage(1);
                }}
              >
                {item.label}
              </Button>
            ))}
          </div>
        </div>
      </Card>

      <Card className="rounded-2xl border-slate-200 px-4 py-2 shadow-sm sm:px-5">
        <AuthHistoryList
          events={events}
          loading={query.isPending}
          showUser
          error={
            query.isError
              ? audienceError(
                  query.error,
                  "تاریخچه ورود در دسترس نیست.",
                  locale,
                )
              : null
          }
        />
        {events.some((event) => event.user?.id) ? (
          <div className="flex flex-wrap gap-2 border-t border-slate-100 py-3">
            {Array.from(
              new Map(
                events
                  .filter((event) => event.user)
                  .map((event) => [event.user!.id, event.user!]),
              ).values(),
            )
              .slice(0, 8)
              .map((user) => (
                <Link
                  key={user.id}
                  href={adminRoutes.user(user.id)}
                  className="rounded-full bg-slate-100 px-3 py-1 text-xs text-slate-600 hover:bg-slate-200"
                >
                  {user.displayName}
                </Link>
              ))}
          </div>
        ) : null}
      </Card>

      {meta && meta.totalPages > 1 ? (
        <div className="flex items-center justify-between">
          <Button
            type="button"
            variant="outline"
            disabled={!meta.hasPrevPage}
            onClick={() => setPage((value) => Math.max(1, value - 1))}
          >
            قبلی
          </Button>
          <p className="text-xs text-slate-500">
            صفحه {meta.page} از {meta.totalPages}
          </p>
          <Button
            type="button"
            variant="outline"
            disabled={!meta.hasNextPage}
            onClick={() => setPage((value) => value + 1)}
          >
            بعدی
          </Button>
        </div>
      ) : null}
    </div>
  );
}
