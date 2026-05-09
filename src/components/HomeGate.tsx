"use client";

import dynamic from "next/dynamic";
import { Suspense } from "react";
import { EMU_PAGE_ACCENT } from "@/lib/emu-theme";

const HomeWizard = dynamic(() => import("@/components/HomeWizard"), {
  ssr: false,
  loading: () => (
    <div className="relative min-h-full overflow-hidden bg-slate-50">
      <div
        className="pointer-events-none absolute inset-0"
        style={{ background: EMU_PAGE_ACCENT }}
      />
      <div className="relative z-10 flex min-h-[60vh] items-center justify-center px-4">
        <div className="h-10 w-10 animate-spin rounded-full border-2 border-emu-forest border-t-transparent" />
      </div>
    </div>
  ),
});

function HomeLoading() {
  return (
    <div className="relative min-h-full overflow-hidden bg-slate-50">
      <div
        className="pointer-events-none absolute inset-0"
        style={{ background: EMU_PAGE_ACCENT }}
      />
      <div className="relative z-10 flex min-h-[40vh] items-center justify-center px-4">
        <div className="h-10 w-10 animate-spin rounded-full border-2 border-emu-forest border-t-transparent" />
      </div>
    </div>
  );
}

export default function HomeGate() {
  return (
    <Suspense fallback={<HomeLoading />}>
      <HomeWizard />
    </Suspense>
  );
}
