"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ChevronRight } from "lucide-react";

import { UNIT_TONE, UnitIcon } from "@/components/panel/support/support-ui";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useI18n } from "@/i18n/I18nProvider";
import { api } from "@/lib/api/client";
import { audienceError } from "@/lib/api/errors";
import { queryKeys } from "@/lib/api/queries";
import { routes } from "@/lib/routes";
import { announceSaved } from "@/lib/save-feedback";
import {
  isSupportUnitId,
  supportUnits,
  type SupportUnitId,
} from "@/lib/support-tickets";
import { cn } from "@/lib/utils";

export function NewTicketPage() {
  const { tx, locale, m, fill } = useI18n();
  const units = supportUnits(locale);
  const router = useRouter();
  const queryClient = useQueryClient();
  const searchParams = useSearchParams();
  const preset = searchParams.get("unit");
  const [unitId, setUnitId] = useState<SupportUnitId | null>(
    isSupportUnitId(preset) ? preset : null,
  );
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [error, setError] = useState<string | null>(null);

  const selected = useMemo(
    () => units.find((unit) => unit.id === unitId) ?? null,
    [units, unitId],
  );

  const createTicket = useMutation({
    mutationFn: () =>
      api.createSupportTicket({
        unitId: unitId!,
        title: title.trim(),
        body: body.trim(),
      }),
    onSuccess: async (ticket) => {
      await queryClient.invalidateQueries({ queryKey: queryKeys.supportTickets });
      announceSaved(
        fill(tx("برای {team} ثبت شد.", "Sent to {team}."), {
          team: selected?.label ?? "",
        }),
        { scroll: false },
      );
      router.push(routes.supportTicket(ticket.id));
    },
    onError: (err) =>
      setError(
        audienceError(
          err,
          tx(
            "الان امکان انجام این کار نیست. کمی بعد دوباره تلاش کنید.",
            "This can’t be done right now. Try again in a moment.",
          ),
          locale,
        ),
      ),
  });

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!unitId) {
      setError(tx("اول واحد را انتخاب کنید.", "Choose a team first."));
      return;
    }
    if (!title.trim() || !body.trim()) {
      setError(tx("عنوان و متن را بنویسید.", "Write a subject and a message."));
      return;
    }
    setError(null);
    createTicket.mutate();
  };

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <Link
        href={routes.support}
        className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-navy"
      >
        <ChevronRight className="size-4 ltr:rotate-180" />
        {m.nav.support}
      </Link>

      <div>
        <h2 className="text-xl font-bold text-navy">{tx("تیکت جدید", "New ticket")}</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          {tx(
            "واحد را انتخاب کنید تا پیام به همان تیم برسد.",
            "Choose a team so the message reaches the right people.",
          )}
        </p>
      </div>

      <div className="grid grid-cols-2 gap-2">
        {units.map((unit) => {
          const tone = UNIT_TONE[unit.id];
          const active = unitId === unit.id;
          return (
            <button
              key={unit.id}
              type="button"
              onClick={() => {
                setUnitId(unit.id);
                setError(null);
              }}
              className={cn(
                "flex items-center gap-3 rounded-2xl border bg-white p-3 text-start transition",
                active
                  ? `border-transparent ring-2 ${tone.ring}`
                  : "border-border hover:border-brand/25",
              )}
            >
              <span
                className={cn(
                  "flex size-10 shrink-0 items-center justify-center rounded-xl",
                  tone.icon,
                )}
              >
                <UnitIcon unitId={unit.id} className="size-5" />
              </span>
              <span className="min-w-0">
                <span className="block font-semibold text-navy">{unit.label}</span>
                <span className="block truncate text-[11px] text-muted-foreground">
                  {unit.short}
                </span>
              </span>
            </button>
          );
        })}
      </div>

      <form
        onSubmit={submit}
        className="space-y-4 rounded-2xl border border-border bg-white p-5"
      >
        <div className="space-y-2">
          <Label htmlFor="ticket-title">{tx("عنوان", "Subject")}</Label>
          <Input
            id="ticket-title"
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            placeholder={
              selected
                ? fill(tx("موضوع {team}", "Subject for {team}"), {
                    team: selected.label,
                  })
                : tx("موضوع را کوتاه بنویسید", "Write a short subject")
            }
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="ticket-body">{tx("پیام", "Message")}</Label>
          <Textarea
            id="ticket-body"
            value={body}
            onChange={(event) => setBody(event.target.value)}
            className="min-h-32"
            placeholder={tx(
              "جزئیات را برای همان واحد بنویسید.",
              "Write the details for that team.",
            )}
          />
        </div>
        {error ? <p className="text-sm text-rose-600">{error}</p> : null}
        <div className="flex flex-wrap gap-2">
          <Button type="submit" disabled={!unitId || createTicket.isPending}>
            {createTicket.isPending ? tx("در حال ارسال…", "Sending…") : tx("ارسال", "Send")}
          </Button>
          <Button type="button" variant="outline" asChild>
            <Link href={routes.support}>{m.action.cancel}</Link>
          </Button>
        </div>
      </form>
    </div>
  );
}
