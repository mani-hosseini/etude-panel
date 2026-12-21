import type { SessionAudience } from "@/lib/api/session-log";

export type SessionSyncMessage =
  | {
      type: "tokens";
      audience: SessionAudience;
      generation: number;
    }
  | {
      type: "logout";
      audience: SessionAudience;
      generation: number;
    };

const CHANNEL_NAME = "etude-session-sync";

type Listener = (message: SessionSyncMessage) => void;

const listeners = new Set<Listener>();
let channel: BroadcastChannel | null = null;
let started = false;

function getChannel() {
  if (typeof window === "undefined" || typeof BroadcastChannel === "undefined") {
    return null;
  }
  channel ??= new BroadcastChannel(CHANNEL_NAME);
  return channel;
}

export function publishSessionSync(message: SessionSyncMessage) {
  getChannel()?.postMessage(message);
}

export function subscribeSessionSync(listener: Listener) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function emit(message: SessionSyncMessage) {
  listeners.forEach((listener) => listener(message));
}

export function stopSessionSyncBus() {
  channel?.close();
  channel = null;
  started = false;
}

export function startSessionSyncBus() {
  if (started || typeof window === "undefined") return;
  started = true;

  const bus = getChannel();
  bus?.addEventListener("message", (event: MessageEvent<SessionSyncMessage>) => {
    if (!event.data?.type || !event.data.audience) return;
    emit(event.data);
  });

  window.addEventListener("storage", (event) => {
    if (!event.key) return;
    if (
      event.key === "etude-refresh-token" ||
      event.key === "etude-access-token" ||
      event.key === "etude-panel-session-v2"
    ) {
      emit({
        type: event.newValue ? "tokens" : "logout",
        audience: "student",
        generation: Number(
          window.localStorage.getItem("etude-student-session-gen") ?? "0",
        ),
      });
    }
    if (
      event.key === "etude-admin-refresh-token" ||
      event.key === "etude-admin-access-token" ||
      event.key === "etude-admin-session-v1"
    ) {
      emit({
        type: event.newValue ? "tokens" : "logout",
        audience: "admin",
        generation: Number(
          window.localStorage.getItem("etude-admin-session-gen") ?? "0",
        ),
      });
    }
  });
}
