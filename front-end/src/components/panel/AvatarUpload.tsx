"use client";

import { useRef, useState } from "react";
import { Camera, Loader2, Trash2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { api } from "@/lib/api/client";
import { useI18n } from "@/i18n/I18nProvider";
import { audienceError } from "@/lib/api/errors";
import { resolveAvatarUrl } from "@/lib/avatar";
import { cn } from "@/lib/utils";

const MAX_BYTES = 1 * 1024 * 1024;

type AvatarUploadProps = {
  avatarUrl: string | null | undefined;
  fallbackInitial: string;
  onChanged: (avatarUrl: string | null) => void;
  className?: string;
  sizeClassName?: string;
};

export function AvatarUpload({
  avatarUrl,
  fallbackInitial,
  onChanged,
  className,
  sizeClassName = "size-24",
}: AvatarUploadProps) {
  const { tx, locale } = useI18n();
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const preview = resolveAvatarUrl(avatarUrl);

  const onPick = async (file: File | undefined) => {
    if (!file) return;
    setError(null);
    if (file.size > MAX_BYTES) {
      setError(tx("حجم تصویر حداکثر ۱ مگابایت باشد.", "The image must be 1 MB or smaller."));
      return;
    }
    setUploading(true);
    try {
      const result = await api.uploadAvatar(file);
      onChanged(result.avatarUrl);
    } catch (err) {
      setError(
        audienceError(
          err,
          tx("آپلود تصویر انجام نشد.", "Couldn’t upload the image."),
          locale,
        ),
      );
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  };

  const onRemove = async () => {
    setError(null);
    setUploading(true);
    try {
      await api.deleteAvatar();
      onChanged(null);
    } catch (err) {
      setError(
        audienceError(
          err,
          tx("حذف تصویر انجام نشد.", "Couldn’t remove the image."),
          locale,
        ),
      );
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className={cn("flex flex-col items-center gap-2", className)}>
      <div className="relative">
        <div
          className={cn(
            "flex items-center justify-center overflow-hidden rounded-[1.35rem] bg-white text-3xl font-bold text-brand shadow-lg",
            sizeClassName,
          )}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={preview}
            alt={tx("عکس پروفایل", "Profile photo")}
            className="size-full object-cover"
          />
        </div>
        <input
          ref={inputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp,image/gif"
          className="hidden"
          disabled={uploading}
          onChange={(e) => void onPick(e.target.files?.[0])}
        />
        <button
          type="button"
          disabled={uploading}
          onClick={() => inputRef.current?.click()}
          className="absolute -bottom-1 -start-1 inline-flex size-9 items-center justify-center rounded-full bg-brand text-white shadow-md ring-2 ring-white disabled:opacity-60"
          aria-label={tx("آپلود عکس پروفایل", "Upload profile photo")}
        >
          {uploading ? (
            <Loader2 className="size-4 animate-spin" />
          ) : (
            <Camera className="size-4" />
          )}
        </button>
      </div>
      <p className="text-[11px] text-white/75">
        {tx("JPG / PNG — حداکثر ۱ مگابایت", "JPG / PNG — 1 MB max")}
      </p>
      {avatarUrl ? (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="h-8 rounded-xl text-white/80 hover:bg-white/10 hover:text-white"
          disabled={uploading}
          onClick={() => void onRemove()}
        >
          <Trash2 className="size-3.5" />
          {tx("حذف عکس", "Remove photo")}
        </Button>
      ) : null}
      {error ? <p className="text-xs text-rose-200">{error}</p> : null}
    </div>
  );
}
