"use client";

import { useRef, useState } from "react";
import { ImagePlus, Loader2, Trash2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { RemoteImg } from "@/components/media/remote-img";
import { adminApi } from "@/lib/api/admin-client";
import { useI18n } from "@/i18n/I18nProvider";
import { audienceError } from "@/lib/api/errors";
import { resolveMediaUrl } from "@/lib/api/http";
import { cn } from "@/lib/utils";

type SlideImageUploadProps = {
  imageId: string;
  imageHint: string;
  disabled?: boolean;
  onImageIdChange: (value: string) => void;
  onImageHintChange: (value: string) => void;
};

export function SlideImageUpload({
  imageId,
  imageHint,
  disabled = false,
  onImageIdChange,
  onImageHintChange,
}: SlideImageUploadProps) {
  const { tx, locale } = useI18n();
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const previewUrl = resolveMediaUrl(imageId);

  const onPick = async (file: File | undefined) => {
    if (!file || disabled) return;
    setError(null);
    setUploading(true);
    try {
      const result = await adminApi.uploadSlideImage(file);
      onImageIdChange(result.path);
      if (!imageHint.trim()) {
        onImageHintChange(file.name.replace(/\.[^.]+$/, ""));
      }
    } catch (err) {
      setError(
        audienceError(err, tx("آپلود تصویر انجام نشد.", "Couldn’t upload the image."), locale),
      );
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  };

  return (
    <div className={cn("space-y-3", disabled && "select-none")}>
      <div className="space-y-1.5">
        <Label>{tx("تصویر اسلاید", "Slide image")}</Label>
        <p className="text-xs text-slate-500">
          {tx("JPG / PNG / WEBP — حداکثر ۵ مگابایت.", "JPG / PNG / WEBP — 5 MB maximum.")}
        </p>
      </div>

      <div className="flex flex-col gap-3 rounded-2xl border border-dashed border-slate-300 bg-slate-50/80 p-4 sm:flex-row sm:items-center">
        <div className="flex size-28 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-slate-200 bg-white">
          {previewUrl ? (
            <RemoteImg
              src={previewUrl}
              alt={imageHint || tx("پیش‌نمایش", "Preview")}
              className="size-full object-contain"
              fallback={
                <div className="flex size-full flex-col items-center justify-center gap-1 px-2 text-center">
                  <ImagePlus className="size-6 text-slate-300" />
                  <span className="text-[10px] leading-4 text-slate-400">
                    {tx("فایل نیست؛ دوباره آپلود کنید", "File missing. Upload it again.")}
                  </span>
                </div>
              }
            />
          ) : (
            <ImagePlus className="size-8 text-slate-300" />
          )}
        </div>

        <div className="flex min-w-0 flex-1 flex-col gap-2">
          <input
            ref={inputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp,image/gif"
            className="hidden"
            disabled={disabled || uploading}
            onChange={(e) => void onPick(e.target.files?.[0])}
          />
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="outline"
              className="rounded-xl"
              disabled={disabled || uploading}
              onClick={() => inputRef.current?.click()}
            >
              {uploading ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <ImagePlus className="size-4" />
              )}
              {previewUrl
                ? tx("تعویض تصویر", "Replace image")
                : tx("انتخاب و آپلود", "Choose and upload")}
            </Button>
            {imageId ? (
              <Button
                type="button"
                variant="ghost"
                className="rounded-xl text-rose-600 hover:bg-rose-50"
                disabled={disabled}
                onClick={() => onImageIdChange("")}
              >
                <Trash2 className="size-4" />
                {tx("حذف تصویر", "Remove image")}
              </Button>
            ) : null}
          </div>
          {error ? (
            <p className="text-xs text-rose-600">{error}</p>
          ) : previewUrl ? (
            <p className="truncate text-[11px] text-slate-400" dir="ltr">
              {imageId}
            </p>
          ) : (
            <p className="text-xs text-slate-400">
              {tx("هنوز تصویری انتخاب نشده.", "No image selected yet.")}
            </p>
          )}
        </div>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="slide-image-hint">
          {tx("توضیح تصویر (اختیاری)", "Image description (optional)")}
        </Label>
        <input
          id="slide-image-hint"
          disabled={disabled}
          className="flex h-10 w-full rounded-xl border border-input bg-white px-3 text-sm disabled:cursor-not-allowed disabled:opacity-50"
          value={imageHint}
          onChange={(e) => onImageHintChange(e.target.value)}
          placeholder={tx("مثلاً: حامل پنج‌خطی خالی", "e.g. empty five-line staff")}
        />
      </div>
    </div>
  );
}
