"use client";

import { useRef, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  ArrowDown,
  ArrowUp,
  ImagePlus,
  Loader2,
  Headphones,
} from "lucide-react";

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
import {
  uploadAttachments,
  validateAttachment,
  type AttachmentJob,
  type AttachmentStatus,
} from "@/lib/api/attachment-batch";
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
  const { tx, locale, digits } = useI18n();
  const queryClient = useQueryClient();
  const inputRef = useRef<HTMLInputElement>(null);
  const query = useAdminAttachmentsQuery(sessionId);
  const [caption, setCaption] = useState("");
  const [rows, setRows] = useState<(AttachmentJob & AttachmentStatus)[]>([]);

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
    mutationFn: (jobs: AttachmentJob[]) =>
      uploadAttachments(
        jobs,
        ({ file, caption }, progress) => {
          const problem = validateAttachment(file);
          if (problem) {
            const messages = {
              empty: tx("فایل خالی است.", "The file is empty."),
              format: tx(
                "فرمت فایل پشتیبانی نمی‌شود.",
                "Unsupported file format.",
              ),
              recording: tx(
                "حداکثر حجم ضبط ۶۴ مگابایت است.",
                "Recordings must be 64 MB or smaller.",
              ),
              image: tx(
                "حداکثر حجم عکس ۱۰ مگابایت است.",
                "Photos must be 10 MB or smaller.",
              ),
            };
            throw new Error(messages[problem]);
          }
          return adminApi.uploadAttachment(sessionId, file, caption, progress);
        },
        (index, status) =>
          setRows((current) =>
            current.map((row, i) =>
              i === index
                ? { file: row.file, caption: row.caption, ...status }
                : row,
            ),
          ),
      ),
    onSuccess: async (saved) => {
      if (!saved) return;
      setCaption("");
      announceSaved(
        tx("تعداد پیوست‌های ذخیره‌شده", "Attachments saved") +
          " " +
          digits(saved),
      );
      await invalidate();
    },
  });

  function startUpload(jobs: AttachmentJob[]) {
    if (!jobs.length || upload.isPending) return;
    setRows(
      jobs.map(({ file, caption }) => ({ file, caption, state: "queued" })),
    );
    upload.mutate(jobs);
  }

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
          tx(
            "فایل‌های پیوست الان در دسترس نیستند.",
            "Attachments aren’t available right now.",
          ),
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

  const failed = rows.filter(
    (row) => row.state === "failed" && !validateAttachment(row.file),
  );

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50/80 p-4">
        <Label>
          {tx("آپلود عکس یا ضبط کلاس", "Upload a class photo or recording")}
        </Label>
        <p className="mt-1 text-xs text-slate-500">
          {tx(
            "عکس JPG، PNG، WEBP یا GIF تا ۱۰ مگابایت. ضبط MP3، MP4 یا M4A تا ۶۴ مگابایت بدون محدودیت زمانی. فقط صدا برای پخش آنلاین ذخیره می‌شود.",
            "JPG, PNG, WEBP or GIF up to 10 MB. MP3, MP4 or M4A up to 64 MB with no duration limit. Only audio is stored for online playback.",
          )}
        </p>
        <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-end">
          <div className="min-w-0 flex-1 space-y-1.5">
            <Label htmlFor="attachment-caption">
              {tx("توضیح مشترک (اختیاری)", "Shared caption (optional)")}
            </Label>
            <Input
              id="attachment-caption"
              disabled={upload.isPending}
              value={caption}
              onChange={(e) => setCaption(e.target.value)}
              placeholder={tx(
                "مثلاً: تمرین ریتم روی تخته",
                "e.g. rhythm practice on the board",
              )}
              className="rounded-xl text-start"
            />
          </div>
          <input
            ref={inputRef}
            type="file"
            multiple
            accept="image/jpeg,image/png,image/webp,image/gif,.mp3,.mp4,.m4a"
            className="hidden"
            disabled={upload.isPending}
            onChange={(e) => {
              const files = Array.from(e.target.files ?? []);
              startUpload(
                files.map((file, i) => ({
                  file,
                  caption:
                    files.length > 1 && caption.trim()
                      ? caption.trim() + " · " + digits(i + 1)
                      : caption.trim(),
                })),
              );
              e.target.value = "";
            }}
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
            {upload.isPending
              ? tx("در حال پردازش…", "Processing…")
              : tx("انتخاب یک یا چند فایل", "Choose one or more files")}
          </Button>
        </div>
        {rows.length > 0 && (
          <ul className="mt-4 space-y-2" aria-live="polite">
            {rows.map((row, i) => (
              <li
                key={i}
                className="rounded-xl border border-slate-200 bg-white p-3 text-xs"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <bdi className="min-w-0 truncate font-medium">
                    {row.file.name}
                  </bdi>
                  {row.state === "failed" ? (
                    <span className="text-rose-600">
                      {audienceError(
                        row.error,
                        tx("آپلود انجام نشد.", "Upload failed."),
                        locale,
                      )}
                    </span>
                  ) : row.state === "saved" ? (
                    <span className="text-emerald-700">
                      {tx("ذخیره شد", "Saved")}
                    </span>
                  ) : row.state === "queued" ? (
                    <span className="text-slate-500">
                      {tx("در صف", "Queued")}
                    </span>
                  ) : (
                    <span className="text-blue-700">
                      {row.percent === 100
                        ? tx("در حال پردازش…", "Processing…")
                        : digits(row.percent) + "%"}
                    </span>
                  )}
                </div>
                {row.state === "sending" && (
                  <progress
                    max={100}
                    value={row.percent}
                    aria-label={row.file.name}
                    className="mt-2 h-1.5 w-full accent-blue-600"
                  />
                )}
              </li>
            ))}
          </ul>
        )}
        {!upload.isPending && failed.length > 0 && (
          <Button
            type="button"
            variant="outline"
            className="mt-3 rounded-xl"
            onClick={() => startUpload(failed)}
          >
            {tx("تلاش دوباره برای فایل‌های ناموفق", "Retry failed uploads")}
          </Button>
        )}
      </div>

      {attachments.length === 0 ? (
        <p className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
          {tx(
            "هنوز فایلی برای این جلسه پیوست نشده است.",
            "No file is attached to this session yet.",
          )}
        </p>
      ) : (
        <div className="grid gap-3">
          {attachments.map((item, index) => (
            <AttachmentRow
              key={item.id}
              item={item}
              index={index}
              total={attachments.length}
              pending={
                upload.isPending || reorder.isPending || remove.isPending
              }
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
        {item.mimeType === "audio/mp4" ? (
          <Headphones
            className="size-8 text-blue-600"
            aria-label={tx("ضبط صوتی", "Recording")}
          />
        ) : preview ? (
          <RemoteImg
            src={preview}
            alt={item.caption || item.filename}
            className="size-full object-cover"
            fallback={
              <div className="flex size-full flex-col items-center justify-center gap-1 px-2 text-center">
                <ImagePlus className="size-5 text-slate-300" />
                <span className="text-[10px] leading-4 text-slate-400">
                  {tx(
                    "فایل نیست؛ دوباره آپلود کنید",
                    "File missing. Upload it again.",
                  )}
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
          description={tx(
            "این فایل از جلسه حذف می‌شود.",
            "This file will be removed from the session.",
          )}
          onConfirm={onDelete}
          disabled={pending}
        />
      </div>
    </Card>
  );
}
