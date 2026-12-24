"use client";

import { useEffect, useRef, useState } from "react";
import { AudioLines, Loader2, Pause, Play, RotateCcw } from "lucide-react";
import { useI18n } from "@/i18n/I18nProvider";
import { ApiError } from "@/lib/api/http";
import { recordingStream, type Playback } from "./recording-stream";
import type { SessionAttachment } from "@/lib/api/types";

type Recording = NonNullable<SessionAttachment["recording"]>;
function clock(value: number) {
  return [Math.floor(value / 60), Math.floor(value % 60)]
    .map((n) => String(n).padStart(2, "0"))
    .join(":");
}

export function RecordingPlayer({
  id,
  recording,
  title,
}: {
  id: string;
  recording: Recording;
  title: string;
}) {
  const { tx, digits } = useI18n();
  const audio = useRef<HTMLAudioElement>(null);
  const playback = useRef<Playback | null>(null);
  const [playing, setPlaying] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [duration, setDuration] = useState(0);
  const [time, setTime] = useState(0);
  useEffect(() => () => playback.current?.dispose(), []);

  function toggle() {
    if (playback.current) return playback.current.toggle();
    setError("");
    setLoading(true);
    playback.current = recordingStream(
      audio.current!,
      id,
      recording,
      {
        time: setTime,
        duration: setDuration,
        loading: setLoading,
        playing: setPlaying,
        error(reason) {
          playback.current?.dispose();
          playback.current = null;
          setPlaying(false);
          setLoading(false);
          const status = reason instanceof ApiError ? reason.status : 0;
          if (status === 401 || status === 403) {
            setError(
              tx(
                "دسترسی به ضبط تأیید نشد. دوباره وارد پنل شوید.",
                "Access denied. Sign in again.",
              ),
            );
          } else if (status === 404) {
            setError(
              tx(
                "ضبط یا دسترسی این جلسه پیدا نشد. صفحه را تازه کنید.",
                "Recording or session unavailable. Refresh the page.",
              ),
            );
          } else if (status === 429) {
            setError(
              tx(
                "تعداد درخواست‌ها زیاد است. کمی بعد دوباره تلاش کنید.",
                "Too many requests. Try again shortly.",
              ),
            );
          } else if (
            reason instanceof DOMException &&
            reason.name === "NotAllowedError"
          ) {
            setError(
              tx(
                "پخش صدا را در مرورگر مجاز کنید.",
                "Allow audio playback in this browser.",
              ),
            );
          } else if (
            reason instanceof DOMException &&
            reason.name === "EncodingError"
          ) {
            setError(
              tx(
                "مرورگر نتوانست صدای این ضبط را بخواند.",
                "This browser could not decode the recording.",
              ),
            );
          } else {
            setError(
              tx(
                "دریافت صدا متوقف شد. برای ادامه دوباره تلاش کنید.",
                "Audio interrupted. Retry to resume.",
              ) + (status ? " (" + status + ")" : ""),
            );
          }
        },
      },
      time,
    );
  }

  return (
    <div
      className="w-full max-w-md rounded-3xl border border-white/10 bg-white/5 p-5 text-center shadow-xl sm:p-8"
      onContextMenu={(event) => event.preventDefault()}
      onKeyDown={(event) => event.stopPropagation()}
      onTouchStart={(event) => event.stopPropagation()}
      onTouchEnd={(event) => event.stopPropagation()}
    >
      <audio ref={audio} controlsList="nodownload noremoteplayback" />
      <AudioLines className="mx-auto size-10 text-blue-400" aria-hidden />
      <p dir="auto" className="mt-3 truncate font-semibold">
        {title}
      </p>
      <p role="status" className="mt-1 text-xs text-blue-100/70">
        {error ||
          tx("ضبط جلسه · پخش آنلاین", "Session recording · Online playback")}
      </p>
      <div
        dir="ltr"
        className="mt-5 flex items-center gap-3 text-xs tabular-nums"
      >
        <span>{digits(clock(time))}</span>
        <input
          type="range"
          min={0}
          max={duration || 1}
          step={0.1}
          value={Math.min(time, duration)}
          disabled={!duration}
          aria-label={tx("زمان پخش", "Playback position")}
          className="h-6 min-w-0 flex-1 cursor-pointer accent-blue-500"
          onChange={(event) => {
            playback.current?.seek(Number(event.target.value));
            setTime(Number(event.target.value));
          }}
        />
        <span>{duration ? digits(clock(duration)) : "--:--"}</span>
      </div>
      <button
        type="button"
        onClick={toggle}
        aria-label={
          error
            ? tx("تلاش دوباره", "Retry")
            : playing
              ? tx("مکث", "Pause")
              : tx("پخش", "Play")
        }
        className="mx-auto mt-4 grid size-14 place-items-center rounded-full bg-blue-600 text-white transition hover:bg-blue-500 focus-visible:ring-2"
      >
        {error ? (
          <RotateCcw />
        ) : loading ? (
          <Loader2 className="animate-spin" />
        ) : playing ? (
          <Pause />
        ) : (
          <Play />
        )}
      </button>
    </div>
  );
}
