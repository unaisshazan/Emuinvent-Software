"use client";

import Image from "next/image";
import Link from "next/link";

const LOGO_SRC = "/EMUINVENTHeader-800x600.jpg";

type Props = {
  variant?: "hero" | "inline";
  /** When set, wraps logo in a link (e.g. home). */
  href?: string;
};

export default function EmuBrandLogo({ variant = "hero", href }: Props) {
  const img = (
    <Image
      src={LOGO_SRC}
      alt="EMUINVENT"
      width={800}
      height={600}
      priority
      className={
        variant === "hero"
          ? "mx-auto h-auto max-h-32 w-full max-w-xl object-contain drop-shadow-sm sm:max-h-40"
          : "h-10 w-auto max-w-[min(100%,220px)] object-contain object-left sm:h-12"
      }
    />
  );

  if (href) {
    return (
      <Link
        href={href}
        className={
          variant === "hero"
            ? "mb-4 block rounded-lg outline-none ring-emu-forest/0 transition hover:opacity-95 focus-visible:ring-2 focus-visible:ring-emu-forest/35"
            : "block shrink-0 rounded-md outline-none ring-emu-forest/0 transition hover:opacity-95 focus-visible:ring-2 focus-visible:ring-emu-forest/35"
        }
      >
        {img}
      </Link>
    );
  }

  return variant === "hero" ? (
    <div className="mb-4 flex justify-center px-1">{img}</div>
  ) : (
    <div className="shrink-0">{img}</div>
  );
}
