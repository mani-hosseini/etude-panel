import { adminHttp } from "@/lib/api/admin-tokens";
import { studentHttp } from "@/lib/api/student-tokens";

export type NotificationKind =
  | "ASSIGNMENT"
  | "FEEDBACK"
  | "CLASS_REMINDER"
  | "PRACTICE"
  | "ANNOUNCEMENT"
  | "SUPPORT"
  | "TEST"
  | "OTHER";

export type AppNotification = {
  id: string;
  kind?: NotificationKind;
  title: string;
  body: string;
  url: string | null;
  readAt: string | null;
  clickedAt?: string | null;
  createdAt: string;
};

export type NotificationPreferences = {
  assignments: boolean;
  teacherFeedback: boolean;
  classReminders: boolean;
  dailyPractice: boolean;
  academyAnnouncements: boolean;
  practiceHour: number;
};

export type NotificationListPage = {
  notifications: AppNotification[];
  page: number;
  limit: number;
  total: number;
  totalPages: number;
};

export type NotificationDeviceStatus = {
  deviceCount: number;
  inboxCount: number;
  unreadCount: number;
  currentDeviceSubscribed: boolean;
};

export const PUSH_CHANGED_EVENT = "etude-push-changed";

export type AdminNotificationOverview = {
  activeDevices: number;
  activeUsers?: number;
  totalNotifications: number;
  readRate: number;
  clickRate: number;
  campaigns: AdminNotificationCampaign[];
  errors: {
    id: string;
    title: string;
    userName: string;
    error: string | null;
    createdAt: string;
  }[];
};

export type AdminNotificationCampaign = {
  id: string;
  title: string;
  body: string;
  audience: string;
  status: string;
  scheduledAt: string | null;
  sentAt: string | null;
  recipientCount: number;
  pushedCount: number;
  failedCount: number;
  error: string | null;
  createdAt: string;
  senderName: string;
};

function isAdminPanel() {
  return (
    typeof window !== "undefined" &&
    window.location.pathname.startsWith("/admin")
  );
}

function http() {
  return isAdminPanel() ? adminHttp : studentHttp;
}

function emitPushChanged() {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new Event(PUSH_CHANGED_EVENT));
}

function urlBase64ToUint8Array(base64String: string) {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const raw = window.atob(base64);
  const output = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i += 1) output[i] = raw.charCodeAt(i);
  return output;
}

export function pushSupported() {
  return (
    typeof window !== "undefined" &&
    "serviceWorker" in navigator &&
    "PushManager" in window &&
    "Notification" in window
  );
}

function withTimeout<T>(promise: Promise<T>, ms: number, message: string) {
  return new Promise<T>((resolve, reject) => {
    const timer = window.setTimeout(() => reject(new Error(message)), ms);
    promise.then(
      (value) => {
        window.clearTimeout(timer);
        resolve(value);
      },
      (error) => {
        window.clearTimeout(timer);
        reject(error);
      },
    );
  });
}

export async function ensureServiceWorker() {
  if (!("serviceWorker" in navigator)) {
    throw new Error("این مرورگر سرویس‌ورکر را پشتیبانی نمی‌کند.");
  }
  let registration = await navigator.serviceWorker.getRegistration("/");
  if (!registration) {
    registration = await navigator.serviceWorker.register("/sw.js", {
      scope: "/",
      updateViaCache: "none",
    });
  }
  if (registration.active) return registration;
  return withTimeout(
    navigator.serviceWorker.ready,
    8000,
    "سرویس‌ورکر آماده نشد.",
  );
}

export async function listNotifications() {
  const payload = await listNotificationsPage(1, 20);
  if (!Array.isArray(payload.notifications)) {
    throw new Error("فهرست اعلان‌ها نامعتبر است.");
  }
  return payload.notifications;
}

export async function listNotificationsPage(page = 1, limit = 20) {
  return http().requestData<NotificationListPage>(
    `/notifications?page=${page}&limit=${limit}`,
  );
}

export async function getNotificationStatus(endpoint?: string | null) {
  const query = endpoint
    ? `?endpoint=${encodeURIComponent(endpoint)}`
    : "";
  return http().requestData<NotificationDeviceStatus>(
    `/notifications/status${query}`,
  );
}

export async function unreadNotificationCount() {
  return http().requestData<{ count: number }>("/notifications/unread-count");
}

export async function markNotificationRead(id: string) {
  return http().requestData<AppNotification>(`/notifications/${id}/read`, {
    method: "PATCH",
  });
}

export async function markNotificationClicked(id: string) {
  return http().requestData<AppNotification>(`/notifications/${id}/click`, {
    method: "PATCH",
  });
}

export async function getNotificationPreferences() {
  return http().requestData<NotificationPreferences>(
    "/notifications/preferences",
  );
}

export async function updateNotificationPreferences(
  body: Partial<NotificationPreferences>,
) {
  return http().requestData<NotificationPreferences>(
    "/notifications/preferences",
    { method: "PATCH", body },
  );
}

export async function getAdminNotificationOverview() {
  return adminHttp.requestData<AdminNotificationOverview>(
    "/admin/notifications/overview",
  );
}

export async function getAdminNotificationHistory() {
  return adminHttp.requestData<{ campaigns: AdminNotificationCampaign[] }>(
    "/admin/notifications/history?limit=20",
  );
}

export async function markAllNotificationsRead() {
  return http().requestData<{ updated: number }>("/notifications/read-all", {
    method: "POST",
  });
}

export async function sendTestNotification() {
  return http().requestData<{ recipients: number; pushed: number }>(
    "/notifications/test",
    { method: "POST" },
  );
}

export async function sendAdminNotification(body: {
  title: string;
  body: string;
  url?: string;
  audience:
    | "ALL"
    | "STUDENTS"
    | "TEACHERS"
    | "ADMINS"
    | "USER"
    | "TEACHER_STUDENTS"
    | "COURSE";
  userId?: string;
  teacherId?: string;
  courseId?: string;
  scheduledAt?: string;
  confirmPublic?: boolean;
}) {
  return adminHttp.requestData<{
    recipients: number;
    pushed: number;
    scheduled?: boolean;
    campaignId?: string;
  }>("/admin/notifications/send", { method: "POST", body });
}

export async function showLocalNotification(title: string, body: string) {
  const registration = await ensureServiceWorker();
  const permission =
    Notification.permission === "granted"
      ? "granted"
      : await Notification.requestPermission();
  if (permission !== "granted") {
    throw new Error("اجازهٔ نمایش اعلان داده نشد.");
  }
  const options: NotificationOptions = {
    body,
    icon: "/icons/icon-192.png",
    badge: "/icons/icon-192.png",
    data: { url: "/" },
  };
  try {
    await withTimeout(
      registration.showNotification(title, options),
      2500,
      "نمایش اعلان از سرویس‌ورکر طول کشید.",
    );
  } catch {
    new Notification(title, options);
  }
}

export async function subscribeCurrentDevice() {
  if (!pushSupported()) {
    throw new Error("این مرورگر اعلان‌های گوشی را پشتیبانی نمی‌کند.");
  }
  const permission = await Notification.requestPermission();
  if (permission !== "granted") {
    throw new Error("اجازهٔ نمایش اعلان داده نشد.");
  }

  const registration = await ensureServiceWorker();
  const { publicKey } = await http().requestData<{ publicKey: string }>(
    "/notifications/vapid-public-key",
  );
  let subscription: PushSubscription;
  try {
    subscription = await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(publicKey),
    });
  } catch {
    throw new Error("فعال‌سازی اعلان‌های گوشی روی این مرورگر انجام نشد.");
  }
  const json = subscription.toJSON();
  if (!json.endpoint || !json.keys?.p256dh || !json.keys.auth) {
    throw new Error("اشتراک اعلان ساخته نشد.");
  }
  await http().requestData("/notifications/subscribe", {
    method: "POST",
    body: {
      endpoint: json.endpoint,
      keys: { p256dh: json.keys.p256dh, auth: json.keys.auth },
    },
  });
  emitPushChanged();
  return subscription;
}

export async function syncCurrentDeviceSubscription() {
  const subscription = await currentPushSubscription();
  if (!subscription) return null;
  const json = subscription.toJSON();
  if (!json.endpoint || !json.keys?.p256dh || !json.keys.auth) return null;
  await http().requestData("/notifications/subscribe", {
    method: "POST",
    body: {
      endpoint: json.endpoint,
      keys: { p256dh: json.keys.p256dh, auth: json.keys.auth },
    },
  });
  emitPushChanged();
  return subscription;
}

export type AdminNotificationFlags = {
  pushEnabled: boolean;
  schedulerEnabled: boolean;
  publicSendEnabled: boolean;
  testMode: boolean;
  locks: {
    pushEnabled: boolean;
    schedulerEnabled: boolean;
    publicSendEnabled: boolean;
    testMode: boolean;
  };
};

export type AdminPushDevice = {
  id: string;
  userId: string;
  userName: string;
  role: string;
  userActive: boolean;
  userAgent: string | null;
  endpointHost: string;
  createdAt: string;
  updatedAt: string;
};

export type AdminNotificationTester = {
  id: string;
  displayName: string;
  role: string;
  isActive: boolean;
};

export async function getAdminNotificationFlags() {
  return adminHttp.requestData<AdminNotificationFlags>(
    "/admin/notifications/flags",
  );
}

export async function updateAdminNotificationFlags(
  body: Partial<
    Pick<
      AdminNotificationFlags,
      "pushEnabled" | "schedulerEnabled" | "publicSendEnabled" | "testMode"
    >
  >,
) {
  return adminHttp.requestData<AdminNotificationFlags>(
    "/admin/notifications/flags",
    { method: "PATCH", body },
  );
}

export async function getAdminNotificationDevices(page = 1, search?: string) {
  const params = new URLSearchParams({
    page: String(page),
    limit: "20",
  });
  if (search?.trim()) params.set("search", search.trim());
  return adminHttp.requestData<{ devices: AdminPushDevice[] }>(
    `/admin/notifications/devices?${params.toString()}`,
  );
}

export async function deleteAdminNotificationDevice(id: string) {
  return adminHttp.requestData<{ deleted: boolean }>(
    `/admin/notifications/devices/${id}`,
    { method: "DELETE" },
  );
}

export async function cleanupAdminNotificationDevices() {
  return adminHttp.requestData<{ removed: number }>(
    "/admin/notifications/devices/cleanup",
    { method: "POST" },
  );
}

export async function getAdminNotificationTesters() {
  return adminHttp.requestData<{ users: AdminNotificationTester[] }>(
    "/admin/notifications/testers",
  );
}

export async function setAdminNotificationTester(
  userId: string,
  enabled: boolean,
) {
  return adminHttp.requestData<AdminNotificationTester & { isNotificationTester: boolean }>(
    "/admin/notifications/testers",
    { method: "POST", body: { userId, enabled } },
  );
}

export async function currentPushSubscription() {
  if (!("serviceWorker" in navigator)) return null;
  const registration = await navigator.serviceWorker.getRegistration("/");
  return (await registration?.pushManager.getSubscription()) ?? null;
}

export async function unsubscribeCurrentDevice() {
  if (!("serviceWorker" in navigator)) return;
  const registration = await navigator.serviceWorker.getRegistration("/");
  const subscription = await registration?.pushManager.getSubscription();
  if (!subscription) return;
  try {
    await http().requestData("/notifications/unsubscribe", {
      method: "POST",
      body: { endpoint: subscription.endpoint },
    });
  } finally {
    await subscription.unsubscribe();
    emitPushChanged();
  }
}
