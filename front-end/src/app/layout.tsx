import type { Metadata } from "next";
import { Outfit, Vazirmatn } from "next/font/google";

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
    { url: "/etude-logo.png", type: "image/png", sizes: "512x512" },
  ],
  apple: [{ url: "/apple-icon.png", type: "image/png" }],
  shortcut: ["/favicon.png"],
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
          <QueryProvider>{children}</QueryProvider>
        </I18nProvider>
      </body>
    </html>
  );
}
