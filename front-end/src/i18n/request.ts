import { cookies } from "next/headers";

import { LOCALE_COOKIE, resolveLocale, type Locale } from "@/i18n/types";

export async function readRequestLocale(): Promise<Locale> {
  const jar = await cookies();
  return resolveLocale(jar.get(LOCALE_COOKIE)?.value);
}
