import { roleHasPermission } from "@/lib/authz"
import { RolesClient } from "./roles-client"
import { getCurrentAdminRole, getRoleSummaries } from "./actions"

export default async function UserRolesPage() {
    const [actorRole, summaries] = await Promise.all([getCurrentAdminRole(), getRoleSummaries()])
    const canManage = await roleHasPermission(actorRole, "rbac.permissions.manage")

    return <RolesClient actorRole={actorRole} canManage={canManage} summaries={summaries} />
}
