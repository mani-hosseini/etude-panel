"use client";

import { useEffect, useState } from "react";

import {
  Anim,
  Body,
  Chapter,
  Meta,
  Panel,
  SlideShell,
  Title,
} from "@/components/slides/SlidePrimitives";
import { useI18n } from "@/i18n/I18nProvider";
import type { Slide, Term } from "@/lib/session-1-slides";
import { resolveMediaUrl } from "@/lib/api/http";
import { displayStoredText } from "@/lib/format";

const logo = "/etude-logo.png";

/** Filenames in `public/slides/*.png` — skip guessing so missing files never 404. */
const PUBLIC_SLIDE_IMAGE_IDS = new Set([
  "accidentals",
  "ascending",
  "beat",
  "beat-unit",
  "clapping",
  "compound-68",
  "compound-convert",
  "compound-count-68",
  "compound-count-98",
  "compound-count-128",
  "compound-count-128-alt",
  "compound-def",
  "diatonic-chromatic",
  "dotted",
  "double-bar",
  "half-whole",
  "intervals-intro",
  "langu",
  "ledger",
  "ledger-above",
  "ledger-below",
  "line-notes",
  "logo",
  "measure",
  "music-symbols",
  "note-names",
  "note-parts",
  "note-values",
  "numbering",
  "rests",
  "rhythm-reading",
  "simple-intervals",
  "simple-meters",
  "sound",
  "sound-instruments",
  "space-notes",
  "staff",
  "strong-weak",
  "tapping",
  "time-signature",
  "treble",
  "treble-line-names",
  "treble-notes",
]);

function slideImageSrc(slideId: string): string | null {
  const uploaded = resolveMediaUrl(slideId);
  if (uploaded) return uploaded;
  // Explicit public files: /session_5/chromatic.png, /session_4/..., etc.
  if (slideId.startsWith("/") && !slideId.startsWith("//")) return slideId;
  if (PUBLIC_SLIDE_IMAGE_IDS.has(slideId)) return `/slides/${slideId}.png`;
  return null;
}

function BulletList({ items }: { items: string[] }) {
  const { locale } = useI18n();
  const twoCol = items.length >= 5;
  return (
    <ul
      className={
        twoCol
          ? "grid grid-cols-2 gap-x-3 gap-y-1 text-[clamp(0.76rem,1.1vw,0.9rem)] leading-[1.45] text-white"
          : "space-y-1 text-[clamp(0.76rem,1.1vw,0.9rem)] leading-[1.45] text-white"
      }
    >
      {items.map((item) => (
        <li key={item} className="flex gap-2">
          <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-[#0056d2]" />
          <span className="min-w-0 wrap-break-word">
            {displayStoredText(item, locale)}
          </span>
        </li>
      ))}
    </ul>
  );
}

function TermChips({ terms }: { terms: Term[] }) {
  const { locale } = useI18n();
  const twoCol = terms.length >= 4;
  return (
    <div
      className={
        twoCol ? "grid grid-cols-2 gap-1.5" : "flex flex-wrap gap-1.5"
      }
    >
      {terms.map((t) => (
        <div
          key={t.en}
          className="max-w-full rounded-full border border-white/95 bg-white/4 px-2.5 py-1 text-[clamp(0.72rem,1.05vw,0.85rem)] leading-snug"
        >
          <span className="font-display font-semibold text-blue-200">
            {t.en}
          </span>
          {locale === "fa" ? (
            <>
              <span className="mx-1 text-white/20">·</span>
              <span className="text-white">{t.fa}</span>
            </>
          ) : null}
        </div>
      ))}
    </div>
  );
}

function SectionLabel({ children }: { children: string }) {
  return (
    <div className="font-sans mb-1.5 text-[10px] font-bold tracking-[0.08em] text-[#9bc2ff] sm:text-[11px]">
      {children}
    </div>
  );
}

function LargeImage({ slideId, hint }: { slideId: string; hint: string }) {
  const { tx } = useI18n();
  const src = slideImageSrc(slideId);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  if (!src || failed) {
    return (
      <div className="flex h-full min-h-0 w-full flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-[#0056d2]/40 bg-[#0056d2]/[0.07] px-4 py-6 text-center">
        <div className="font-display text-[13px] font-bold text-[#9bc2ff]">
          {tx("جای عکس", "Photo placeholder")}
        </div>
        <p className="max-w-[48ch] text-[clamp(0.85rem,1.2vw,1rem)] leading-relaxed text-[#8ba0c0]">
          {hint}
        </p>
      </div>
    );
  }

  return (
    <div className="flex h-full min-h-0 w-full items-center justify-center overflow-clip rounded-2xl border border-white/10 bg-black/20 p-1.5 sm:p-2">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={src}
        alt={hint}
        className="h-full max-h-full w-auto max-w-full object-contain"
        decoding="async"
        onError={() => setFailed(true)}
      />
    </div>
  );
}

function CoverSlide({ slide }: { slide: Slide }) {
  const { locale, tx } = useI18n();
  const show = (value: string | null | undefined) => displayStoredText(value, locale);
  return (
    <SlideShell className="items-center justify-center px-2">
      <div className="mx-auto flex max-w-[520px] flex-col items-center text-center">
        <Anim>
          <div className="relative mb-2">
            <div className="absolute inset-0 scale-[1.25] rounded-full bg-[#0056d2]/25 blur-2xl" />
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={logo}
              alt={tx("لوگوی آکادمی تخصصی پیانو اتود", "Etude Piano Academy logo")}
              className="relative size-12 rounded-full object-cover ring-1 ring-[#0056d2]/55 sm:size-14"
            />
          </div>
        </Anim>
        <Anim>
          <Title
            as="h1"
            className="mb-1.5! max-w-[28ch] !text-[clamp(1.05rem,2.4vw,1.55rem)]"
          >
            {show(slide.title)}
          </Title>
        </Anim>
        <Anim>
          <p className="mx-auto max-w-[40ch] text-[clamp(0.82rem,1.2vw,0.95rem)] leading-[1.7] text-white/90">
            {show(slide.body)}
          </p>
        </Anim>
      </div>
    </SlideShell>
  );
}

function LessonSlide({
  slide,
  sessionLabel,
}: {
  slide: Slide;
  sessionLabel: string;
}) {
  const { locale, tx } = useI18n();
  const show = (value: string | null | undefined) => displayStoredText(value, locale);
  return (
    <SlideShell wide className="gap-1.5">
      <Chapter n={slide.chapter} label={show(sessionLabel)} />
      <Title>{show(slide.title)}</Title>

      <Anim className="shrink-0">
        <div className="rounded-xl border border-[#0056d2]/20 bg-[#0056d2]/10 px-3 py-1.5">
          <span className="font-sans text-[10px] font-bold text-[#9bc2ff] sm:text-[11px]">
            {tx("هدف", "Goal")} ·{" "}
          </span>
          <span className="font-sans text-[clamp(0.78rem,1.15vw,0.92rem)] leading-relaxed text-white">
            {show(slide.goal)}
          </span>
        </div>
      </Anim>

      <Anim className="min-h-0 shrink">
        <p className="line-clamp-3 text-[clamp(0.82rem,1.25vw,0.98rem)] leading-[1.65] text-white/95 sm:line-clamp-4">
          {show(slide.body)}
        </p>
      </Anim>

      <div className="grid min-h-0 flex-1 grid-cols-1 gap-2 sm:grid-cols-2 sm:items-start">
        <Anim className="min-h-0">
          <Panel className="p-2.5! sm:p-3!" strong>
            <SectionLabel>{tx("نکات کلیدی", "Key points")}</SectionLabel>
            <BulletList items={slide.bullets} />
          </Panel>
        </Anim>
        <Anim className="min-h-0">
          <Panel className="p-2.5! sm:p-3!" strong>
            <SectionLabel>{tx("اصطلاحات", "Terms")}</SectionLabel>
            <TermChips terms={slide.terms} />
          </Panel>
        </Anim>
      </div>

      {slide.funFact ? (
        <Meta>
          <span className="font-sans font-semibold text-[#9bc2ff]">
            {tx("آیا می‌دانستید؟", "Did you know?")}{" "}
          </span>
          {show(slide.funFact)}
        </Meta>
      ) : null}
    </SlideShell>
  );
}

function VisualSlide({ slide }: { slide: Slide }) {
  const { locale } = useI18n();
  const imageKey = slide.imageId?.trim() || slide.id;
  return (
    <SlideShell wide className="pb-0!">
      <Anim className="flex h-full min-h-0 w-full flex-1">
        <LargeImage
          slideId={imageKey}
          hint={displayStoredText(
            slide.imageHint ?? slide.title ?? slide.body,
            locale,
          )}
        />
      </Anim>
    </SlideShell>
  );
}

function OutroSlide({
  slide,
  sessionLabel,
}: {
  slide: Slide;
  sessionLabel: string;
}) {
  const { locale, tx, fill } = useI18n();
  const show = (value: string | null | undefined) => displayStoredText(value, locale);
  return (
    <SlideShell className="gap-1.5">
      <Chapter
        n={slide.chapter}
        label={fill(tx("پایان {session}", "End of {session}"), {
          session: show(sessionLabel),
        })}
      />
      <Title>{show(slide.title)}</Title>
      <Body className="mb-1! max-w-[78ch]! line-clamp-3">{show(slide.body)}</Body>

      <Anim className="min-h-0 flex-1">
        <div className="grid h-full gap-1.5 sm:grid-cols-2">
          {slide.bullets.map((b) => (
            <div
              key={b}
              className="rounded-xl border border-white/95 bg-white/4 px-3 py-2 text-[clamp(0.8rem,1.15vw,0.95rem)] text-white"
            >
              {show(b)}
            </div>
          ))}
        </div>
      </Anim>

      <Anim className="shrink-0">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <TermChips terms={slide.terms} />
          <div className="flex items-center gap-2">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={logo}
              alt="ETUDE"
              className="size-9 rounded-full object-cover"
            />
            <div>
              <div className="font-display text-[12px] font-bold text-white sm:text-[13px]">
                {tx("آکادمی تخصصی پیانو اتود", "Etude Piano Academy")}
              </div>
              <div className="text-[10px] text-white/70">
                Masterclass · {show(sessionLabel)}
              </div>
            </div>
          </div>
        </div>
      </Anim>

      {slide.funFact ? <Meta>{show(slide.funFact)}</Meta> : null}
    </SlideShell>
  );
}

export function SlideView({
  slide,
  sessionLabel = "Session 1",
}: {
  slide: Slide;
  sessionLabel?: string;
}) {
  const kind = (slide.kind ?? "lesson").toLowerCase();
  if (kind === "cover") return <CoverSlide slide={slide} />;
  if (kind === "visual") return <VisualSlide slide={slide} />;
  if (kind === "outro")
    return <OutroSlide slide={slide} sessionLabel={sessionLabel} />;
  return <LessonSlide slide={slide} sessionLabel={sessionLabel} />;
}
