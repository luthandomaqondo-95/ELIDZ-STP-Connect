"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { Clock, MailPlus, RotateCw, X } from "lucide-react"
import { toast } from "sonner"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import type { PendingInvitation } from "@/lib/admin-invitations"
import { resendAdminInvite, revokeAdminInvite } from "./invite-actions"

const CARD =
  "rounded-3xl border-0 bg-white/90 shadow-[0_18px_40px_-12px_rgba(0,0,0,0.45),0_6px_14px_rgba(0,0,0,0.18)] backdrop-blur-sm dark:bg-slate-900/75 dark:shadow-[0_18px_40px_-10px_rgba(0,0,0,0.85),0_6px_14px_rgba(0,0,0,0.55)]"

function formatDate(iso: string) {
  return new Intl.DateTimeFormat("en-ZA", { day: "numeric", month: "short", year: "numeric" }).format(new Date(iso))
}

export function PendingInvitations({ invitations }: { invitations: PendingInvitation[] }) {
  const router = useRouter()
  const [busyId, setBusyId] = useState<string | null>(null)

  if (invitations.length === 0) return null

  async function resend(invite: PendingInvitation) {
    setBusyId(invite.id)
    const result = await resendAdminInvite(invite.id)
    setBusyId(null)
    if (!result.success) {
      toast.error(result.error)
      return
    }
    if (result.emailSent) {
      toast.success(`New link emailed to ${invite.email}`)
    } else if (result.inviteUrl) {
      // No SMTP: hand the fresh link to the Super Admin to share.
      await navigator.clipboard.writeText(result.inviteUrl).catch(() => undefined)
      toast.success("Email isn't set up, so the new link was copied. Share it with them directly.")
    }
    router.refresh()
  }

  async function revoke(invite: PendingInvitation) {
    if (!window.confirm(`Revoke the invitation for ${invite.email}? The link will stop working.`)) return
    setBusyId(invite.id)
    const result = await revokeAdminInvite(invite.id)
    setBusyId(null)
    if (!result.success) {
      toast.error(result.error)
      return
    }
    toast.success("Invitation revoked")
    router.refresh()
  }

  return (
    <section className={`${CARD} p-4 sm:p-5`}>
      <header className="mb-3 flex items-center gap-2">
        <MailPlus className="h-4 w-4 text-orange-600 dark:text-orange-300" />
        <h2 className="text-sm font-semibold">Pending admin invitations</h2>
        <Badge variant="secondary" className="rounded-full text-xs font-normal">
          {invitations.length}
        </Badge>
      </header>
      <ul className="divide-y divide-border/60">
        {invitations.map((invite) => (
          <li key={invite.id} className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-medium">{invite.name}</span>
                <span className="truncate text-sm text-muted-foreground">{invite.email}</span>
              </div>
              <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                <Badge variant="outline" className="rounded-full font-normal">
                  {invite.role === "Super Admin" ? "Super Admin" : invite.accessLevel ?? "Admin"}
                </Badge>
                <span>
                  Invited {formatDate(invite.createdAt)}
                  {invite.invitedBy ? ` by ${invite.invitedBy}` : ""}
                </span>
                <span className={`inline-flex items-center gap-1 ${invite.expired ? "text-red-600 dark:text-red-400" : ""}`}>
                  <Clock className="h-3 w-3" />
                  {invite.expired ? "Expired" : `Expires ${formatDate(invite.expiresAt)}`}
                </span>
              </div>
            </div>
            <div className="flex shrink-0 gap-2">
              <Button
                variant="outline"
                size="sm"
                className="rounded-3xl"
                disabled={busyId === invite.id}
                onClick={() => resend(invite)}
              >
                <RotateCw className="mr-1.5 h-3.5 w-3.5" />
                {invite.expired ? "Send new link" : "Resend"}
              </Button>
              <Button
                variant="ghost"
                size="sm"
                className="rounded-3xl text-red-600 hover:bg-red-50 hover:text-red-700 dark:text-red-400 dark:hover:bg-red-950/30"
                disabled={busyId === invite.id}
                onClick={() => revoke(invite)}
              >
                <X className="mr-1 h-3.5 w-3.5" /> Revoke
              </Button>
            </div>
          </li>
        ))}
      </ul>
    </section>
  )
}
