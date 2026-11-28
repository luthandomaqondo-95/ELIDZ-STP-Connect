import { currentUserHasPermission, getAuthedProfile, permissionSetFor } from "@/lib/authz"
import { RolesClient } from "./roles-client"
import { getAllPermissions, getRolesOverview } from "./actions"

export default async function UserRolesPage() {
    const [{ profile }, overview, allPermissions, canManage] = await Promise.all([
        getAuthedProfile(),
        getRolesOverview(),
        getAllPermissions(),
        currentUserHasPermission("rbac.permissions.manage"),
    ])
    const role = String(profile?.role ?? "")

    return (
        <RolesClient
            overview={overview}
            allPermissions={allPermissions}
            canManage={canManage}
            isSuperAdmin={role === "Super Admin"}
            actorLevel={role === "Super Admin" ? null : permissionSetFor(role, profile)}
        />
    )
}
