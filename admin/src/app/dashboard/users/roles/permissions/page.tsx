import { DashboardPageHeader } from "@/components/dashboard-page-header"
import { getAuthedProfile, permissionSetFor, currentUserHasPermission } from "@/lib/authz"
import { PermissionsClient } from "./permissions-client"
import { getAllPermissions, getRolesOverview } from "../actions"

export default async function ManagePermissionsPage({
  searchParams,
}: {
  searchParams: Promise<{ level?: string }>
}) {
  const { level } = await searchParams

  // Editing needs rbac.permissions.manage (saveAccessLevelPermissions enforces this too).
  if (!(await currentUserHasPermission("rbac.permissions.manage"))) {
    return (
      <div className="flex flex-1 flex-col gap-3 sm:gap-4 pt-0">
        <DashboardPageHeader title="Manage Permissions" backHref="/dashboard/users/roles" className="pb-2" />
        <p className="max-w-3xl text-sm text-muted-foreground">
          You can view access levels, but you don&apos;t have permission to change them.
        </p>
      </div>
    )
  }

  const [{ profile }, overview, allPermissions] = await Promise.all([
    getAuthedProfile(),
    getRolesOverview(),
    getAllPermissions(),
  ])
  const role = String(profile?.role ?? "")

  return (
    <PermissionsClient
      levels={overview.levels.map((l) => l.name)}
      selectedLevel={level}
      actorLevel={role === "Super Admin" ? null : permissionSetFor(role, profile)}
      isSuperAdmin={role === "Super Admin"}
      allPermissions={allPermissions}
      initialPermissions={Object.fromEntries(overview.levels.map((l) => [l.name, l.permissions]))}
    />
  )
}
