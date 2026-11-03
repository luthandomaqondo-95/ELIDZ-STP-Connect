import type { Permission } from "@/lib/authz"

/**
 * Dashboard sections and the permission needed to open them. Used by the sidebar to hide
 * links and by each section's layout to block direct URL access. Longest prefix wins.
 * Pages not listed here (home, messages, centre pages) are open to every admin; actions
 * inside them are still checked server-side.
 */
export const ROUTE_PERMISSIONS: ReadonlyArray<readonly [string, Permission]> = [
  ["/dashboard/users/all", "users.view"],
  ["/dashboard/users/reports", "messages.moderate"],
  ["/dashboard/users/roles", "rbac.permissions.view"],
  ["/dashboard/verified-smmes", "smme.verify"],
  ["/dashboard/opportunities", "opportunities.manage"],
  ["/dashboard/tenants", "tenants.manage"],
  ["/dashboard/communication/news", "content.news.manage"],
  ["/dashboard/communication/events", "content.events.manage"],
  ["/dashboard/communication/alerts", "content.news.manage"],
  ["/dashboard/reports", "reports.view"],
]

export function permissionForPath(path: string): Permission | null {
  let best: readonly [string, Permission] | null = null
  for (const entry of ROUTE_PERMISSIONS) {
    const [prefix] = entry
    if ((path === prefix || path.startsWith(`${prefix}/`)) && (!best || prefix.length > best[0].length)) {
      best = entry
    }
  }
  return best?.[1] ?? null
}
