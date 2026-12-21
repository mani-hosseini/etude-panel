const FALLBACK_PREFIX = "etude-lock:";
const FALLBACK_TTL_MS = 12_000;

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function withStorageLock<T>(name: string, task: () => Promise<T>) {
  if (typeof window === "undefined") return task();
  const key = `${FALLBACK_PREFIX}${name}`;
  const owner = `${Date.now()}-${Math.random().toString(16).slice(2)}`;
  const started = Date.now();

  while (Date.now() - started < FALLBACK_TTL_MS) {
    const raw = window.localStorage.getItem(key);
    let current: { owner: string; until: number } | null = null;
    if (raw) {
      try {
        current = JSON.parse(raw) as { owner: string; until: number };
      } catch {
        current = null;
      }
    }
    if (!current || current.until < Date.now()) {
      window.localStorage.setItem(
        key,
        JSON.stringify({ owner, until: Date.now() + FALLBACK_TTL_MS }),
      );
      const confirmed = window.localStorage.getItem(key);
      if (confirmed?.includes(owner)) {
        try {
          return await task();
        } finally {
          const latest = window.localStorage.getItem(key);
          if (latest?.includes(owner)) window.localStorage.removeItem(key);
        }
      }
    }
    await sleep(40);
  }

  return task();
}

export async function withSessionLock<T>(
  name: string,
  task: () => Promise<T>,
): Promise<T> {
  const locks =
    typeof navigator !== "undefined"
      ? (navigator as Navigator & { locks?: LockManager }).locks
      : undefined;
  if (locks?.request) {
    return locks.request(name, task);
  }
  return withStorageLock(name, task);
}
