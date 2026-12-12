"use client";

import { Loader2 } from "lucide-react";

import { SlideImageUpload } from "@/components/admin/course/SlideImageUpload";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { useI18n } from "@/i18n/I18nProvider";
import type { SlideKind } from "@/lib/api/admin-client";
import { cn } from "@/lib/utils";

export type SlideFormState = {
  chapter: string;
  title: string;
  goal: string;
  body: string;
  bulletsText: string;
  mistakesText: string;
  termsText: string;
  imageHint: string;
  imageId: string;
  funFact: string;
  kind: SlideKind;
};

type SlideEditorFormProps = {
  form: SlideFormState;
  setForm: React.Dispatch<React.SetStateAction<SlideFormState>>;
  isEdit: boolean;
  pending?: boolean;
  error?: string | null;
  onSubmit: () => void;
  onClose: () => void;
};

export function SlideEditorForm({
  form,
  setForm,
  isEdit,
  pending,
  error,
  onSubmit,
  onClose,
}: SlideEditorFormProps) {
  const { tx, m, dir } = useI18n();
  const isVisual = form.kind === "VISUAL";
  const textDisabled = isVisual;
  const imageDisabled = !isVisual;

  const set =
    (key: keyof SlideFormState) =>
    (value: string) =>
      setForm((prev) => ({ ...prev, [key]: value }));

  return (
    <Card className="rounded-2xl border-slate-200 shadow-sm">
      <CardHeader className="flex-row items-center justify-between space-y-0 pb-2">
        <CardTitle className="text-base">
          {isEdit ? tx("ویرایش اسلاید", "Edit slide") : tx("اسلاید جدید", "New slide")}
        </CardTitle>
        <Button type="button" variant="ghost" size="sm" onClick={onClose}>
          {m.action.close}
        </Button>
      </CardHeader>
      <CardContent>
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            onSubmit();
          }}
        >
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label>{tx("فصل", "Chapter")}</Label>
              <Input
                required
                className="rounded-xl"
                value={form.chapter}
                onChange={(e) => set("chapter")(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label>{tx("نوع", "Type")}</Label>
              <Select
                value={form.kind}
                onValueChange={(value) =>
                  setForm((prev) => ({
                    ...prev,
                    kind: value as SlideKind,
                    ...(value !== "VISUAL"
                      ? { imageId: "", imageHint: "" }
                      : {}),
                  }))
                }
              >
                <SelectTrigger className="rounded-xl">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent dir={dir}>
                  <SelectItem value="COVER">{tx("جلد", "Cover")}</SelectItem>
                  <SelectItem value="LESSON">{tx("درس (توضیحی)", "Lesson (text)")}</SelectItem>
                  <SelectItem value="VISUAL">{tx("تصویری (فقط عکس)", "Visual (image only)")}</SelectItem>
                  <SelectItem value="OUTRO">{tx("پایانی", "Closing")}</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5 sm:col-span-2">
              <Label>{tx("عنوان", "Title")}</Label>
              <Input
                required
                className="rounded-xl"
                value={form.title}
                onChange={(e) => set("title")(e.target.value)}
              />
            </div>

            <fieldset
              disabled={textDisabled}
              className={cn(
                "contents",
                textDisabled && "[&_input]:opacity-50 [&_textarea]:opacity-50",
              )}
            >
              <div
                className={cn(
                  "space-y-3 sm:col-span-2",
                  textDisabled && "pointer-events-none opacity-45",
                )}
              >
                <p className="rounded-xl bg-slate-50 px-3 py-2 text-xs text-slate-500 ring-1 ring-slate-200">
                  {textDisabled
                    ? tx(
                        "برای اسلاید تصویری، بخش توضیحات غیرفعال است. فقط عکس آپلود کنید.",
                        "Text is off for a visual slide. Upload the image only.",
                      )
                    : tx("محتوای توضیحی اسلاید", "Slide text")}
                </p>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5 sm:col-span-2">
                    <Label>{tx("هدف", "Goal")}</Label>
                    <Input
                      className="rounded-xl"
                      value={form.goal}
                      onChange={(e) => set("goal")(e.target.value)}
                      disabled={textDisabled}
                    />
                  </div>
                  <div className="space-y-1.5 sm:col-span-2">
                    <Label>{tx("متن اصلی", "Main text")}</Label>
                    <Textarea
                      required={!isVisual}
                      rows={4}
                      value={form.body}
                      onChange={(e) => set("body")(e.target.value)}
                      disabled={textDisabled}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label>{tx("نکات کلیدی (هر خط)", "Key points (one per line)")}</Label>
                    <Textarea
                      rows={4}
                      value={form.bulletsText}
                      onChange={(e) => set("bulletsText")(e.target.value)}
                      disabled={textDisabled}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label>{tx("اشتباهات رایج (هر خط)", "Common mistakes (one per line)")}</Label>
                    <Textarea
                      rows={4}
                      value={form.mistakesText}
                      onChange={(e) => set("mistakesText")(e.target.value)}
                      disabled={textDisabled}
                    />
                  </div>
                  <div className="space-y-1.5 sm:col-span-2">
                    <Label>
                      {tx("اصطلاحات (هر خط: انگلیسی | فارسی)", "Terms (one per line: English | Persian)")}
                    </Label>
                    <Textarea
                      rows={3}
                      value={form.termsText}
                      onChange={(e) => set("termsText")(e.target.value)}
                      placeholder="Staff | خطوط حامل"
                      disabled={textDisabled}
                    />
                  </div>
                  <div className="space-y-1.5 sm:col-span-2">
                    <Label>{tx("نکته جالب", "Fun fact")}</Label>
                    <Input
                      className="rounded-xl"
                      value={form.funFact}
                      onChange={(e) => set("funFact")(e.target.value)}
                      disabled={textDisabled}
                    />
                  </div>
                </div>
              </div>
            </fieldset>

            <div
              className={cn(
                "sm:col-span-2",
                imageDisabled && "pointer-events-none opacity-45",
              )}
            >
              {!isVisual ? (
                <p className="mb-2 rounded-xl bg-slate-50 px-3 py-2 text-xs text-slate-500 ring-1 ring-slate-200">
                  {tx(
                    "آپلود عکس فقط برای نوع «تصویری» فعال است.",
                    "Image upload is only available for the Visual type.",
                  )}
                </p>
              ) : null}
              <SlideImageUpload
                imageId={form.imageId}
                imageHint={form.imageHint}
                disabled={imageDisabled}
                onImageIdChange={(value) => set("imageId")(value)}
                onImageHintChange={(value) => set("imageHint")(value)}
              />
            </div>
          </div>

          {error ? (
            <p className="rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-700">
              {error}
            </p>
          ) : null}

          <Button type="submit" className="rounded-xl" disabled={pending}>
            {pending ? (
              <>
                <Loader2 className="size-4 animate-spin" />
                {tx("ذخیره…", "Saving…")}
              </>
            ) : (
              tx("ذخیره اسلاید", "Save slide")
            )}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
