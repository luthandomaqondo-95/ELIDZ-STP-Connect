import Link from "next/link"
import { ResetPasswordForm } from "@/components/reset-password-form"
import { AUTH_LINK_CLASS, AuthCard } from "@/components/auth-card"
import { findInvitationByToken } from "@/lib/admin-invitations"
import { AcceptInviteForm } from "./accept-invite-form"

export const dynamic = "force-dynamic"

const PROBLEMS = {
  invalid: {
    title: "Invitation link not valid",
    body: "This link is incomplete or has been replaced by a newer invitation. Use the latest email you received, or ask a Super Admin to send a new invitation.",
  },
  expired: {
    title: "Invitation expired",
    body: "This invitation has expired. Ask a Super Admin to resend it.",
  },
  used: {
    title: "Invitation already used",
    body: "This invitation has already been accepted. Sign in with the email and password you chose.",
  },
} as const

/**
 * Admin invitation links (?token=...) land here. Without a token this falls back to the
 * Supabase invite/recovery flow used when custom auth is off.
 */
export default async function AcceptInvitePage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>
}) {
  const { token } = await searchParams
  if (!token) return <ResetPasswordForm />

  const lookup = await findInvitationByToken(token)
  if (!lookup.ok) {
    const problem = PROBLEMS[lookup.reason]
    return (
      <AuthCard title={problem.title} description={problem.body}>
        <p className="text-center text-sm text-slate-500">
          <Link href="/auth/login" className={AUTH_LINK_CLASS}>
            Go to sign in
          </Link>
        </p>
      </AuthCard>
    )
  }

  const { invitation } = lookup
  const roleLabel =
    invitation.role === "Super Admin" ? "Super Admin" : `Admin · ${invitation.accessLevel ?? "General Admin"}`

  return (
    <AcceptInviteForm token={token} email={invitation.email} name={invitation.name} roleLabel={roleLabel} />
  )
}
