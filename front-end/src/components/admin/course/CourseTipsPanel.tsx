"use client";

import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";

import { AdminConfirmDelete } from "@/components/admin/AdminConfirmDelete";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { adminApi } from "@/lib/api/admin-client";
import { adminQueryKeys, useAdminTipsQuery } from "@/lib/api/admin-queries";
import { useI18n } from "@/i18n/I18nProvider";
import { audienceError } from "@/lib/api/errors";
import { announceSaved } from "@/lib/save-feedback";

export function CourseTipsPanel({ courseId }: { courseId: string }) {
  const { tx, locale } = useI18n();
  const queryClient = useQueryClient();
  const query = useAdminTipsQuery(courseId);
  const [text, setText] = useState("");

  const create = useMutation({
    mutationFn: () => adminApi.createTip(courseId, { text }),
    onSuccess: async () => {
      setText("");
      announceSaved(tx("نکته ذخیره شد.", "Tip saved."));
      await queryClient.invalidateQueries({
        queryKey: adminQueryKeys.tips(courseId),
      });
    },
  });

  const remove = useMutation({
    mutationFn: (id: string) => adminApi.deleteTip(id),
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: adminQueryKeys.tips(courseId),
      });
    },
  });

  if (query.isPending) return <Skeleton className="h-48 rounded-2xl" />;

  if (query.isError) {
    return (
      <p className="rounded-2xl border border-rose-200 bg-rose-50 p-8 text-center text-sm text-rose-700">
        {audienceError(
          query.error,
          tx("نکته‌های تمرین الان در دسترس نیستند.", "Practice tips aren’t available right now."),
          locale,
        )}
      </p>
    );
  }

  return (
    <div className="space-y-4 text-start">
      <Card className="rounded-2xl border-slate-200 shadow-sm">
        <CardContent className="flex flex-col gap-3 p-4 sm:flex-row">
          <Input
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={tx("نکته تمرین جدید…", "New practice tip…")}
            className="rounded-xl text-start"
          />
          <Button
            type="button"
            className="rounded-xl"
            disabled={!text.trim() || create.isPending}
            onClick={() => create.mutate()}
          >
            {tx("افزودن", "Add")}
          </Button>
        </CardContent>
      </Card>
      {create.isError ? (
        <p className="text-sm text-rose-600">
          {audienceError(
            create.error,
            tx("افزودن نکته انجام نشد.", "Couldn’t add the tip."),
            locale,
          )}
        </p>
      ) : null}

      <Card className="overflow-hidden rounded-2xl border-slate-200 shadow-sm">
        {(query.data?.tips ?? []).length === 0 ? (
          <p className="p-8 text-center text-sm text-slate-500">
            {tx("نکته‌ای ثبت نشده.", "No tips yet.")}
          </p>
        ) : (
          (query.data?.tips ?? []).map((tip) => (
            <div
              key={tip.id}
              className="flex items-start justify-between gap-3 border-b border-slate-100 px-4 py-3 last:border-0"
            >
              <p className="min-w-0 flex-1 text-sm text-slate-700">{tip.text}</p>
              <AdminConfirmDelete
                title={tx("حذف نکته؟", "Delete this tip?")}
                description={tx("این نکته تمرین حذف می‌شود.", "This practice tip will be deleted.")}
                onConfirm={() => remove.mutate(tip.id)}
              />
            </div>
          ))
        )}
      </Card>
    </div>
  );
}
