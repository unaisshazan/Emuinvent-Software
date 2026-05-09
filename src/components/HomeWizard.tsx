"use client";

import {
  startTransition,
  useCallback,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
} from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  deleteProject,
  getProject,
  listProjects,
  ProjectSlugTakenError,
  saveProject,
  type ProjectManifestEntry,
} from "@/lib/project-storage";
import type { ProjectPayload } from "@/lib/project-types";
import { normalizeRouteSlug, slugifyProjectName } from "@/lib/slugify";
import EmuBrandLogo from "@/components/EmuBrandLogo";
import { EMU_PAGE_ACCENT } from "@/lib/emu-theme";
import {
  filesFromTeachableMachineZip,
  TeachableMachineZipError,
  zipFileToArrayBuffer,
} from "@/lib/tm-zip";

const noopSubscribe = () => () => {};

function useClientOrigin(): string {
  return useSyncExternalStore(
    noopSubscribe,
    () => window.location.origin,
    () => "",
  );
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(r.result as string);
    r.onerror = () => reject(r.error);
    r.readAsDataURL(file);
  });
}

export default function HomeWizard() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const editParam = searchParams.get("edit");
  const editSlug = editParam ? normalizeRouteSlug(editParam) : null;

  const [projectName, setProjectName] = useState("");
  const [logoFile, setLogoFile] = useState<File | null>(null);
  const [zipFile, setZipFile] = useState<File | null>(null);
  const [baseline, setBaseline] = useState<ProjectPayload | null>(null);
  const [baselineLoadFailed, setBaselineLoadFailed] = useState(false);
  const [projects, setProjects] = useState<ProjectManifestEntry[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const slug = useMemo(
    () => slugifyProjectName(projectName),
    [projectName],
  );

  const origin = useClientOrigin();

  useEffect(() => {
    listProjects().then(setProjects);
  }, []);

  useEffect(() => {
    if (!editSlug) {
      startTransition(() => {
        setBaseline(null);
        setBaselineLoadFailed(false);
        setProjectName("");
        setLogoFile(null);
        setZipFile(null);
      });
      return;
    }
    let cancelled = false;
    startTransition(() => {
      setBaseline(null);
      setBaselineLoadFailed(false);
    });
    getProject(editSlug).then((p) => {
      if (cancelled) return;
      if (p) {
        startTransition(() => {
          setBaseline(p);
          setProjectName(p.name);
          setLogoFile(null);
          setZipFile(null);
        });
      } else {
        startTransition(() => {
          setBaselineLoadFailed(true);
        });
      }
    });
    return () => {
      cancelled = true;
    };
  }, [editSlug]);

  const logoObjectUrl = useMemo(() => {
    if (!logoFile) return null;
    return URL.createObjectURL(logoFile);
  }, [logoFile]);

  useEffect(() => {
    return () => {
      if (logoObjectUrl) URL.revokeObjectURL(logoObjectUrl);
    };
  }, [logoObjectUrl]);

  const logoPreviewSrc = logoObjectUrl ?? baseline?.logoDataUrl ?? null;

  const refreshProjects = useCallback(async () => {
    setProjects(await listProjects());
  }, []);

  const handleDelete = useCallback(
    async (slugToDelete: string, e: React.MouseEvent) => {
      e.preventDefault();
      e.stopPropagation();
      const key = normalizeRouteSlug(slugToDelete);
      if (
        !confirm(
          `Delete project /${key}? It will be removed on this device and from Firebase if you own it.`,
        )
      ) {
        return;
      }
      await deleteProject(key);
      await refreshProjects();
      if (editSlug === key) {
        router.push("/");
      }
    },
    [editSlug, refreshProjects, router],
  );

  const onSubmit = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault();
      setError(null);

      if (!projectName.trim()) {
        setError("Enter a project name.");
        return;
      }

      if (editSlug) {
        if (!baseline && !baselineLoadFailed) {
          setError("Still loading project…");
          return;
        }
        if (baselineLoadFailed || !baseline) {
          setError("Could not load this project to edit.");
          return;
        }
      } else {
        if (!slug) {
          setError("Project name must include at least one letter or number.");
          return;
        }
        if (!zipFile) {
          setError("Upload your emuinvent model ZIP.");
          return;
        }
      }

      setLoading(true);
      try {
        let modelZip: ArrayBuffer;
        if (zipFile) {
          modelZip = await zipFileToArrayBuffer(zipFile);
          try {
            await filesFromTeachableMachineZip(modelZip);
          } catch (err) {
            if (err instanceof TeachableMachineZipError) {
              setError(err.message);
              setLoading(false);
              return;
            }
            throw err;
          }
        } else if (editSlug && baseline) {
          modelZip = baseline.modelZip;
        } else {
          setError("Upload your emuinvent model ZIP.");
          setLoading(false);
          return;
        }

        let logoDataUrl: string | null;
        if (logoFile) {
          logoDataUrl = await readFileAsDataUrl(logoFile);
        } else if (editSlug && baseline) {
          logoDataUrl = baseline.logoDataUrl;
        } else {
          logoDataUrl = null;
        }

        const targetSlug = editSlug ?? slug;
        await saveProject(
          targetSlug,
          {
            name: projectName.trim(),
            logoDataUrl,
            modelZip,
          },
          { preserveCreatedAt: Boolean(editSlug) },
        );
        await refreshProjects();
        router.push(`/${targetSlug}`);
      } catch (err) {
        if (err instanceof ProjectSlugTakenError) {
          setError(err.message);
        } else {
          setError(
            "Could not save the project. Check the ZIP file, Firebase rules, and try again.",
          );
        }
      } finally {
        setLoading(false);
      }
    },
    [
      projectName,
      slug,
      zipFile,
      logoFile,
      router,
      editSlug,
      baseline,
      baselineLoadFailed,
      refreshProjects,
    ],
  );

  return (
    <div className="relative min-h-full overflow-hidden bg-slate-50 text-slate-900">
      <div
        className="pointer-events-none absolute inset-0"
        style={{ background: EMU_PAGE_ACCENT }}
      />
      <div className="relative z-10 mx-auto flex min-h-full max-w-lg flex-col px-4 py-12 sm:max-w-xl sm:px-6 sm:py-16">
        <header className="mb-10 text-center">
          <EmuBrandLogo variant="hero" href="/" />
          <h1 className="text-3xl font-semibold tracking-tight text-slate-900 sm:text-4xl">
            {editSlug ? "Edit project" : "Image classifier studio"}
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-slate-600">
            {editSlug ? (
              <>
                Update the display name, logo, or model ZIP. The URL stays{" "}
                <span className="font-mono font-medium text-emu-forest">
                  /{editSlug}
                </span>
                .
              </>
            ) : (
              <>
                Name your project, add a logo, and upload the ZIP from the emuinvent
                export panel.
              </>
            )}
          </p>
        </header>

        {baselineLoadFailed ? (
          <p
            className="mb-6 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-center text-sm text-red-800"
            role="alert"
          >
            Project not found.{" "}
            <Link
              href="/"
              className="font-medium text-emu-forest underline decoration-emu-forest/40 underline-offset-2 hover:text-emu-forest-mid"
            >
              Back to home
            </Link>
          </p>
        ) : null}

        <form
          onSubmit={onSubmit}
          className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8"
        >
          <div className="space-y-6">
            <div>
              <label
                htmlFor="project-name"
                className="mb-2 block text-sm font-medium text-slate-800"
              >
                Project name
              </label>
              <input
                id="project-name"
                type="text"
                autoComplete="off"
                placeholder="e.g. AI detector"
                value={projectName}
                onChange={(e) => setProjectName(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-4 py-3 text-slate-900 shadow-sm outline-none transition placeholder:text-slate-400 focus:border-emu-forest focus:ring-2 focus:ring-emu-forest/20"
              />
              {editSlug ? (
                <p className="mt-2 font-mono text-xs text-emu-forest">
                  URL: {origin}/{editSlug}
                </p>
              ) : slug ? (
                <p className="mt-2 font-mono text-xs text-emu-forest">
                  Live URL: {origin}/{slug}
                </p>
              ) : (
                <p className="mt-2 text-xs text-slate-500">
                  Letters and numbers become your path (spaces removed,
                  lowercased).
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="logo"
                className="mb-2 block text-sm font-medium text-slate-800"
              >
                Project logo
              </label>
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
                <input
                  id="logo"
                  type="file"
                  accept="image/*"
                  onChange={(e) =>
                    setLogoFile(e.target.files?.[0] ?? null)
                  }
                  className="block w-full text-sm text-slate-600 file:mr-4 file:rounded-lg file:border-0 file:bg-emu-forest file:px-4 file:py-2 file:text-sm file:font-medium file:text-white hover:file:bg-emu-forest-mid"
                />
                {logoPreviewSrc ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={logoPreviewSrc}
                    alt="Logo preview"
                    className="h-16 w-16 rounded-lg border border-slate-200 object-cover shadow-sm"
                  />
                ) : (
                  <div className="flex h-16 w-16 items-center justify-center rounded-lg border border-dashed border-slate-300 bg-slate-50 text-xs text-slate-500">
                    No logo
                  </div>
                )}
              </div>
            </div>

            {editSlug ? (
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 sm:p-5">
                <h3 className="text-sm font-semibold text-slate-900">
                  Update model
                </h3>
                <p className="mt-2 text-xs leading-relaxed text-slate-600">
                  If you changed or retrained your model in Teachable Machine or
                  emuinvent, export a new TensorFlow.js ZIP and upload it below. This
                  project keeps the same URL — you can refresh the classifier here
                  without creating a new project.
                </p>
                <div className="mt-4">
                  <label
                    htmlFor="model-zip"
                    className="mb-2 block text-sm font-medium text-slate-800"
                  >
                    New model ZIP{" "}
                    <span className="font-normal text-slate-500">
                      (optional — leave empty to keep the current model)
                    </span>
                  </label>
                  <input
                    id="model-zip"
                    type="file"
                    accept=".zip,application/zip"
                    onChange={(e) => setZipFile(e.target.files?.[0] ?? null)}
                    className="block w-full text-sm text-slate-600 file:mr-4 file:rounded-lg file:border-0 file:bg-emu-forest file:px-4 file:py-2 file:text-sm file:font-medium file:text-white hover:file:bg-emu-forest-mid"
                  />
                  <p className="mt-2 text-xs text-slate-500">
                    Export &quot;TensorFlow.js&quot; → &quot;Download model&quot; from
                    emuinvent; upload that ZIP unchanged.
                  </p>
                  {zipFile ? (
                    <p className="mt-1 text-xs font-medium text-emu-forest">
                      Replacing model with: {zipFile.name}
                    </p>
                  ) : baseline ? (
                    <p className="mt-1 text-xs text-slate-500">
                      Current model stays until you choose a new ZIP above.
                    </p>
                  ) : null}
                </div>
              </div>
            ) : (
              <div>
                <label
                  htmlFor="model-zip"
                  className="mb-2 block text-sm font-medium text-slate-800"
                >
                  Model ZIP
                </label>
                <input
                  id="model-zip"
                  type="file"
                  accept=".zip,application/zip"
                  onChange={(e) => setZipFile(e.target.files?.[0] ?? null)}
                  className="block w-full text-sm text-slate-600 file:mr-4 file:rounded-lg file:border-0 file:bg-emu-forest file:px-4 file:py-2 file:text-sm file:font-medium file:text-white hover:file:bg-emu-forest-mid"
                />
                <p className="mt-2 text-xs text-slate-500">
                  Export &quot;TensorFlow.js&quot; → &quot;Download model&quot; from
                  emuinvent; upload that ZIP unchanged.
                </p>
                {zipFile ? (
                  <p className="mt-1 text-xs font-medium text-emu-forest">
                    Selected: {zipFile.name}
                  </p>
                ) : null}
              </div>
            )}
          </div>

          {error ? (
            <p
              className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800"
              role="alert"
            >
              {error}
            </p>
          ) : null}

          <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
            {editSlug ? (
              <Link
                href="/"
                className="order-2 flex h-12 flex-1 items-center justify-center rounded-lg border border-slate-300 bg-white text-sm font-medium text-slate-700 shadow-sm transition hover:bg-slate-50 sm:order-1 sm:flex-none sm:px-6"
              >
                Cancel
              </Link>
            ) : null}
            <button
              type="submit"
              disabled={loading || Boolean(editSlug && !baseline && !baselineLoadFailed)}
              className="order-1 flex h-12 flex-1 items-center justify-center rounded-lg bg-emu-forest text-sm font-semibold text-white shadow-sm transition hover:bg-emu-forest-mid disabled:cursor-not-allowed disabled:opacity-50 sm:order-2 sm:flex-1"
            >
              {loading
                ? "Saving…"
                : editSlug
                  ? zipFile
                    ? "Save & update model"
                    : "Save changes"
                  : "Open classifier"}
            </button>
          </div>
        </form>

        {projects.length > 0 ? (
          <section className="mt-12">
            <h2 className="mb-4 text-center text-xs font-semibold uppercase tracking-wider text-slate-500">
              Recent projects
            </h2>
            <ul className="space-y-2">
              {projects.map((p) => (
                <li key={p.slug}>
                  <div className="flex gap-2 rounded-lg border border-slate-200 bg-white p-2 shadow-sm transition hover:border-slate-300">
                    <Link
                      href={`/${p.slug}`}
                      className="flex min-w-0 flex-1 items-center justify-between px-2 py-2 text-sm"
                    >
                      <span className="truncate font-medium text-slate-900">
                        {p.name}
                      </span>
                      <span className="shrink-0 font-mono text-xs text-emu-forest">
                        /{p.slug}
                      </span>
                    </Link>
                    <div className="flex shrink-0 items-center gap-1">
                      <Link
                        href={`/?edit=${encodeURIComponent(p.slug)}`}
                        className="rounded-md border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                      >
                        Edit
                      </Link>
                      <button
                        type="button"
                        onClick={(e) => void handleDelete(p.slug, e)}
                        className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700 hover:bg-red-100"
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        ) : null}
      </div>
    </div>
  );
}
