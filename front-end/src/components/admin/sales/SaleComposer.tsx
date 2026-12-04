"use client";

import { useEffect, useState } from "react";
import { X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { JalaliDateField } from "@/components/ui/jalali-date-field";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { audienceError } from "@/lib/api/errors";
import { formatJalali } from "@/lib/jalali";
import {
  PIANO_KINDS,
  buyerInitials,
  emptySaleDraft,
  formatPriceInput,
  formatToman,
  parsePrice,
  pianoKindLabel,
  validateSaleDraft,
  type PianoKind,
  type PianoSaleDraft,
} from "@/lib/piano-sales";
import { cn } from "@/lib/utils";

type SaleComposerProps = {
  onClose: () => void;
  onCreate: (draft: PianoSaleDraft) => Promise<void>;
};

export function SaleComposer({ onClose, onCreate }: SaleComposerProps) {
  const [draft, setDraft] = useState<PianoSaleDraft>(emptySaleDraft);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const price = parsePrice(draft.price);
  const name = `${draft.firstName} ${draft.lastName}`.trim();
  const instrument = `${draft.brand} ${draft.model}`.trim();

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = previous;
    };
  }, [onClose]);

  const patch = (next: Partial<PianoSaleDraft>) => {
    setDraft((current) => ({ ...current, ...next }));
    setError(null);
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    const message = validateSaleDraft(draft);
    if (message) {
      setError(message);
      return;
    }
    setPending(true);
    try {
      await onCreate(draft);
    } catch (err) {
      setError(audienceError(err, "فروش ثبت نشد."));
    } finally {
      setPending(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-navy/50 p-3 backdrop-blur-[3px] sm:p-6">
      <form
        onSubmit={submit}
        className="relative my-auto w-full max-w-4xl overflow-hidden rounded-[28px] bg-white shadow-2xl ring-1 ring-white/20"
      >
        <div className="piano-stripe h-1.5" />
        <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-5 py-4 sm:px-6">
          <div>
            <p className="font-display text-[11px] tracking-[0.28em] text-slate-400">
              NEW SALE
            </p>
            <h3 className="mt-1 text-lg font-semibold text-navy">ثبت فروش پیانو</h3>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={onClose}
            aria-label="بستن"
            className="rounded-full"
          >
            <X className="size-4" />
          </Button>
        </div>

        <div className="grid lg:grid-cols-[240px_minmax(0,1fr)]">
          <aside className="navy-gradient flex flex-col justify-between px-5 py-6 text-white sm:px-6">
            <div>
              <span className="flex size-14 items-center justify-center rounded-full bg-white/10 font-display text-sm font-semibold">
                {buyerInitials({
                  firstName: draft.firstName,
                  lastName: draft.lastName,
                })}
              </span>
              <p className="mt-5 text-[11px] tracking-[0.16em] text-white/40">
                پیش‌نمایش
              </p>
              <p className="mt-2 text-xl font-semibold leading-8">
                {name || "نام خریدار"}
              </p>
              <p className="mt-1 text-sm text-white/55">
                {instrument || "برند و مدل ساز"}
                <span className="mx-1.5 text-white/25">·</span>
                {pianoKindLabel(draft.kind)}
              </p>
            </div>
            <div className="mt-8 border-t border-white/10 pt-5">
              <p className="font-display text-3xl font-medium tracking-tight tabular-nums">
                {price > 0 ? formatToman(price).replace(" تومان", "") : "—"}
              </p>
              <p className="mt-1 text-[11px] tracking-[0.16em] text-white/40">
                تومان · {draft.soldAt ? formatJalali(draft.soldAt) : "بدون تاریخ"}
              </p>
            </div>
          </aside>

          <div className="max-h-[70vh] overflow-y-auto px-5 py-5 sm:px-6">
            {error ? (
              <p className="mb-5 rounded-2xl border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">
                {error}
              </p>
            ) : null}

            <div className="space-y-7">
              <Band title="خریدار">
                <div className="grid gap-3 sm:grid-cols-2">
                  <Field label="نام">
                    <Input
                      value={draft.firstName}
                      onChange={(event) => patch({ firstName: event.target.value })}
                      placeholder="سارا"
                      autoFocus
                      className={fieldClass}
                    />
                  </Field>
                  <Field label="نام خانوادگی">
                    <Input
                      value={draft.lastName}
                      onChange={(event) => patch({ lastName: event.target.value })}
                      placeholder="نوری"
                      className={fieldClass}
                    />
                  </Field>
                  <Field label="تاریخ فروش">
                    <JalaliDateField
                      value={draft.soldAt}
                      onChange={(soldAt) => patch({ soldAt })}
                    />
                  </Field>
                  <Field label="تلفن">
                    <Input
                      dir="ltr"
                      inputMode="tel"
                      value={draft.phone}
                      onChange={(event) => patch({ phone: event.target.value })}
                      placeholder="0912…"
                      className={cn(fieldClass, "text-left")}
                    />
                  </Field>
                </div>
                <Field label="آدرس">
                  <Textarea
                    value={draft.address}
                    onChange={(event) => patch({ address: event.target.value })}
                    rows={2}
                    placeholder="شهر، محله، خیابان و پلاک"
                    className="shadow-none"
                  />
                </Field>
              </Band>

              <Band title="مبلغ">
                <Field label="قیمت به تومان">
                  <Input
                    inputMode="numeric"
                    value={draft.price}
                    onChange={(event) =>
                      patch({ price: formatPriceInput(event.target.value) })
                    }
                    placeholder="۲۸۰٬۰۰۰٬۰۰۰"
                    className={cn(
                      fieldClass,
                      "h-14 bg-[#f7f4ef] font-display text-2xl font-medium tabular-nums",
                    )}
                  />
                </Field>
              </Band>

              <Band title="ساز">
                <div className="flex gap-5 border-b border-slate-100">
                  {PIANO_KINDS.map((kind) => {
                    const active = draft.kind === kind.id;
                    return (
                      <button
                        key={kind.id}
                        type="button"
                        onClick={() => patch({ kind: kind.id as PianoKind })}
                        className={cn(
                          "-mb-px border-b-2 pb-2 text-sm transition",
                          active
                            ? "border-navy font-semibold text-navy"
                            : "border-transparent text-slate-400 hover:text-slate-600",
                        )}
                      >
                        {kind.label}
                      </button>
                    );
                  })}
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <Field label="برند">
                    <Input
                      dir="ltr"
                      value={draft.brand}
                      onChange={(event) => patch({ brand: event.target.value })}
                      placeholder="Yamaha"
                      className={cn(fieldClass, "text-left")}
                    />
                  </Field>
                  <Field label="مدل">
                    <Input
                      dir="ltr"
                      value={draft.model}
                      onChange={(event) => patch({ model: event.target.value })}
                      placeholder="U1"
                      className={cn(fieldClass, "text-left")}
                    />
                  </Field>
                  <Field label="رنگ">
                    <Input
                      value={draft.color}
                      onChange={(event) => patch({ color: event.target.value })}
                      placeholder="مشکی براق"
                      className={fieldClass}
                    />
                  </Field>
                  <Field label="شماره سریال">
                    <Input
                      dir="ltr"
                      value={draft.serial}
                      onChange={(event) => patch({ serial: event.target.value })}
                      placeholder="U1-48219"
                      className={cn(fieldClass, "text-left")}
                    />
                  </Field>
                </div>
                <Field label="توضیح تکمیلی">
                  <Textarea
                    value={draft.notes}
                    onChange={(event) => patch({ notes: event.target.value })}
                    rows={2}
                    placeholder="وضعیت ساز، متعلقات یا نکتهٔ تحویل"
                    className="shadow-none"
                  />
                </Field>
              </Band>
            </div>

            <div className="mt-6 flex justify-end gap-2 border-t border-slate-100 pt-4">
              <Button
                type="button"
                variant="outline"
                onClick={onClose}
                disabled={pending}
                className="rounded-full"
              >
                انصراف
              </Button>
              <Button type="submit" disabled={pending} className="rounded-full">
                {pending ? "در حال ثبت…" : "ثبت در دفتر"}
              </Button>
            </div>
          </div>
        </div>
      </form>
    </div>
  );
}

const fieldClass = "h-11 rounded-xl border-slate-200 bg-white shadow-none";

function Band({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="space-y-3">
      <h4 className="text-[11px] tracking-[0.16em] text-slate-400">{title}</h4>
      {children}
    </section>
  );
}

function Field({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <label className="block space-y-1.5">
      <Label className="text-xs font-medium text-slate-500">{label}</Label>
      {children}
    </label>
  );
}
