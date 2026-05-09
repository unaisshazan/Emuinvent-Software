/**
 * Normalize a route segment so it matches IndexedDB keys (same as slugified names).
 * Handles `/AIdetector`, `AIdetector/`, pasted path noise.
 */
export function normalizeRouteSlug(segment: string): string {
  const trimmed = segment.trim().toLowerCase().replace(/^\/+|\/+$/g, "");
  return trimmed.split("/").filter(Boolean)[0] ?? "";
}

/**
 * Turn a display name into a URL segment: lowercase, no spaces, safe characters.
 * e.g. "AIdetector" → "aidetector", "My Cool App" → "mycoolapp"
 */
export function slugifyProjectName(name: string): string {
  const s = name
    .trim()
    .toLowerCase()
    .replace(/\s+/g, "")
    .replace(/[^a-z0-9-]/g, "");
  return s.replace(/-+/g, "-").replace(/^-|-$/g, "");
}
