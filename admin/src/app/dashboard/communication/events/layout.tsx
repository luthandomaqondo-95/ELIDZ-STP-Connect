import { requirePagePermission } from "@/lib/authz"

// Section guard; the permission map lives in lib/route-permissions.ts.
export default async function Layout({ children }: { children: React.ReactNode }) {
  await requirePagePermission("content.events.manage")
  return children
}
