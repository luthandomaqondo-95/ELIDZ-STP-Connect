/**
 * Resolve a `next` redirect target to a same-origin dashboard path, or fall back.
 * Prefix checks alone are bypassable (`/\evil.com`, `/%09/evil.com` are normalised by
 * URL parsing to another host), so resolve against our origin and compare origins.
 */
export function safeDashboardPath(raw: string | null | undefined, base: string, fallback = "/dashboard"): string {
  if (!raw || /[\\\u0000-\u001f\u007f]/.test(raw)) return fallback;
  let url: URL;
  try {
    url = new URL(raw, base);
  } catch {
    return fallback;
  }
  if (url.origin !== new URL(base).origin) return fallback;
  if (url.pathname !== "/dashboard" && !url.pathname.startsWith("/dashboard/")) return fallback;
  return `${url.pathname}${url.search}`;
}
