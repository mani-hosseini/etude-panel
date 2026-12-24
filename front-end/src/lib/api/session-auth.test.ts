import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, it } from "node:test";

import { createApiRequester } from "./http";
import { withSessionLock } from "./session-lock";
import { stopSessionSyncBus } from "./session-sync";

type MemoryStore = {
  access: string | null;
  refresh: string | null;
  generation: number;
  cleared: number;
  unauthorized: number;
};

function jsonResponse(status: number, body: unknown) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function createStore(initial?: Partial<MemoryStore>) {
  const state: MemoryStore = {
    access: "access-old",
    refresh: "refresh-old",
    generation: 1,
    cleared: 0,
    unauthorized: 0,
    ...initial,
  };
  return {
    state,
    store: {
      audience: "student" as const,
      getAccess: () => state.access,
      getRefresh: () => state.refresh,
      setTokens: (access: string, refresh: string) => {
        state.access = access;
        state.refresh = refresh;
      },
      clearTokens: () => {
        state.access = null;
        state.refresh = null;
        state.cleared += 1;
      },
      getGeneration: () => state.generation,
      bumpGeneration: () => {
        state.generation += 1;
        return state.generation;
      },
      onUnauthorized: () => {
        state.unauthorized += 1;
      },
    },
  };
}

describe("session refresh", () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    Object.defineProperty(globalThis, "navigator", {
      configurable: true,
      value: {},
    });
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    stopSessionSyncBus();
  });

  it("keeps authorization and progress when an upload needs a token refresh", async () => {
    const original = globalThis.XMLHttpRequest;
    const tokens: string[] = [];
    const progress: number[] = [];
    const form = new FormData();
    class UploadRequest {
      upload = { onprogress: (event: Partial<ProgressEvent>) => void event, onload: () => {} };
      status = 0;
      responseText = "";
      onload = () => {};
      open() {}
      setRequestHeader(name: string, value: string) {
        if (name === "authorization") tokens.push(value);
      }
      send(body: FormData) {
        assert.equal(body, form);
        this.upload.onprogress({ lengthComputable: true, loaded: 1, total: 2 });
        this.upload.onload();
        this.status = tokens.length === 1 ? 401 : 201;
        this.responseText = JSON.stringify({ success: true, data: "saved" });
        this.onload();
      }
    }
    globalThis.XMLHttpRequest = UploadRequest as unknown as typeof XMLHttpRequest;
    globalThis.fetch = async () => jsonResponse(200, {
      success: true,
      data: { accessToken: "access-new", refreshToken: "refresh-new" },
    });
    try {
      const api = createApiRequester(createStore().store);
      const result = await api.upload("/attachments", form, {
        onProgress: (percent) => progress.push(percent),
      });
      assert.equal(result, "saved");
      assert.deepEqual(tokens, ["Bearer access-old", "Bearer access-new"]);
      assert.deepEqual(progress, [0, 50, 100, 0, 50, 100]);
    } finally {
      globalThis.XMLHttpRequest = original;
    }
  });

  it("retries a transient audio failure with the same authorization", async () => {
    const api = createApiRequester(createStore().store);
    let calls = 0;
    globalThis.fetch = async (_, options) => {
      assert.equal(new Headers(options?.headers).get("Authorization"), "Bearer access-old");
      if (++calls === 1) return new Response(null, { status: 503 });
      return new Response("0000stypdata", { headers: { "Content-Type": "application/octet-stream" } });
    };
    const part = await api.audioPart("/recordings/1", new AbortController().signal);
    assert.equal(new TextDecoder().decode(part), "0000stypdata");
    assert.equal(calls, 2);
  });

  it("never retries private recording denials or missing fragments", async () => {
    const api = createApiRequester(createStore().store);
    for (const status of [403, 404]) {
      let calls = 0;
      globalThis.fetch = async () => {
        calls++;
        return new Response(null, { status });
      };
      await assert.rejects(api.audioPart("/recordings/1", new AbortController().signal), { status });
      assert.equal(calls, 1);
    }
  });

  it("cancels the in-flight audio request when leaving the player", async () => {
    const api = createApiRequester(createStore().store);
    const controller = new AbortController();
    let calls = 0;
    globalThis.fetch = (_, options) => new Promise<Response>((_, reject) => {
      calls++;
      options?.signal?.addEventListener("abort", () => reject(new DOMException("Cancelled", "AbortError")));
    });
    const request = api.audioPart("/recordings/1", controller.signal);
    controller.abort();
    await assert.rejects(request, { name: "AbortError" });
    assert.equal(calls, 1);
  });

  it("single-flights concurrent refresh calls", async () => {
    let refreshCalls = 0;
    globalThis.fetch = (async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.endsWith("/auth/refresh")) {
        refreshCalls += 1;
        await new Promise((resolve) => setTimeout(resolve, 30));
        return jsonResponse(200, {
          success: true,
          data: { accessToken: "access-new", refreshToken: "refresh-new" },
        });
      }
      return jsonResponse(401, {
        success: false,
        error: { code: "UNAUTHORIZED", message: "expired" },
      });
    }) as typeof fetch;

    const { store } = createStore();
    const api = createApiRequester(store);
    const [first, second] = await Promise.all([
      api.refreshAccessToken(),
      api.refreshAccessToken(),
    ]);
    assert.equal(refreshCalls, 1);
    assert.equal(first, "access-new");
    assert.equal(second, "access-new");
  });

  it("retries a 401 request once after refresh", async () => {
    let meCalls = 0;
    globalThis.fetch = (async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.endsWith("/auth/refresh")) {
        return jsonResponse(200, {
          success: true,
          data: { accessToken: "access-new", refreshToken: "refresh-new" },
        });
      }
      meCalls += 1;
      if (meCalls === 1) {
        return jsonResponse(401, {
          success: false,
          error: { code: "UNAUTHORIZED", message: "expired" },
        });
      }
      return jsonResponse(200, { success: true, data: { ok: true } });
    }) as typeof fetch;

    const { store } = createStore();
    const api = createApiRequester(store);
    const data = await api.requestData<{ ok: boolean }>("/auth/me");
    assert.equal(data.ok, true);
    assert.equal(meCalls, 2);
  });

  it("reuses tokens if another request already refreshed", async () => {
    const { store, state } = createStore();
    globalThis.fetch = (async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.endsWith("/auth/refresh")) {
        state.access = "access-other";
        state.refresh = "refresh-other";
        return jsonResponse(401, {
          success: false,
          error: { code: "UNAUTHORIZED", message: "revoked" },
        });
      }
      return jsonResponse(200, { success: true, data: { ok: true } });
    }) as typeof fetch;

    const api = createApiRequester(store);
    const token = await api.refreshAccessToken();
    assert.equal(token, "access-other");
    assert.equal(state.cleared, 0);
  });

  it("does not clear the session on network, timeout, 429, or 5xx refresh errors", async () => {
    for (const mode of ["network", "timeout", "429", "500"] as const) {
      const { store, state } = createStore();
      globalThis.fetch = (async (input: RequestInfo | URL) => {
        const url = String(input);
        if (url.endsWith("/auth/refresh")) {
          if (mode === "network") throw new TypeError("failed to fetch");
          if (mode === "timeout") {
            const error = new Error("aborted");
            error.name = "TimeoutError";
            throw error;
          }
          return jsonResponse(Number(mode), {
            success: false,
            error: { code: "ERR", message: "transient" },
          });
        }
        return jsonResponse(401, {
          success: false,
          error: { code: "UNAUTHORIZED", message: "expired" },
        });
      }) as typeof fetch;

      const api = createApiRequester(store);
      await assert.rejects(() => api.requestData("/auth/me"));
      assert.equal(state.access, "access-old");
      assert.equal(state.refresh, "refresh-old");
      assert.equal(state.cleared, 0);
    }
  });

  it("settles the request instead of hanging after session expiry", async () => {
    globalThis.fetch = (async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.endsWith("/auth/refresh")) {
        return jsonResponse(401, {
          success: false,
          error: { code: "UNAUTHORIZED", message: "revoked" },
        });
      }
      return jsonResponse(401, {
        success: false,
        error: { code: "UNAUTHORIZED", message: "expired" },
      });
    }) as typeof fetch;

    const { store, state } = createStore();
    const api = createApiRequester(store);
    await assert.rejects(() => api.requestData("/auth/me"));
    await new Promise((resolve) => setTimeout(resolve, 20));
    assert.equal(state.cleared, 1);
    assert.equal(state.unauthorized, 1);
  });

  it("ignores a refresh result from a previous session generation", async () => {
    const { store, state } = createStore();
    globalThis.fetch = (async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.endsWith("/auth/refresh")) {
        state.generation = 2;
        state.access = "access-login";
        state.refresh = "refresh-login";
        return jsonResponse(200, {
          success: true,
          data: { accessToken: "access-stale", refreshToken: "refresh-stale" },
        });
      }
      return jsonResponse(200, { success: true, data: { ok: true } });
    }) as typeof fetch;

    const api = createApiRequester(store);
    const token = await api.refreshAccessToken();
    assert.equal(token, "access-login");
    assert.equal(state.access, "access-login");
    assert.equal(state.refresh, "refresh-login");
  });

  it("keeps student and admin refresh locks independent", async () => {
    const order: string[] = [];
    await Promise.all([
      withSessionLock("etude-refresh-student", async () => {
        order.push("student-start");
        await new Promise((resolve) => setTimeout(resolve, 20));
        order.push("student-end");
      }),
      withSessionLock("etude-refresh-admin", async () => {
        order.push("admin-start");
        await new Promise((resolve) => setTimeout(resolve, 5));
        order.push("admin-end");
      }),
    ]);
    assert.equal(order.includes("student-start"), true);
    assert.equal(order.includes("admin-start"), true);
  });
});

describe("token memory", () => {
  it("does not restore a logged-out token from memory", async () => {
    const storage = new Map<string, string>();
    Object.defineProperty(globalThis, "window", {
      configurable: true,
      value: {
        localStorage: {
          getItem: (key: string) => storage.get(key) ?? null,
          setItem: (key: string, value: string) => {
            storage.set(key, value);
          },
          removeItem: (key: string) => {
            storage.delete(key);
          },
        },
        location: { pathname: "/dashboard", replace: () => undefined },
        addEventListener: () => undefined,
      },
    });

    const tokens = await import("./student-tokens");
    tokens.setTokens("access-1", "refresh-1");
    assert.equal(tokens.getStoredAccessToken(), "access-1");
    tokens.clearTokens();
    storage.set("etude-access-token", "access-1");
    tokens.clearTokens();
    assert.equal(tokens.getStoredAccessToken(), null);
    assert.equal(tokens.getStoredRefreshToken(), null);
  });

  it("keeps tokens in localStorage so a closed browser or PWA can restore the session", async () => {
    const storage = new Map<string, string>();
    Object.defineProperty(globalThis, "window", {
      configurable: true,
      value: {
        localStorage: {
          getItem: (key: string) => storage.get(key) ?? null,
          setItem: (key: string, value: string) => {
            storage.set(key, value);
          },
          removeItem: (key: string) => {
            storage.delete(key);
          },
        },
        location: { pathname: "/dashboard", replace: () => undefined },
        addEventListener: () => undefined,
      },
    });
    const tokens = await import("./student-tokens");
    tokens.setTokens("access-keep", "refresh-keep");
    assert.equal(storage.get("etude-access-token"), "access-keep");
    assert.equal(storage.get("etude-refresh-token"), "refresh-keep");
    stopSessionSyncBus();
  });
});
