"use server"

import { revalidatePath } from "next/cache"
import { requireSuperAdmin } from "@/lib/authz"
import { isCustomAuthEnabled } from "@/lib/custom-auth/feature-flag"
import { notifySuperAdminsOfAdminAction } from "@/lib/admin/super-admin-alerts"
import {
  createAdminInvitation,
  resendAdminInvitation,
  revokeAdminInvitation,
  type InviteRole,
} from "@/lib/admin-invitations"
import { inviteAdminUser } from "@/app/actions"

type InviteResult =
  | { success: true; inviteUrl: string | null; emailSent: boolean }
  | { success: false; error: string }

function errorMessage(err: unknown, fallback: string) {
  return err instanceof Error ? err.message : fallback
}

/** Super Admin invites an admin by email. The account is created when they accept. */
export async function inviteAdmin(input: {
  email: string
  name: string
  role: InviteRole
  accessLevel: string | null
}): Promise<InviteResult> {
  let actor: Awaited<ReturnType<typeof requireSuperAdmin>>
  try {
    actor = await requireSuperAdmin()
  } catch {
    return { success: false, error: "Only a Super Admin can invite admins." }
  }

  // Legacy Supabase Auth mode keeps the Supabase invite email flow (no access levels).
  if (!isCustomAuthEnabled()) {
    const fd = new FormData()
    fd.set("email", input.email)
    fd.set("name", input.name)
    fd.set("role", input.role)
    const result = await inviteAdminUser(fd)
    return result.error ? { success: false, error: result.error } : { success: true, inviteUrl: null, emailSent: true }
  }

  try {
    const actorName = (actor.profile?.name as string | undefined) ?? null
    const issued = await createAdminInvitation({
      email: input.email,
      name: input.name,
      role: input.role,
      accessLevel: input.accessLevel,
      invitedBy: { id: actor.userId, name: actorName },
    })
    await notifySuperAdminsOfAdminAction({
      action: "Invited admin",
      actorId: actor.userId,
      actorName,
      actorRole: actor.role,
      details: `Invited ${input.name} (${input.email}) as ${input.role === "Admin" ? `Admin (${input.accessLevel})` : "Super Admin"}.`,
      relatedEntityType: "admin_invitation",
      relatedEntityId: null,
    })
    revalidatePath("/dashboard/users/all")
    return { success: true, ...issued }
  } catch (err) {
    return { success: false, error: errorMessage(err, "Failed to send the invitation.") }
  }
}

export async function resendAdminInvite(id: string): Promise<InviteResult> {
  try {
    const actor = await requireSuperAdmin()
    const issued = await resendAdminInvitation(id, (actor.profile?.name as string | undefined) ?? null)
    revalidatePath("/dashboard/users/all")
    return { success: true, ...issued }
  } catch (err) {
    return { success: false, error: errorMessage(err, "Failed to resend the invitation.") }
  }
}

export async function revokeAdminInvite(id: string): Promise<{ success: true } | { success: false; error: string }> {
  try {
    await requireSuperAdmin()
    await revokeAdminInvitation(id)
    revalidatePath("/dashboard/users/all")
    return { success: true }
  } catch (err) {
    return { success: false, error: errorMessage(err, "Failed to revoke the invitation.") }
  }
}
