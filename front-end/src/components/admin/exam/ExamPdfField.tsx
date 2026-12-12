"use client";

import { Download, Loader2 } from "lucide-react";

import { PdfDropzone } from "@/components/exams/PdfDropzone";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { useI18n } from "@/i18n/I18nProvider";

type ExamPdfFieldProps = {
  label: string;
  hint: string;
  fileName: string | null;
  fileSize: number | null;
  uploading?: boolean;
  downloading?: boolean;
  onFile: (file: File) => void;
  onDownload?: () => void;
};

export function ExamPdfField({
  label,
  hint,
  fileName,
  fileSize,
  uploading = false,
  downloading = false,
  onFile,
  onDownload,
}: ExamPdfFieldProps) {
  const { tx, fill } = useI18n();
  return (
    <div className="space-y-3">
      <div className="space-y-1.5">
        <Label>{label}</Label>
        <p className="text-xs text-slate-500">{hint}</p>
      </div>
      <PdfDropzone
        uploading={uploading}
        currentFileName={fileName}
        currentFileSize={fileSize}
        emptyLabel={fill(
          tx("PDF {label} را انتخاب کنید", "Choose the {label} PDF"),
          { label },
        )}
        onSelect={onFile}
      />
      {fileName && onDownload ? (
        <Button
          type="button"
          variant="outline"
          className="rounded-xl"
          disabled={downloading}
          onClick={onDownload}
        >
          {downloading ? (
            <Loader2 className="size-4 animate-spin" />
          ) : (
            <Download className="size-4" />
          )}
          {tx("دانلود فایل فعلی", "Download current file")}
        </Button>
      ) : null}
    </div>
  );
}
