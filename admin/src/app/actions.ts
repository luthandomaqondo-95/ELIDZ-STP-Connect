'use server'

import { createAdminClient } from "@/lib/supabase/admin"
import { actorHasPermission, getAuthedProfile } from "@/lib/authz"
import { revalidatePath } from "next/cache"
import { isCustomAuthEnabled } from "@/lib/custom-auth/feature-flag"
import { provisionInvitedUser } from "@/lib/custom-auth/service"

const ADMIN_ROLES = new Set(["Admin", "Super Admin"])

const MOBILE_INVITE_ROLES = new Set([
  "Tenant",
  "Entrepreneur",
  "Researcher",
  "SME",
  "SMME",
  "Student",
  "Investor",
])

/**
 * Invite a mobile app user. Admin accounts are never created here: they go through
 * admin invitations (lib/admin-invitations.ts) and only exist once the invitee accepts.
 */
export async function inviteUser(formData: FormData) {
  const email = (formData.get("email") as string)?.trim()
  const name = (formData.get("name") as string)?.trim()
  const role = (formData.get("role") as string)?.trim()

  if (!email || !name || !role) {
    return { error: "Missing required fields" }
  }

  const { profile } = await getAuthedProfile()
  const actorRole = (profile?.role as string) ?? ""
  if (actorRole !== "Admin" && actorRole !== "Super Admin") {
    return { error: "Only Admin or Super Admin can invite users" }
  }
  if (!(await actorHasPermission(actorRole, profile, "users.invite"))) {
    return { error: "You don't have permission to invite users" }
  }

  if (ADMIN_ROLES.has(role)) {
    return { error: "Use Invite Admin to invite administrators." }
  }

  if (!MOBILE_INVITE_ROLES.has(role)) {
    return { error: "Invalid role for invitation" }
  }

  try {
    if (isCustomAuthEnabled()) {
      await provisionInvitedUser({ email, name, role })
      revalidatePath("/dashboard/users/all")
      return { success: true }
    }

    const supabaseAdmin = createAdminClient()
    const { data: authData, error: inviteError } = await supabaseAdmin.auth.admin.inviteUserByEmail(
      email,
      {
        data: { full_name: name, role },
      }
    )

    if (inviteError) {
      console.error("Invite error:", inviteError)
      return { error: inviteError.message }
    }

    if (authData.user) {
      const { error: profileError } = await supabaseAdmin.from("profiles").insert({
        id: authData.user.id,
        name,
        email,
        role,
      })
      if (profileError) {
        await supabaseAdmin.from("profiles").upsert({
          id: authData.user.id,
          name,
          email,
          role,
        })
      }
    }

    revalidatePath("/dashboard/users/all")
    return { success: true }
  } catch (err: unknown) {
    console.error("inviteUser error:", err)
    const message = err instanceof Error ? err.message : "Failed to invite user"
    return { error: message }
  }
}
