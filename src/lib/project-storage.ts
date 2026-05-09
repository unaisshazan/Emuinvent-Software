import { del, get, set } from "idb-keyval";
import {
  deleteProjectFromCloud,
  listMyCloudProjects,
  ProjectSlugTakenError,
  pullProjectFromCloud,
  pushProjectToCloud,
} from "@/lib/project-storage-firebase";
import type { ProjectManifestEntry, ProjectPayload } from "@/lib/project-types";
import { normalizeRouteSlug } from "@/lib/slugify";

export type { ProjectManifestEntry, ProjectPayload } from "@/lib/project-types";

export { ProjectSlugTakenError } from "@/lib/project-storage-firebase";

const MANIFEST_KEY = "tm-project-manifest";

function projectKey(slug: string) {
  return `tm-project:${normalizeRouteSlug(slug)}`;
}

async function removeManifestEntry(slug: string): Promise<void> {
  const keySlug = normalizeRouteSlug(slug);
  const manifest = (await get<ProjectManifestEntry[]>(MANIFEST_KEY)) ?? [];
  const next = manifest.filter(
    (m) => normalizeRouteSlug(m.slug) !== keySlug,
  );
  await set(MANIFEST_KEY, next);
}

async function upsertManifestEntry(entry: ProjectManifestEntry): Promise<void> {
  const keySlug = normalizeRouteSlug(entry.slug);
  const manifest = (await get<ProjectManifestEntry[]>(MANIFEST_KEY)) ?? [];
  const next = manifest.filter(
    (m) => normalizeRouteSlug(m.slug) !== keySlug,
  );
  next.push({ ...entry, slug: keySlug });
  next.sort((a, b) => b.createdAt - a.createdAt);
  await set(MANIFEST_KEY, next);
}

function mergeManifests(
  a: ProjectManifestEntry[],
  b: ProjectManifestEntry[],
): ProjectManifestEntry[] {
  const map = new Map<string, ProjectManifestEntry>();
  for (const e of [...a, ...b]) {
    const slug = normalizeRouteSlug(e.slug);
    const prev = map.get(slug);
    if (!prev || e.createdAt >= prev.createdAt) {
      map.set(slug, { ...e, slug });
    }
  }
  return [...map.values()].sort((x, y) => y.createdAt - x.createdAt);
}

export type SaveProjectOptions = {
  /** Keep original list order when editing metadata or model in place. */
  preserveCreatedAt?: boolean;
};

export async function saveProject(
  slug: string,
  payload: ProjectPayload,
  options?: SaveProjectOptions,
): Promise<void> {
  const keySlug = normalizeRouteSlug(slug);
  if (!keySlug) {
    throw new Error("Invalid project slug");
  }
  const manifest = (await get<ProjectManifestEntry[]>(MANIFEST_KEY)) ?? [];
  const prev = manifest.find(
    (m) => normalizeRouteSlug(m.slug) === keySlug,
  );
  const createdAt =
    options?.preserveCreatedAt && prev ? prev.createdAt : Date.now();

  await set(projectKey(keySlug), payload);
  await upsertManifestEntry({
    slug: keySlug,
    name: payload.name,
    createdAt,
  });

  try {
    await pushProjectToCloud(keySlug, payload);
  } catch (err) {
    if (err instanceof ProjectSlugTakenError) throw err;
    console.warn("[emuinvent] Firebase sync failed (saved locally only)", err);
  }
}

export async function getProject(
  slug: string,
): Promise<ProjectPayload | undefined> {
  const keySlug = normalizeRouteSlug(slug);
  if (!keySlug) return undefined;

  const local = await get<ProjectPayload>(projectKey(keySlug));
  if (local) return local;

  try {
    const cloud = await pullProjectFromCloud(keySlug);
    if (!cloud) return undefined;
    await set(projectKey(keySlug), cloud.payload);
    await upsertManifestEntry({
      slug: keySlug,
      name: cloud.payload.name,
      createdAt: cloud.createdAt,
    });
    return cloud.payload;
  } catch (err) {
    console.warn("[emuinvent] Firebase fetch failed", err);
    return undefined;
  }
}

export async function listProjects(): Promise<ProjectManifestEntry[]> {
  const local = (await get<ProjectManifestEntry[]>(MANIFEST_KEY)) ?? [];
  try {
    const cloud = await listMyCloudProjects();
    return mergeManifests(local, cloud);
  } catch (err) {
    console.warn("[emuinvent] Firebase list failed", err);
    return local;
  }
}

export async function deleteProject(slug: string): Promise<void> {
  const keySlug = normalizeRouteSlug(slug);
  if (!keySlug) return;
  await del(projectKey(keySlug));
  await removeManifestEntry(keySlug);
  try {
    await deleteProjectFromCloud(keySlug);
  } catch (err) {
    console.warn("[emuinvent] Firebase delete failed", err);
  }
}
