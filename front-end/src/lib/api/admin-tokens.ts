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

const ACCESS_KEY = "etude-admin-access-token";
const REFRESH_KEY = "etude-admin-refresh-token";
const GEN_KEY = "etude-admin-session-gen";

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

export function getAdminAccessToken() {
  if (typeof window === "undefined") return accessTokenMemory;
  const stored = readStorage(ACCESS_KEY);
  if (!stored) {
    accessTokenMemory = null;
    return null;
  }
  accessTokenMemory = stored;
  return stored;
}

export function getAdminRefreshToken() {
  if (typeof window === "undefined") return refreshTokenMemory;
  const stored = readStorage(REFRESH_KEY);
  if (!stored) {
    refreshTokenMemory = null;
    return null;
  }
  refreshTokenMemory = stored;
  return stored;
}

export function getAdminSessionGeneration() {
  if (typeof window === "undefined") return generationMemory;
  return Number(readStorage(GEN_KEY) ?? generationMemory ?? 0) || 0;
}

export function bumpAdminSessionGeneration() {
  const next = getAdminSessionGeneration() + 1;
  generationMemory = next;
  if (typeof window !== "undefined") {
    window.localStorage.setItem(GEN_KEY, String(next));
  }
  return next;
}

export function setAdminTokens(accessToken: string, refreshToken: string) {
  accessTokenMemory = accessToken;
  refreshTokenMemory = refreshToken;
  if (typeof window !== "undefined") {
    window.localStorage.setItem(ACCESS_KEY, accessToken);
    window.localStorage.setItem(REFRESH_KEY, refreshToken);
    publishSessionSync({
      type: "tokens",
      audience: "admin",
      generation: getAdminSessionGeneration(),
    });
  }
}

export function clearAdminTokens() {
  accessTokenMemory = null;
  refreshTokenMemory = null;
  if (typeof window !== "undefined") {
    window.localStorage.removeItem(ACCESS_KEY);
    window.localStorage.removeItem(REFRESH_KEY);
    publishSessionSync({
      type: "logout",
      audience: "admin",
      generation: getAdminSessionGeneration(),
    });
  }
}

function redirectAdminToLogin() {
  if (typeof window === "undefined") return;
  if (window.location.pathname === "/admin/login") return;
  window.localStorage.removeItem("etude-admin-session-v1");
  window.location.replace("/admin/login");
}

function handleAdminSync() {
  startSessionSyncBus();
  subscribeSessionSync((message) => {
    if (message.audience !== "admin") return;
    syncMemoryFromStorage();
    if (message.type === "logout" || !getAdminRefreshToken()) {
      logSessionEnd("admin", "cross_tab_logout");
      window.localStorage.removeItem("etude-admin-session-v1");
      redirectAdminToLogin();
    }
  });
}

if (typeof window !== "undefined") {
  handleAdminSync();
}

export const adminHttp = createApiRequester({
  audience: "admin",
  getAccess: getAdminAccessToken,
  getRefresh: getAdminRefreshToken,
  setTokens: setAdminTokens,
  clearTokens: clearAdminTokens,
  getGeneration: getAdminSessionGeneration,
  bumpGeneration: bumpAdminSessionGeneration,
  onUnauthorized: redirectAdminToLogin,
});
