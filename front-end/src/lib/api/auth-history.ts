export type AuthEventType = "LOGIN" | "LOGOUT" | "LOGIN_FAILED";
export type AuthHistoryRole = "STUDENT" | "TEACHER" | "ADMIN";

export type AuthHistoryEvent = {
  id: string;
  type: AuthEventType;
  role: AuthHistoryRole | null;
  identifier: string | null;
  ipAddress: string | null;
  userAgent: string | null;
  createdAt: string;
  user: {
    id: string;
    displayName: string;
    role: AuthHistoryRole;
  } | null;
};

export type AuthHistoryResponse = {
  events: AuthHistoryEvent[];
};

export type AuthHistoryParams = {
  page?: number;
  limit?: number;
  type?: AuthEventType;
  role?: AuthHistoryRole;
  userId?: string;
  search?: string;
};

export function describeUserAgent(userAgent: string | null | undefined) {
  if (!userAgent) return "دستگاه نامشخص";
  const ua = userAgent.toLowerCase();
  const device = /mobile|android|iphone|ipad/.test(ua) ? "موبایل" : "رایانه";
  const browser = ua.includes("edg/")
    ? "Edge"
    : ua.includes("chrome/")
      ? "Chrome"
      : ua.includes("safari/")
        ? "Safari"
        : ua.includes("firefox/")
          ? "Firefox"
          : "مرورگر";
  return `${device} · ${browser}`;
}
