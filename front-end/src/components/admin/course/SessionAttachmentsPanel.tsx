"use client";

import { useRef, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ArrowDown, ArrowUp, ImagePlus, Loader2 } from "lucide-react";

import { AdminConfirmDelete } from "@/components/admin/AdminConfirmDelete";
import { RemoteImg } from "@/components/media/remote-img";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { adminApi, type AdminAttachment } from "@/lib/api/admin-client";
import {
  adminQueryKeys,
  useAdminAttachmentsQuery,
} from "@/lib/api/admin-queries";
import { useI18n } from "@/i18n/I18nProvider";
import { audienceError } from "@/lib/api/errors";
import { announceSaved } from "@/lib/save-feedback";
import { resolveMediaUrl } from "@/lib/api/http";
import { cn } from "@/lib/utils";

type SessionAttachmentsPanelProps = {
  sessionId: string;
  courseSlug: string;
};

export function SessionAttachmentsPanel({
  sessionId,
  courseSlug,
}: SessionAttachmentsPanelProps) {
  const { tx, locale } = useI18n();
  const queryClient = useQueryClient();
  const inputRef = useRef<HTMLInputElement>(null);
  const query = useAdminAttachmentsQuery(sessionId);
  const [caption, setCaption] = useState("");
  const [error, setError] = useState<string | null>(null);

  const invalidate = async () => {
    await Promise.all([
      queryClient.invalidateQueries({
        queryKey: adminQueryKeys.attachments(sessionId),
      }),
      queryClient.invalidateQueries({
        queryKey: adminQueryKeys.course(courseSlug),
      }),
    ]);
  };

  const upload = useMutation({
    mutationFn: (file: File) =>
      adminApi.uploadAttachment(sessionId, file, caption),
    onSuccess: async () => {
      setCaption("");
      setError(null);
      if (inputRef.current) inputRef.current.value = "";
      announceSaved(tx("پیوست ذخیره شد.", "Attachment saved."));
      await invalidate();
    },
    onError: (err) => {
      setError(
        audienceError(err, tx("آپلود فایل انجام نشد.", "Couldn’t upload the file."), locale),
      );
    },
  });

  const remove = useMutation({
    mutationFn: (id: string) => adminApi.deleteAttachment(id),
    onSuccess: invalidate,
  });

  const reorder = useMutation({
    mutationFn: (attachmentIds: string[]) =>
      adminApi.reorderAttachments(sessionId, attachmentIds),
    onSuccess: invalidate,
  });

  if (query.isPending) {
    return <Skeleton className="h-64 rounded-2xl" />;
  }

  if (query.isError) {
    return (
      <div className="rounded-2xl border border-rose-200 bg-rose-50 p-8 text-center text-sm text-rose-700">
        {audienceError(
          query.error,
          tx("فایل‌های پیوست الان در دسترس نیستند.", "Attachments aren’t available right now."),
          locale,
        )}
      </div>
    );
  }

  const attachments = query.data.attachments;

  const move = (index: number, dir: -1 | 1) => {
    const next = index + dir;
    if (next < 0 || next >= attachments.length) return;
    const ids = attachments.map((item) => item.id);
    const current = ids[index];
    ids[index] = ids[next]!;
    ids[next] = current!;
    reorder.mutate(ids);
  };

  const onPick = (file: File | undefined) => {
    if (!file) return;
    if (file.size <= 0 || file.size > 10 * 1024 * 1024) {
      setError(tx("حجم فایل حداکثر ۱۰ مگابایت باشد.", "The file must be 10 MB or smaller."));
      return;
    }
    setError(null);
    upload.mutate(file);
  };

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50/80 p-4">
        <Label>{tx("آپلود عکس کلاس", "Upload a class photo")}</Label>
        <p className="mt-1 text-xs text-slate-500">
          {tx(
            "JPG / PNG / WEBP / GIF — حداکثر ۱۰ مگابایت. این عکس‌ها در صفحه جلسه هنرجو نمایش داده می‌شوند.",
            "JPG / PNG / WEBP / GIF — 10 MB maximum. These photos show on the student’s session page.",
          )}
        </p>
        <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-end">
          <div className="min-w-0 flex-1 space-y-1.5">
            <Label htmlFor="attachment-caption">
              {tx("توضیح (اختیاری)", "Caption (optional)")}
            </Label>
            <Input
              id="attachment-caption"
              value={caption}
              onChange={(e) => setCaption(e.target.value)}
              placeholder={tx("مثلاً: تمرین ریتم روی تخته", "e.g. rhythm practice on the board")}
              className="rounded-xl text-start"
            />
          </div>
          <input
            ref={inputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp,image/gif"
            className="hidden"
            disabled={upload.isPending}
            onChange={(e) => onPick(e.target.files?.[0])}
          />
          <Button
            type="button"
            className="rounded-xl"
            disabled={upload.isPending}
            onClick={() => inputRef.current?.click()}
          >
            {upload.isPending ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <ImagePlus className="size-4" />
            )}
            {tx("انتخاب و آپلود", "Choose and upload")}
          </Button>
        </div>
        {error ? (
          <p className="mt-2 text-xs text-rose-600">{error}</p>
        ) : null}
      </div>

      {attachments.length === 0 ? (
        <p className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
          {tx("هنوز عکسی برای این جلسه پیوست نشده است.", "No photo is attached to this session yet.")}
        </p>
      ) : (
        <div className="grid gap-3">
          {attachments.map((item, index) => (
            <AttachmentRow
              key={item.id}
              item={item}
              index={index}
              total={attachments.length}
              pending={reorder.isPending || remove.isPending}
              onMove={move}
              onDelete={() => remove.mutate(item.id)}
            />
          ))}
        </div>
      )}
    </div>
  );
}

function AttachmentRow({
  item,
  index,
  total,
  pending,
  onMove,
  onDelete,
}: {
  item: AdminAttachment;
  index: number;
  total: number;
  pending: boolean;
  onMove: (index: number, dir: -1 | 1) => void;
  onDelete: () => void;
}) {
  const { tx, digits, fill } = useI18n();
  const preview = resolveMediaUrl(item.path);

  return (
    <Card className="flex flex-col gap-3 p-3 sm:flex-row sm:items-center">
      <div className="flex size-24 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-slate-200 bg-slate-50">
        {preview ? (
          <RemoteImg
            src={preview}
            alt={item.caption || item.filename}
            className="size-full object-cover"
            fallback={
              <div className="flex size-full flex-col items-center justify-center gap-1 px-2 text-center">
                <ImagePlus className="size-5 text-slate-300" />
                <span className="text-[10px] leading-4 text-slate-400">
                  {tx("فایل نیست؛ دوباره آپلود کنید", "File missing. Upload it again.")}
                </span>
              </div>
            }
          />
        ) : (
          <ImagePlus className="size-6 text-slate-300" />
        )}
      </div>
      <div className="min-w-0 flex-1 text-start">
        <p className="truncate text-sm font-semibold text-slate-800">
          {item.caption || item.filename}
        </p>
        <p className="mt-0.5 text-xs text-slate-500">
          {fill(tx("فایل {index} از {total}", "File {index} of {total}"), {
            index: digits(index + 1),
            total: digits(total),
          })}
        </p>
      </div>
      <div className="flex shrink-0 items-center gap-1">
        <Button
          type="button"
          size="icon"
          variant="ghost"
          className={cn("size-9 rounded-xl")}
          disabled={pending || index === 0}
          onClick={() => onMove(index, -1)}
          aria-label={tx("بالا", "Move up")}
        >
          <ArrowUp className="size-4" />
        </Button>
        <Button
          type="button"
          size="icon"
          variant="ghost"
          className="size-9 rounded-xl"
          disabled={pending || index === total - 1}
          onClick={() => onMove(index, 1)}
          aria-label={tx("پایین", "Move down")}
        >
          <ArrowDown className="size-4" />
        </Button>
        <AdminConfirmDelete
          title={tx("حذف فایل پیوست؟", "Delete this attachment?")}
          description={tx("این عکس از جلسه حذف می‌شود.", "This photo will be removed from the session.")}
          onConfirm={onDelete}
          disabled={pending}
        />
      </div>
    </Card>
  );
}
