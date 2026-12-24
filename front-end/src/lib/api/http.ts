/** Shared HTTP helpers for student + admin API clients. */

import { toAudienceMessage } from "@/lib/api/errors";
import { logSessionEnd, type SessionAudience } from "@/lib/api/session-log";
import { withSessionLock } from "@/lib/api/session-lock";

export const API_BASE =
  process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "") ??
  "http://localhost:4000/api/v1";

/** Origin for uploaded media (same host as API, without /api/v1). */
export const MEDIA_ORIGIN =
  process.env.NEXT_PUBLIC_MEDIA_URL?.replace(/\/$/, "") ??
  API_BASE.replace(/\/api\/v1\/?$/, "");

export function resolveMediaUrl(
  pathOrId: string | null | undefined,
): string | null {
  if (!pathOrId) return null;
  if (/^https?:\/\//i.test(pathOrId)) return pathOrId;
  if (pathOrId.startsWith("/uploads/")) return `${MEDIA_ORIGIN}${pathOrId}`;
  if (pathOrId.startsWith("uploads/")) return `${MEDIA_ORIGIN}/${pathOrId}`;
  return null;
}

export type ApiErrorPayload = {
  success: false;
  error: {
    code: string;
    message: string;
    details?: unknown;
  };
};

export type ApiSuccessPayload<T> = {
  success: true;
  data: T;
  meta?: Record<string, unknown>;
};

export class ApiError extends Error {
  status: number;
  code: string;

  constructor(status: number, code: string, message: string) {
    super(toAudienceMessage(status, code, message));
    this.status = status;
    this.code = code;
  }
}

export type PaginationMeta = {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPrevPage: boolean;
};

export type RequestOptions = {
  method?: string;
  body?: unknown;
  token?: string | null;
  auth?: boolean;
};

type TokenStore = {
  audience: SessionAudience;
  getAccess: () => string | null;
  getRefresh: () => string | null;
  setTokens: (access: string, refresh: string) => void;
  clearTokens: () => void;
  getGeneration: () => number;
  bumpGeneration: () => number;
  /** Called after a failed refresh / expired session. Redirect; do not toast. */
  onUnauthorized?: () => void;
};

const REFRESH_TIMEOUT_MS = 15_000;

type UploadProgress = (percent: number) => void;

// Only uploads requesting byte progress need XHR. Keep auth and refresh in authorizedFetch.
function sendUpload(
  url: string,
  method: string,
  headers: Headers,
  body: FormData,
  onProgress: UploadProgress,
): Promise<Response> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && event.total > 0) {
        onProgress(Math.floor((event.loaded / event.total) * 100));
      }
    };
    xhr.upload.onload = () => onProgress(100);
    xhr.onerror = xhr.onabort = xhr.ontimeout = () => reject(new Error("Upload failed"));
    xhr.onload = () => {
      if (!xhr.status) return reject(new Error("No response"));
      resolve(new Response(xhr.responseText || null, { status: xhr.status }));
    };
    xhr.open(method, url);
    headers.forEach((value, name) => xhr.setRequestHeader(name, value));
    onProgress(0);
    xhr.send(body);
  });
}

export async function parseResponseData<T>(response: Response): Promise<{
  data: T;
  meta?: PaginationMeta;
}> {
  let json: ApiSuccessPayload<T> | ApiErrorPayload;
  try {
    json = (await response.json()) as
      | ApiSuccessPayload<T>
      | ApiErrorPayload;
  } catch {
    throw new ApiError(
      response.status,
      response.status >= 500 ? "INTERNAL_SERVER_ERROR" : "BAD_RESPONSE",
      "خطای ناشناخته از سرور",
    );
  }

  if (!response.ok || !("success" in json) || json.success === false) {
    const err = json as ApiErrorPayload;
    throw new ApiError(
      response.status,
      err.error?.code ?? "UNKNOWN",
      err.error?.message ?? "خطای ناشناخته از سرور",
    );
  }

  return {
    data: json.data,
    meta: json.meta as PaginationMeta | undefined,
  };
}

function isTransientStatus(status: number) {
  return status === 429 || status >= 500;
}

export function createApiRequester(store: TokenStore) {
  let refreshInFlight: Promise<string | null> | null = null;
  let endingSession = false;

  function expireSession(reason: Parameters<typeof logSessionEnd>[1]): never {
    if (!endingSession) {
      endingSession = true;
      void (async () => {
        try {
          const { unsubscribeCurrentDevice } = await import("@/lib/pwa/push");
          await unsubscribeCurrentDevice();
        } catch {
          // Keep session teardown going even if this device cannot unsubscribe.
        }
        store.bumpGeneration();
        store.clearTokens();
        logSessionEnd(store.audience, reason);
        store.onUnauthorized?.();
      })();
    }
    throw new ApiError(401, "UNAUTHORIZED", "نشست شما پایان یافته است.");
  }

  async function refreshAccessToken(): Promise<string | null> {
    if (refreshInFlight) return refreshInFlight;

    refreshInFlight = withSessionLock(
      `etude-refresh-${store.audience}`,
      async () => {
        const generation = store.getGeneration();
        const refreshAtStart = store.getRefresh();
        const accessAtStart = store.getAccess();
        if (!refreshAtStart) return null;

        const latestAccess = store.getAccess();
        const latestRefresh = store.getRefresh();
        if (
          latestAccess &&
          latestRefresh &&
          (latestAccess !== accessAtStart || latestRefresh !== refreshAtStart)
        ) {
          return latestAccess;
        }

        let response: Response;
        try {
          response = await fetch(`${API_BASE}/auth/refresh`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ refreshToken: refreshAtStart }),
            signal: AbortSignal.timeout(REFRESH_TIMEOUT_MS),
          });
        } catch {
          throw new ApiError(0, "NETWORK", "اتصال برقرار نشد.");
        }

        if (store.getGeneration() !== generation) {
          return store.getAccess();
        }

        if (isTransientStatus(response.status)) {
          throw new ApiError(
            response.status,
            response.status === 429 ? "RATE_LIMITED" : "INTERNAL_SERVER_ERROR",
            "تمدید نشست موقتاً ممکن نشد.",
          );
        }

        if (!response.ok) {
          const rotatedAccess = store.getAccess();
          const rotatedRefresh = store.getRefresh();
          if (
            rotatedAccess &&
            rotatedRefresh &&
            rotatedRefresh !== refreshAtStart
          ) {
            return rotatedAccess;
          }
          return null;
        }

        const { data } = await parseResponseData<{
          accessToken: string;
          refreshToken: string;
        }>(response);

        if (store.getGeneration() !== generation) {
          return store.getAccess();
        }

        store.setTokens(data.accessToken, data.refreshToken);
        return data.accessToken;
      },
    ).finally(() => {
      refreshInFlight = null;
    });

    return refreshInFlight;
  }

  async function authorizedFetch(
    path: string,
    init: RequestInit,
    useAuth: boolean,
    onProgress?: UploadProgress,
  ): Promise<Response> {
    const headers = new Headers(init.headers);
    if (!headers.has("Accept")) headers.set("Accept", "application/json");

    const token = useAuth ? store.getAccess() : null;
    if (token) headers.set("Authorization", `Bearer ${token}`);

    const url = `${API_BASE}${path.startsWith("/") ? path : `/${path}`}`;
    const send = () =>
      onProgress && init.body instanceof FormData
        ? sendUpload(url, init.method ?? "POST", headers, init.body, onProgress)
        : fetch(url, { ...init, headers, cache: "no-store" });
    let response = await send();

    if (response.status === 401 && useAuth) {
      const accessAtStart = store.getAccess();
      if (store.getRefresh()) {
        let nextToken: string | null = null;
        try {
          nextToken = await refreshAccessToken();
        } catch (error) {
          if (error instanceof ApiError) throw error;
          throw new ApiError(0, "NETWORK", "اتصال برقرار نشد.");
        }
        if (!nextToken && store.getAccess() && store.getAccess() !== accessAtStart) {
          nextToken = store.getAccess();
        }
        if (nextToken) {
          headers.set("Authorization", `Bearer ${nextToken}`);
          response = await send();
          if (response.status !== 401) return response;
          expireSession("retry_unauthorized");
        }
      }
      expireSession(store.getRefresh() ? "refresh_rejected" : "refresh_missing");
    }

    return response;
  }

  async function request<T>(
    path: string,
    options: RequestOptions = {},
  ): Promise<{ data: T; meta?: PaginationMeta }> {
    const headers: Record<string, string> = {};
    if (options.body !== undefined) {
      headers["Content-Type"] = "application/json";
    }

    const useAuth = options.auth !== false;
    let response: Response;
    try {
      response = await authorizedFetch(
        path,
        {
          method: options.method ?? (options.body ? "POST" : "GET"),
          headers,
          body:
            options.body !== undefined ? JSON.stringify(options.body) : undefined,
        },
        useAuth,
      );
    } catch (error) {
      if (error instanceof ApiError) throw error;
      throw new ApiError(0, "NETWORK", "اتصال برقرار نشد.");
    }

    return parseResponseData<T>(response);
  }

  async function upload<T>(
    path: string,
    formData: FormData,
    options: { method?: string; auth?: boolean; onProgress?: UploadProgress } = {},
  ): Promise<T> {
    const useAuth = options.auth !== false;
    let response: Response;
    try {
      response = await authorizedFetch(
        path,
        {
          method: options.method ?? "POST",
          body: formData,
        },
        useAuth,
        options.onProgress,
      );
    } catch (error) {
      if (error instanceof ApiError) throw error;
      throw new ApiError(0, "NETWORK", "اتصال برقرار نشد.");
    }
    const { data } = await parseResponseData<T>(response);
    return data;
  }

  return {
    request,
    requestData: async <T>(path: string, options?: RequestOptions) => {
      const { data } = await request<T>(path, options);
      return data;
    },
    refreshAccessToken,
    upload,
    audioPart: async (path: string, signal: AbortSignal) => {
      for (let attempt = 0; ; attempt++) {
        if (signal.aborted) throw new DOMException("Cancelled", "AbortError");
        const request = new AbortController();
        const cancel = () => request.abort();
        signal.addEventListener("abort", cancel, { once: true });
        const timer = setTimeout(cancel, 15000);
        try {
          const response = await authorizedFetch(
            path,
            { signal: request.signal, headers: { Accept: "audio/mp4" } },
            true,
          );
          if (!response.ok) {
            throw new ApiError(response.status, "AUDIO_PART", "دریافت صدا انجام نشد.");
          }
          const data = await response.arrayBuffer();
          // A proxy can change the MIME type. Check the ISO BMFF box itself.
          const type = String.fromCharCode(...new Uint8Array(data.slice(4, 8)));
          if (!["ftyp", "styp", "sidx", "moof"].includes(type)) {
            throw new ApiError(502, "INVALID_AUDIO", "پاسخ صوتی نامعتبر است.");
          }
          return data;
        } catch (error) {
          if (signal.aborted) throw error;
          const status = error instanceof ApiError ? error.status : 0;
          if (attempt >= 2 || (status > 0 && !isTransientStatus(status) && status !== 408)) {
            throw error;
          }
          const delay = (status === 429 ? 1500 : 350) * (attempt + 1);
          await new Promise((resolve) => setTimeout(resolve, delay));
        } finally {
          clearTimeout(timer);
          signal.removeEventListener("abort", cancel);
        }
      }
    },
    download: async (path: string): Promise<Blob> => {
      let response: Response;
      try {
        response = await authorizedFetch(path, { method: "GET" }, true);
      } catch (error) {
        if (error instanceof ApiError) throw error;
        throw new ApiError(0, "NETWORK", "اتصال برقرار نشد.");
      }

      const contentType = response.headers.get("content-type") ?? "";
      if (!response.ok || contentType.includes("application/json")) {
        await parseResponseData(response);
        throw new ApiError(
          response.status,
          "BAD_RESPONSE",
          "دانلود فایل انجام نشد.",
        );
      }

      return response.blob();
    },
  };
}
