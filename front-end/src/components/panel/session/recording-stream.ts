import { studentHttp } from "@/lib/api/student-tokens";
import type { SessionAttachment } from "@/lib/api/types";

type Recording = NonNullable<SessionAttachment["recording"]>;
const codec = 'audio/mp4; codecs="mp4a.40.2"';
const partSeconds = 8;

type Listener = {
  time: (value: number) => void;
  duration: (value: number) => void;
  loading: (value: boolean) => void;
  playing: (value: boolean) => void;
  error: (reason: unknown) => void;
};

export type Playback = {
  toggle: () => void;
  seek: (time: number) => void;
  dispose: () => void;
};

export function recordingStream(
  player: HTMLAudioElement,
  id: string,
  recording: Recording,
  listener: Listener,
  start: number,
): Playback {
  const { sessionId, term, parts } = recording;
  const controller = new AbortController();
  const { signal } = controller;
  const read = (part: number) =>
    studentHttp.audioPart(
      `/sessions/${sessionId}/recordings/${id}/${part}?term=${term}`,
      signal,
    );
  const Source =
    window.MediaSource ??
    (
      window as Window & {
        ManagedMediaSource?: typeof MediaSource;
      }
    ).ManagedMediaSource;
  let position = start;
  let fallback: Playback | undefined;
  let url = "";
  let wanted = true;
  let disposed = false;
  let initialized = false;

  function release() {
    controller.abort();
    player.pause();
    player.removeAttribute("src");
    player.load();
    if (url) URL.revokeObjectURL(url);
    url = "";
  }
  function fail(reason: unknown) {
    if (!disposed && !signal.aborted) listener.error(reason);
  }
  function switchDecoder() {
    if (disposed || signal.aborted) return;
    release();
    try {
      fallback = decodedPlayback(id, recording, listener, position, wanted);
    } catch (reason) {
      listener.error(reason);
    }
  }
  function play() {
    void player.play().catch((reason) => {
      if (reason.name === "NotSupportedError") switchDecoder();
      else if (reason.name !== "AbortError") fail(reason);
    });
  }
  function open() {
    if (!Number.isInteger(parts) || parts < 1)
      return fail(new Error("Invalid recording"));
    if (!Source?.isTypeSupported(codec)) return switchDecoder();
    const media = new Source();
    url = URL.createObjectURL(media);
    player.disableRemotePlayback = true;
    player.addEventListener("error", switchDecoder, { signal });
    // Some browsers claim codec support but never start consuming buffered data.
    let fetching = false;
    let stalledSince = 0;
    let lastTime = -1;
    const watchdog = setInterval(() => {
      if (
        !wanted ||
        player.ended ||
        player.currentTime !== lastTime ||
        !player.buffered.length
      ) {
        stalledSince = 0;
        lastTime = player.currentTime;
      } else {
        stalledSince ||= Date.now();
        if (Date.now() - stalledSince >= 10000 && !fetching) switchDecoder();
      }
    }, 1000);
    signal.addEventListener("abort", () => clearInterval(watchdog), {
      once: true,
    });
    player.addEventListener(
      "playing",
      () => {
        listener.playing(true);
        listener.loading(false);
      },
      { signal },
    );
    player.addEventListener("waiting", () => listener.loading(wanted), {
      signal,
    });
    player.addEventListener(
      "pause",
      () => {
        listener.playing(false);
        listener.loading(false);
      },
      { signal },
    );
    player.addEventListener(
      "ended",
      () => {
        wanted = false;
      },
      { signal },
    );
    player.addEventListener(
      "timeupdate",
      () => {
        if (!initialized) return;
        position = player.currentTime;
        listener.time(position);
      },
      { signal },
    );
    media.addEventListener(
      "sourceopen",
      () => {
        try {
          const buffer = media.addSourceBuffer(codec);
          const loaded = new Set<number>();
          let pending: number | undefined;

          let duration = parts * partSeconds;
          function pump() {
            if (
              fetching ||
              signal.aborted ||
              buffer.updating ||
              media.readyState === "closed"
            )
              return;
            // Real AAC boundaries drift from the nominal eight-second grid.
            // Track successful appends by index and include the preceding part on seeks.
            const index = Math.min(
              parts,
              Math.floor(position / partSeconds) + 1,
            );
            let next = 0;
            if (initialized) {
              next = Math.max(1, index - 1);
              const end = Math.min(parts, index + 2);
              while (next <= end && loaded.has(next)) next++;
              if (next > end) {
                if (
                  media.readyState === "open" &&
                  index >= parts - 1 &&
                  loaded.has(parts)
                ) {
                  media.endOfStream();
                }
                return;
              }
            }
            fetching = true;
            void read(next)
              .then((data) => {
                if (signal.aborted) return;
                pending = next;
                fetching = false;
                try {
                  buffer.appendBuffer(data);
                } catch {
                  switchDecoder();
                }
              })
              .catch(fail);
          }
          buffer.addEventListener("error", switchDecoder, { signal });
          buffer.addEventListener(
            "updateend",
            () => {
              if (signal.aborted) return;
              try {
                if (pending !== undefined) {
                  const part = pending;
                  pending = undefined;
                  loaded.add(part);
                  if (!initialized) {
                    initialized = true;
                    media.duration = duration;
                    listener.duration(duration);
                    if (position) player.currentTime = position;
                  }
                  if (part === parts && buffer.buffered.length) {
                    duration = buffer.buffered.end(buffer.buffered.length - 1);
                    listener.duration(duration);
                  }
                  // Keep a finite back buffer on long lessons.
                  const cut = Math.floor(position / partSeconds) - 12;
                  if (
                    cut > 0 &&
                    buffer.buffered.length &&
                    buffer.buffered.start(0) < cut * partSeconds
                  ) {
                    for (const n of loaded) if (n <= cut + 1) loaded.delete(n);
                    buffer.remove(0, cut * partSeconds);
                    return;
                  }
                }
                pump();
              } catch {
                switchDecoder();
              }
            },
            { signal },
          );
          player.addEventListener("timeupdate", pump, { signal });
          player.addEventListener(
            "seeking",
            () => {
              position = player.currentTime;
              pump();
            },
            { signal },
          );
          pump();
        } catch {
          switchDecoder();
        }
      },
      { once: true, signal },
    );
    player.src = url;
    play();
  }
  const playback: Playback = {
    toggle() {
      if (fallback) return fallback.toggle();
      wanted = player.paused;
      if (wanted) play();
      else player.pause();
    },
    seek(value) {
      if (fallback) return fallback.seek(value);
      position = value;
      if (initialized) player.currentTime = value;
    },
    dispose() {
      disposed = true;
      fallback?.dispose();
      release();
    },
  };
  queueMicrotask(() => {
    if (disposed) return;
    try {
      open();
    } catch {
      switchDecoder();
    }
  });
  return playback;
}

// Browsers without usable MediaSource can still decode individual AAC fragments.
// Schedule only the current and next fragment, without exposing a complete file URL.
function decodedPlayback(
  id: string,
  recording: Recording,
  listener: Listener,
  start: number,
  autoplay: boolean,
): Playback {
  const { sessionId, term, parts } = recording;
  const context = new AudioContext();
  let active: AbortController | undefined;
  let position = start;
  let offset = 0;
  let running = false;
  let duration = parts * partSeconds;
  listener.duration(duration);

  function stop() {
    active?.abort();
    active = undefined;
    running = false;
  }
  async function begin() {
    stop();
    const { signal } = (active = new AbortController());
    const read = (part: number) =>
      studentHttp.audioPart(
        `/sessions/${sessionId}/recordings/${id}/${part}?term=${term}`,
        signal,
      );
    listener.loading(true);
    try {
      await context.resume();
      if (signal.aborted) return;
      const init = await read(0);
      if (signal.aborted) return;
      let index = Math.min(parts, Math.floor(position / partSeconds) + 1);
      let when = 0;
      let first = true;
      const nodes = new Set<AudioBufferSourceNode>();
      const timer = window.setInterval(() => {
        if (running) {
          position = Math.min(duration, context.currentTime + offset);
          listener.time(position);
        }
      }, 200);
      signal.addEventListener(
        "abort",
        () => {
          clearInterval(timer);
          nodes.forEach((node) => node.stop());
        },
        { once: true },
      );
      let scheduling = false;
      async function schedule() {
        if (scheduling) return;
        scheduling = true;
        try {
          while (!signal.aborted && nodes.size < 2 && index <= parts) {
            await queuePart();
          }
        } finally {
          scheduling = false;
        }
      }
      async function queuePart() {
        if (signal.aborted || index > parts) return;
        const part = index++;
        const fragment = await read(part);
        if (signal.aborted) return;
        const bytes = new Uint8Array(init.byteLength + fragment.byteLength);
        bytes.set(new Uint8Array(init));
        bytes.set(new Uint8Array(fragment), init.byteLength);
        const audio = await context.decodeAudioData(bytes.buffer);
        if (signal.aborted) return;
        const node = context.createBufferSource();
        node.buffer = audio;
        node.connect(context.destination);
        const skip = first
          ? Math.max(0, position - (part - 1) * partSeconds)
          : 0;
        if (first || when < context.currentTime) {
          when = context.currentTime;
          offset = position - when;
        }
        first = false;
        nodes.add(node);
        node.onended = () => {
          nodes.delete(node);
          if (signal.aborted) return;
          if (part === parts) {
            stop();
            position = 0;
            listener.time(0);
            listener.playing(false);
            listener.loading(false);
          } else {
            if (!nodes.size) {
              running = false;
              listener.loading(true);
            }
            void schedule().catch(report);
          }
        };
        node.start(when, skip);
        when += audio.duration - skip;
        running = true;
        listener.playing(true);
        listener.loading(false);
        if (part === parts) {
          duration = when + offset;
          listener.duration(duration);
        }
      }
      function report(reason: unknown) {
        if (!signal.aborted) listener.error(reason);
      }
      await schedule();
    } catch (reason) {
      if (!signal.aborted) listener.error(reason);
    }
  }
  if (autoplay) void begin();
  return {
    toggle() {
      if (!active) return void begin();
      if (running) position = context.currentTime + offset;
      stop();
      listener.playing(false);
      listener.loading(false);
    },
    seek(value) {
      position = value;
      if (active) void begin();
    },
    dispose() {
      stop();
      void context.close();
    },
  };
}
