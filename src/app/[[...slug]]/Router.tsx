"use client";

import dynamic from "next/dynamic";
import { usePathname } from "next/navigation";
import { useSyncExternalStore } from "react";
import HomeGate from "@/components/HomeGate";
import { EMU_PAGE_ACCENT } from "@/lib/emu-theme";
import { normalizeRouteSlug } from "@/lib/slugify";

const ClassifierPage = dynamic(() => import("@/components/ClassifierPage"), {
  ssr: false,
  loading: () => (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-slate-50">
      <div
        className="pointer-events-none absolute inset-0"
        style={{ background: EMU_PAGE_ACCENT }}
      />
      <div className="relative z-10 h-10 w-10 animate-spin rounded-full border-2 border-emu-forest border-t-transparent" />
    </div>
  ),
});

const noopSubscribe = () => () => {};

function useIsClient(): boolean {
  return useSyncExternalStore(noopSubscribe, () => true, () => false);
}

function firstPathSegment(pathname: string | null): string | null {
  const first = pathname?.split("/").filter(Boolean)[0];
  if (!first) return null;
  return normalizeRouteSlug(first);
}

/**
 * Single client entry for `/` and `/{slug}` so static export + Firebase Hosting
 * SPA rewrites share one HTML shell (no hydration mismatch on deep links).
 */
export default function Router() {
  const pathname = usePathname();
  const isClient = useIsClient();

  if (!isClient) {
    return (
      <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-slate-50">
        <div
          className="pointer-events-none absolute inset-0"
          style={{ background: EMU_PAGE_ACCENT }}
        />
        <div className="relative z-10 h-10 w-10 animate-spin rounded-full border-2 border-emu-forest border-t-transparent" />
      </div>
    );
  }

  const slug = firstPathSegment(pathname);
  if (!slug) {
    return <HomeGate />;
  }
  return <ClassifierPage slug={slug} />;
}
