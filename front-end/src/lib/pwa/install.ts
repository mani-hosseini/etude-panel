export type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

export function isStandaloneApp() {
  if (typeof window === "undefined") return false;
  const iosStandalone =
    "standalone" in navigator &&
    Boolean((navigator as Navigator & { standalone?: boolean }).standalone);
  return window.matchMedia("(display-mode: standalone)").matches || iosStandalone;
}

export function isIosBrowser() {
  if (typeof window === "undefined") return false;
  return /iphone|ipad|ipod/i.test(window.navigator.userAgent);
}

export function isLoginPath(pathname: string) {
  return pathname === "/login" || pathname === "/admin/login";
}

export const OPEN_INSTALL_EVENT = "etude-open-install";

export function openInstallPrompt() {
  window.dispatchEvent(new Event(OPEN_INSTALL_EVENT));
}
