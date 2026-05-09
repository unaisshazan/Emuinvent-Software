"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import ClassifierRunner from "@/components/ClassifierRunner";
import { EMU_PAGE_ACCENT } from "@/lib/emu-theme";
import { getProject } from "@/lib/project-storage";
import type { ProjectPayload } from "@/lib/project-storage";

export default function ClassifierPage({ slug }: { slug: string }) {
  const [project, setProject] = useState<ProjectPayload | null | undefined>(
    undefined,
  );

  useEffect(() => {
    getProject(slug).then(setProject);
  }, [slug]);

  if (project === undefined) {
    return (
      <div className="flex min-h-full items-center justify-center bg-slate-50 p-8">
        <div className="h-10 w-10 animate-spin rounded-full border-2 border-emu-forest border-t-transparent" />
      </div>
    );
  }

  if (project === null) {
    return (
      <div className="relative flex min-h-full flex-col items-center justify-center overflow-hidden bg-slate-50 px-4 py-16 text-center text-slate-900">
        <div
          className="pointer-events-none absolute inset-0"
          style={{ background: EMU_PAGE_ACCENT }}
        />
        <div className="relative z-10 max-w-md rounded-xl border border-slate-200 bg-white p-8 shadow-sm">
          <h1 className="text-xl font-semibold text-slate-900">Project not found</h1>
          <p className="mt-2 text-sm text-slate-600">
            Nothing is saved for{" "}
            <span className="font-mono font-medium text-emu-forest">/{slug}</span>{" "}
            locally or in Firebase. Create the project from the home page first, or check
            Firestore/Storage rules if cloud sync is enabled.
          </p>
          <p className="mt-4 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-left text-xs text-amber-900">
            <strong className="font-medium text-amber-950">Same URL host:</strong> opening{" "}
            <span className="font-mono">http://127.0.0.1:3000</span> and{" "}
            <span className="font-mono">http://localhost:3000</span> uses two separate
            storages. Always use the same host you used when you created the project.
          </p>
          <Link
            href="/"
            className="mt-6 inline-flex rounded-lg bg-emu-forest px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-emu-forest-mid"
          >
            Go to setup
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="relative min-h-full overflow-hidden bg-slate-50 text-slate-900">
      <div
        className="pointer-events-none absolute inset-0"
        style={{ background: EMU_PAGE_ACCENT }}
      />
      <div className="relative z-10 mx-auto max-w-5xl px-4 py-10 sm:px-6 sm:py-14">
        <ClassifierRunner slug={slug} project={project} />
      </div>
    </div>
  );
}
