"use client"

import { useState } from "react"
import Link from "next/link"
import { Field, FieldDescription, FieldGroup } from "@/components/ui/field"
import { FloatingLabelInput } from "@/components/floating-input"
import { AnimatedDashboardButton } from "@/components/animated-dashboard-button"
import {
  AUTH_BUTTON_CLASS,
  AUTH_ERROR_CLASS,
  AUTH_INPUT_CLASS,
  AUTH_LINK_CLASS,
  AuthCard,
} from "@/components/auth-card"
import { acceptInvite } from "./actions"

type Props = {
  token: string
  email: string
  name: string
  roleLabel: string
}

export function AcceptInviteForm({ token, email, name: invitedName, roleLabel }: Props) {
  const [name, setName] = useState(invitedName)
  const [password, setPassword] = useState("")
  const [confirm, setConfirm] = useState("")
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const [done, setDone] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError(null)
    if (password.length < 8) {
      setError("Password must be at least 8 characters.")
      return
    }
    if (password !== confirm) {
      setError("Passwords do not match.")
      return
    }

    setLoading(true)
    const result = await acceptInvite({ token, name, password })
    if (!result.success) {
      setError(result.error)
      setLoading(false)
      return
    }
    setDone(true)
    // Full navigation so the new session cookies are picked up by middleware.
    window.location.assign("/dashboard")
  }

  return (
    <AuthCard
      title="Accept your invitation"
      description={
        <>
          You&apos;ve been invited to the ELIDZ STP admin dashboard as <strong>{roleLabel}</strong>. Choose a
          password to finish setting up your account.
        </>
      }
    >
      <form onSubmit={onSubmit}>
        {error && <div className={`mb-3 ${AUTH_ERROR_CLASS}`}>{error}</div>}
        <FieldGroup className="gap-3 min-[850px]:gap-5 lg:gap-5">
          <Field>
            <FloatingLabelInput id="email" type="email" label="Email" value={email} readOnly disabled className={AUTH_INPUT_CLASS} />
          </Field>
          <Field>
            <FloatingLabelInput
              id="name"
              label="Full name"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              disabled={loading || done}
              className={AUTH_INPUT_CLASS}
            />
          </Field>
          <Field>
            <FloatingLabelInput
              id="password"
              type={showPassword ? "text" : "password"}
              label="Password"
              required
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              disabled={loading || done}
              setShowPassword={setShowPassword}
              className={`${AUTH_INPUT_CLASS} pr-10`}
            />
            <FieldDescription className="text-slate-500">At least 8 characters.</FieldDescription>
          </Field>
          <Field>
            <FloatingLabelInput
              id="confirm"
              type={showPassword ? "text" : "password"}
              label="Confirm password"
              required
              autoComplete="new-password"
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              disabled={loading || done}
              className={AUTH_INPUT_CLASS}
            />
          </Field>
          <Field className="pt-1">
            <div className="flex justify-center">
              <AnimatedDashboardButton
                type="submit"
                disabled={loading || done}
                isLoading={loading}
                variant={done ? "green" : "blue"}
                label={done ? "Account created" : loading ? "Creating account..." : "Create account"}
                className={AUTH_BUTTON_CLASS}
              />
            </div>
            <FieldDescription className="mt-3 text-center text-slate-500">
              Already set up?{" "}
              <Link href="/auth/login" className={AUTH_LINK_CLASS}>
                Sign in
              </Link>
            </FieldDescription>
          </Field>
        </FieldGroup>
      </form>
    </AuthCard>
  )
}
