import type { Metadata, Viewport } from "next";
import { Outfit, Vazirmatn } from "next/font/google";

import { PWAProvider } from "@/components/pwa/PWAProvider";
import { QueryProvider } from "@/components/providers/QueryProvider";
import { I18nProvider } from "@/i18n/I18nProvider";
import { readRequestLocale } from "@/i18n/request";
import { localeDir, localeLang } from "@/i18n/types";

import "./globals.css";

const vazirmatn = Vazirmatn({
  subsets: ["arabic", "latin"],
  variable: "--font-vazirmatn",
  display: "swap",
});

const outfit = Outfit({
  subsets: ["latin"],
  variable: "--font-outfit",
  display: "swap",
});

const icons: Metadata["icons"] = {
  icon: [
    { url: "/favicon.png", type: "image/png", sizes: "any" },
    { url: "/icons/icon-192.png", type: "image/png", sizes: "192x192" },
    { url: "/icons/icon-512.png", type: "image/png", sizes: "512x512" },
  ],
  apple: [{ url: "/icons/apple-touch-icon.png", sizes: "180x180" }],
  shortcut: ["/favicon.png"],
};

export const viewport: Viewport = {
  themeColor: "#0047ff",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

const appleWebApp: Metadata["appleWebApp"] = {
  capable: true,
  title: "ETUDE",
  statusBarStyle: "default",
};

const appleCapable: Metadata["other"] = {
  "apple-mobile-web-app-capable": "yes",
};

export async function generateMetadata(): Promise<Metadata> {
  const locale = await readRequestLocale();
  if (locale === "en") {
    return {
      title: {
        default: "ETUDE | Student panel",
        template: "%s | ETUDE",
      },
      description:
        "Etude Academy student panel — courses, sessions, and profile",
      applicationName: "ETUDE Panel",
      appleWebApp,
      other: appleCapable,
      icons,
    };
  }
  return {
    title: {
      default: "ETUDE | پنل هنرجویی",
      template: "%s | ETUDE",
    },
    description:
      "پنل هنرجویی آکادمی تخصصی پیانو اتود — دوره‌ها، جلسات و پروفایل",
    applicationName: "ETUDE Panel",
    appleWebApp,
    other: appleCapable,
    icons,
  };
}

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const locale = await readRequestLocale();

  return (
    <html
      lang={localeLang(locale)}
      dir={localeDir(locale)}
      className={`${vazirmatn.variable} ${outfit.variable} h-full`}
    >
      <body className="min-h-full font-sans text-foreground antialiased">
        <I18nProvider initialLocale={locale}>
          <QueryProvider>
            <PWAProvider>{children}</PWAProvider>
          </QueryProvider>
        </I18nProvider>
      </body>
    </html>
  );
}
