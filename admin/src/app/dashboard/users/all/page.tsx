import { UsersTable, User } from "./users-table"
import { InviteAdminDialog } from "./invite-admin-dialog"
import { PendingInvitations } from "./pending-invitations"
import { DashboardPageHeader } from "@/components/dashboard-page-header"
import { Users } from "lucide-react"
import { listAdminUsers } from "@/lib/admin/users-list"
import { getAuthedProfile } from "@/lib/authz"
import { isCustomAuthEnabled } from "@/lib/custom-auth/feature-flag"
import { listAccessLevelNames, listPendingAdminInvitations, type PendingInvitation } from "@/lib/admin-invitations"

export const dynamic = "force-dynamic"

export default async function AllUsersPage({
    searchParams,
}: {
    searchParams?: Promise<{ role?: string }>;
}) {
    const resolvedSearchParams = await searchParams
    const selectedRole = resolvedSearchParams?.role

    let users: User[] = []
    try {
        users = (await listAdminUsers(selectedRole)).map((row) => ({
            id: row.id,
            name: row.name,
            email: row.email,
            role: row.role,
            status: row.status,
            company: row.company,
            lastActive: row.lastActive,
            avatar: row.avatar ?? "",
        }))
    } catch (error) {
        console.error("Error loading users:", error)
        users = []
    }

    const { profile } = await getAuthedProfile()
    // Only Super Admins invite admins and see pending invitations.
    const isSuperAdmin = (profile?.role as string) === "Super Admin"
    const customAuth = isCustomAuthEnabled()

    let accessLevels: string[] = []
    let invitations: PendingInvitation[] = []
    if (isSuperAdmin && customAuth) {
        ;[accessLevels, invitations] = await Promise.all([
            listAccessLevelNames(),
            listPendingAdminInvitations().catch((error) => {
                console.error("Error loading admin invitations:", error)
                return [] as PendingInvitation[]
            }),
        ])
    }

    return (
        <div className="flex flex-1 flex-col gap-3 sm:gap-4 px-0 md:px-0 py-0 pt-0">
            <DashboardPageHeader
                title={selectedRole ? `Users — ${selectedRole}` : "All Users"}
                icon={<Users className="h-5 w-5" />}
                action={
                    isSuperAdmin ? (
                        <InviteAdminDialog accessLevels={accessLevels} customAuth={customAuth} />
                    ) : undefined
                }
                backHref={selectedRole ? "/dashboard/users/roles" : undefined}
            />
            {isSuperAdmin && <PendingInvitations invitations={invitations} />}
            <UsersTable users={users} />
        </div>
    );
}
