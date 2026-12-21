export type SessionAudience = "student" | "admin";

export type SessionEndReason =
  | "user_logout"
  | "refresh_rejected"
  | "refresh_missing"
  | "cross_tab_logout"
  | "retry_unauthorized";

export function logSessionEnd(
  audience: SessionAudience,
  reason: SessionEndReason,
) {
  if (typeof console === "undefined") return;
  console.info("[etude-auth] session ended", { audience, reason });
}
