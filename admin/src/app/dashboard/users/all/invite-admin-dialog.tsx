"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { Check, Copy, MailCheck, MailWarning } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { AnimatedDashboardButton } from "@/components/animated-dashboard-button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { FloatingLabelInput, FloatingLabelSelect, SelectItem } from "@/components/floating-input"
import { inviteAdmin } from "./invite-actions"

type InviteAdminDialogProps = {
  /** Access levels an invited Admin can be placed on. Empty before the migration. */
  accessLevels: string[]
  /** Custom auth issues our own invitation links; legacy mode uses Supabase's invite email. */
  customAuth: boolean
}

type Sent = { email: string; inviteUrl: string | null; emailSent: boolean }

export function InviteAdminDialog({ accessLevels, customAuth }: InviteAdminDialogProps) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [name, setName] = useState("")
  const [email, setEmail] = useState("")
  const [role, setRole] = useState<"Admin" | "Super Admin">("Admin")
  const [accessLevel, setAccessLevel] = useState(accessLevels.includes("General Admin") ? "General Admin" : accessLevels[0] ?? "")
  const [sent, setSent] = useState<Sent | null>(null)
  const [copied, setCopied] = useState(false)

  const needsLevel = customAuth && role === "Admin"
  const levelsMissing = needsLevel && accessLevels.length === 0

  function reset() {
    setName("")
    setEmail("")
    setRole("Admin")
    setError(null)
    setSent(null)
    setCopied(false)
  }

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError(null)
    if (needsLevel && !accessLevel) {
      setError("Choose an access level.")
      return
    }
    setLoading(true)
    const result = await inviteAdmin({
      name,
      email,
      role,
      accessLevel: needsLevel ? accessLevel : null,
    })
    setLoading(false)
    if (!result.success) {
      setError(result.error)
      return
    }
    setSent({ email: email.trim(), inviteUrl: result.inviteUrl, emailSent: result.emailSent })
    router.refresh()
  }

  async function copyLink() {
    if (!sent?.inviteUrl) return
    try {
      await navigator.clipboard.writeText(sent.inviteUrl)
      setCopied(true)
      toast.success("Invitation link copied")
    } catch {
      toast.error("Couldn't copy. Select the link and copy it manually.")
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next)
        if (!next) reset()
      }}
    >
      <DialogTrigger asChild>
        <AnimatedDashboardButton label="+ Invite Admin" />
      </DialogTrigger>
      <DialogContent className="sm:max-w-[480px] rounded-3xl border-0 bg-white/90 shadow-[0_10px_30px_rgba(2,6,23,0.12)] backdrop-blur-sm dark:bg-slate-900/80 dark:shadow-[0_10px_30px_rgba(2,6,23,0.4)]">
        {sent ? (
          <>
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                {sent.emailSent ? (
                  <MailCheck className="h-5 w-5 text-emerald-600" />
                ) : (
                  <MailWarning className="h-5 w-5 text-amber-600" />
                )}
                {sent.emailSent ? "Invitation sent" : "Invitation created"}
              </DialogTitle>
              <DialogDescription>
                {sent.emailSent
                  ? `We emailed ${sent.email} a link to set their password. Their admin account is created when they accept.`
                  : `Email isn't set up on this server, so nothing was sent. Share this link with ${sent.email} yourself.`}
              </DialogDescription>
            </DialogHeader>
            {sent.inviteUrl && (
              <div className="space-y-2">
                <div className="break-all rounded-2xl bg-slate-100 p-3 font-mono text-xs dark:bg-slate-800">
                  {sent.inviteUrl}
                </div>
                <p className="text-xs text-muted-foreground">
                  Anyone with this link can create the account, so only share it with {sent.email}. It expires in 7 days.
                </p>
              </div>
            )}
            <DialogFooter className="justify-center gap-2 sm:justify-center">
              {sent.inviteUrl && (
                <Button type="button" variant="outline" className="rounded-2xl" onClick={copyLink}>
                  {copied ? <Check className="mr-1.5 h-4 w-4" /> : <Copy className="mr-1.5 h-4 w-4" />}
                  {copied ? "Copied" : "Copy link"}
                </Button>
              )}
              <Button type="button" className="rounded-2xl" onClick={() => setOpen(false)}>
                Done
              </Button>
            </DialogFooter>
          </>
        ) : (
          <form onSubmit={onSubmit}>
            <DialogHeader>
              <DialogTitle>Invite Admin</DialogTitle>
              <DialogDescription>
                {customAuth
                  ? "They'll get an email with a link to set their password. Their account is only created when they accept."
                  : "The invitation email is sent by Supabase. Configure SMTP and redirect URLs in the Supabase dashboard."}
              </DialogDescription>
            </DialogHeader>
            <div className="grid gap-4 py-4">
              {error && (
                <div className="rounded-xl border border-red-200 bg-red-50 p-2 text-sm text-red-600 dark:border-red-900/40 dark:bg-red-950/20 dark:text-red-300">
                  {error}
                </div>
              )}
              <FloatingLabelInput
                id="invite-name"
                label="Full name"
                placeholder="Jane Doe"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="rounded-3xl"
                required
              />
              <FloatingLabelInput
                id="invite-email"
                type="email"
                label="Email"
                placeholder="jane@elidz.co.za"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="rounded-3xl"
                required
              />
              <FloatingLabelSelect
                label="Role"
                value={role}
                onValueChange={(v) => setRole(v as "Admin" | "Super Admin")}
                className="rounded-3xl"
              >
                <SelectItem value="Admin">Admin</SelectItem>
                <SelectItem value="Super Admin">Super Admin (full access)</SelectItem>
              </FloatingLabelSelect>
              {needsLevel && (
                <FloatingLabelSelect
                  label="Access level"
                  value={accessLevel}
                  onValueChange={setAccessLevel}
                  disabled={levelsMissing}
                  placeholder={levelsMissing ? "Run the access-level migration first" : "Choose a level"}
                  className="rounded-3xl"
                >
                  {accessLevels.map((level) => (
                    <SelectItem key={level} value={level}>
                      {level}
                    </SelectItem>
                  ))}
                </FloatingLabelSelect>
              )}
              {needsLevel && !levelsMissing && (
                <p className="-mt-2 px-2 text-xs text-muted-foreground">
                  The level decides what this admin can do. Manage levels under User Roles.
                </p>
              )}
            </div>
            <DialogFooter className="justify-center sm:justify-center">
              <Button
                type="button"
                variant="outline"
                className="mt-1 rounded-2xl"
                onClick={() => setOpen(false)}
                disabled={loading}
              >
                Cancel
              </Button>
              <AnimatedDashboardButton
                type="submit"
                variant="green"
                disabled={loading || levelsMissing}
                className="h-10 rounded-3xl px-5"
                label={loading ? "Sending…" : "Send invitation"}
              />
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  )
}
