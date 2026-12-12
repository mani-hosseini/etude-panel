"use client";

import Image from "next/image";

import { cn } from "@/lib/utils";

type EtudeLogoProps = {
  size?: number;
  className?: string;
  priority?: boolean;
  /** Soft brand-colored edge glow around the logo silhouette */
  glow?: boolean;
};

export function EtudeLogo({
  size = 96,
  className,
  priority = false,
  glow = false,
}: EtudeLogoProps) {
  return (
    <Image
      src="/etude-logo.png"
      alt="ETUDE"
      width={512}
      height={512}
      quality={100}
      unoptimized
      priority={priority}
      loading={priority ? "eager" : "lazy"}
      style={{ width: size, height: size }}
      className={cn(
        "select-none object-contain bg-transparent",
        glow && "logo-edge-glow",
        className,
      )}
    />
  );
}
