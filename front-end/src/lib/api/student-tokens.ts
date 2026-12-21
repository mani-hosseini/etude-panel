import { createApiRequester } from "@/lib/api/http";
import { logSessionEnd } from "@/lib/api/session-log";
import {
  publishSessionSync,
  startSessionSyncBus,
  subscribeSessionSync,
} from "@/lib/api/session-sync";

let accessTokenMemory: string | null = null;
let refreshTokenMemory: string | null = null;
let generationMemory = 0;

const ACCESS_KEY = "etude-access-token";
const REFRESH_KEY = "etude-refresh-token";
const GEN_KEY = "etude-student-session-gen";

function readStorage(key: string) {
  if (typeof window === "undefined") return null;
  return window.localStorage.getItem(key);
}

function syncMemoryFromStorage() {
  if (typeof window === "undefined") return;
  accessTokenMemory = readStorage(ACCESS_KEY);
  refreshTokenMemory = readStorage(REFRESH_KEY);
  generationMemory = Number(readStorage(GEN_KEY) ?? "0") || 0;
}

export function getStudentSessionGeneration() {
  if (typeof window === "undefined") return generationMemory;
  return Number(readStorage(GEN_KEY) ?? generationMemory ?? 0) || 0;
}

export function bumpStudentSessionGeneration() {
  const next = getStudentSessionGeneration() + 1;
  generationMemory = next;
  if (typeof window !== "undefined") {
    window.localStorage.setItem(GEN_KEY, String(next));
  }
  return next;
}

export function getStoredAccessToken() {
  if (typeof window === "undefined") return accessTokenMemory;
  const stored = readStorage(ACCESS_KEY);
  if (!stored) {
    accessTokenMemory = null;
    return null;
  }
  accessTokenMemory = stored;
  return stored;
}

export function getStoredRefreshToken() {
  if (typeof window === "undefined") return refreshTokenMemory;
  const stored = readStorage(REFRESH_KEY);
  if (!stored) {
    refreshTokenMemory = null;
    return null;
  }
  refreshTokenMemory = stored;
  return stored;
}

export function setTokens(accessToken: string, refreshToken: string) {
  accessTokenMemory = accessToken;
  refreshTokenMemory = refreshToken;
  if (typeof window !== "undefined") {
    window.localStorage.setItem(ACCESS_KEY, accessToken);
    window.localStorage.setItem(REFRESH_KEY, refreshToken);
    publishSessionSync({
      type: "tokens",
      audience: "student",
      generation: getStudentSessionGeneration(),
    });
  }
}

export function clearTokens() {
  accessTokenMemory = null;
  refreshTokenMemory = null;
  if (typeof window !== "undefined") {
    window.localStorage.removeItem(ACCESS_KEY);
    window.localStorage.removeItem(REFRESH_KEY);
    publishSessionSync({
      type: "logout",
      audience: "student",
      generation: getStudentSessionGeneration(),
    });
  }
}

function redirectStudentToLogin() {
  if (typeof window === "undefined") return;
  const path = window.location.pathname;
  if (path === "/login" || path === "/") return;
  window.localStorage.removeItem("etude-panel-session-v2");
  window.location.replace("/login");
}

function handleStudentSync() {
  startSessionSyncBus();
  subscribeSessionSync((message) => {
    if (message.audience !== "student") return;
    syncMemoryFromStorage();
    if (message.type === "logout" || !getStoredRefreshToken()) {
      logSessionEnd("student", "cross_tab_logout");
      window.localStorage.removeItem("etude-panel-session-v2");
      redirectStudentToLogin();
    }
  });
}

if (typeof window !== "undefined") {
  handleStudentSync();
}

export const studentHttp = createApiRequester({
  audience: "student",
  getAccess: getStoredAccessToken,
  getRefresh: getStoredRefreshToken,
  setTokens,
  clearTokens,
  getGeneration: getStudentSessionGeneration,
  bumpGeneration: bumpStudentSessionGeneration,
  onUnauthorized: redirectStudentToLogin,
});
