"use client";

import { useEffect, useRef, useState } from "react";
import { AudioLines, Loader2, Pause, Play, RotateCcw } from "lucide-react";
import { useI18n } from "@/i18n/I18nProvider";
import { studentHttp } from "@/lib/api/student-tokens";
import type { SessionAttachment } from "@/lib/api/types";

type Recording = NonNullable<SessionAttachment["recording"]>;
const codec = 'audio/mp4; codecs="mp4a.40.2"';
const secondsPerPart = 8;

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
  const cleanup = useRef<() => void>(() => {});
  const [playing, setPlaying] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);
  const [duration, setDuration] = useState(0);
  const [time, setTime] = useState(0);
  const { sessionId, term, parts } = recording;

  useEffect(() => () => cleanup.current(), []);

  function toggle() {
    const player = audio.current!;
    if (!player.paused) {
      player.pause();
      return;
    }
    const Source =
      window.MediaSource ??
      (
        window as Window & {
          ManagedMediaSource?: typeof MediaSource;
        }
      ).ManagedMediaSource;
    if (!Source?.isTypeSupported(codec)) {
      setError(true);
      return;
    }
    if (!player.hasAttribute("src")) {
      const media = new Source();
      const url = URL.createObjectURL(media);
      const controller = new AbortController();
      const { signal } = controller;
      setError(false);
      setLoading(true);
      cleanup.current = () => {
        controller.abort();
        player.pause();
        player.removeAttribute("src");
        player.load();
        URL.revokeObjectURL(url);
      };
      function fail() {
        if (signal.aborted) return;
        cleanup.current();
        setError(true);
        setLoading(false);
        setPlaying(false);
        setDuration(0);
        setTime(0);
      }
      player.addEventListener("error", fail, { signal });
      media.addEventListener(
        "sourceopen",
        () => {
          try {
            const buffer = media.addSourceBuffer(codec);
            buffer.addEventListener("error", fail, { signal });
            let busy = false;
            // The final fragment gives the exact duration, including a partial last part.
            const initial = [0, parts];
            function pump() {
              if (busy || signal.aborted || buffer.updating) return;
              let part = initial.shift();
              if (part === undefined) {
                if (!buffer.buffered.length) return fail();
                if (!Number.isFinite(media.duration)) {
                  media.duration = buffer.buffered.end(
                    buffer.buffered.length - 1,
                  );
                }
                setDuration(media.duration);
                const current = Math.min(
                  parts,
                  Math.floor(player.currentTime / secondsPerPart) + 1,
                );
                for (let n = current; n <= Math.min(parts, current + 1); n++) {
                  const point = (n - 1) * secondsPerPart + 0.01;
                  const ranges = buffer.buffered;
                  let present = false;
                  for (let i = 0; i < ranges.length; i++) {
                    if (ranges.start(i) <= point && point < ranges.end(i))
                      present = true;
                  }
                  if (!present) {
                    part = n;
                    break;
                  }
                }
              }
              if (part === undefined) {
                if (
                  media.readyState === "open" &&
                  player.currentTime >= (parts - 1) * secondsPerPart
                ) {
                  media.endOfStream();
                }
                return;
              }
              busy = true;
              void studentHttp
                .audioPart(
                  `/sessions/${sessionId}/recordings/${id}/${part}?term=${term}`,
                  signal,
                )
                .then((data) => {
                  if (signal.aborted) return;
                  buffer.appendBuffer(data);
                  busy = false;
                })
                .catch(fail);
            }
            buffer.addEventListener("updateend", pump, { signal });
            player.addEventListener("timeupdate", pump, { signal });
            player.addEventListener("seeking", pump, { signal });
            pump();
          } catch {
            fail();
          }
        },
        { once: true, signal },
      );
      player.disableRemotePlayback = true;
      player.src = url;
    }
    void player.play().catch((reason) => {
      if (reason.name !== "AbortError") {
        cleanup.current();
        setLoading(false);
        setError(true);
      }
    });
  }

  return (
    <div
      className="w-full max-w-md rounded-3xl border border-white/10 bg-white/5 p-5 text-center shadow-xl sm:p-8"
      onContextMenu={(event) => event.preventDefault()}
      onKeyDown={(event) => event.stopPropagation()}
      onTouchStart={(event) => event.stopPropagation()}
      onTouchEnd={(event) => event.stopPropagation()}
    >
      <audio
        ref={audio}
        controlsList="nodownload noremoteplayback"
        onPlaying={() => {
          setPlaying(true);
          setLoading(false);
        }}
        onWaiting={() => setLoading(true)}
        onPause={() => {
          setPlaying(false);
          setLoading(false);
        }}
        onTimeUpdate={(event) => setTime(event.currentTarget.currentTime)}
        onEnded={() => {
          setPlaying(false);
          setLoading(false);
        }}
      />
      <AudioLines className="mx-auto size-10 text-blue-400" aria-hidden />
      <p dir="auto" className="mt-3 truncate font-semibold">
        {title}
      </p>
      <p role="status" className="mt-1 text-xs text-blue-100/70">
        {error
          ? tx(
              "پخش ممکن نشد. اتصال و پشتیبانی مرورگر را بررسی کنید.",
              "Check your connection and browser support.",
            )
          : tx("ضبط جلسه · پخش آنلاین", "Session recording · Online playback")}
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
            audio.current!.currentTime = Number(event.target.value);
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
