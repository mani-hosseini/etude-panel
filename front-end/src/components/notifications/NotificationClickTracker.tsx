"use client";

import { useEffect } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";

import { markNotificationClicked } from "@/lib/pwa/push";

export function NotificationClickTracker() {
  const params = useSearchParams();
  const pathname = usePathname();
  const router = useRouter();

  useEffect(() => {
    const id = params.get("n");
    if (!id) return;
    void markNotificationClicked(id).catch(() => undefined);
    const next = new URLSearchParams(params.toString());
    next.delete("n");
    const query = next.toString();
    router.replace(query ? `${pathname}?${query}` : pathname);
  }, [params, pathname, router]);

  return null;
}
