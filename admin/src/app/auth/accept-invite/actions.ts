"use server"

import { cookies, headers } from "next/headers"
import { acceptAdminInvitation } from "@/lib/admin-invitations"
import { createSession } from "@/lib/custom-auth/session"
import { ACCESS_COOKIE, REFRESH_COOKIE, sessionCookieOptions } from "@/lib/custom-auth/cookies"
import { createAdminClient } from "@/lib/supabase/admin"
import { rateLimit } from "@/lib/custom-auth/rate-limit"
import { isCustomAuthEnabled } from "@/lib/custom-auth/feature-flag"
import { createClient } from "@/lib/supabase/server"

/**
 * Finish an admin invitation: create the account with the chosen password and sign in.
 * Returns an error message, or { success: true } after setting the session cookies.
 */
export async function acceptInvite(input: {
  token: string
  name: string
  password: string
}): Promise<{ success: true } | { success: false; error: string }> {
  const h = await headers()
  const ip = h.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown"
  if (!rateLimit(`accept-invite:${ip}`, 10, 15 * 60 * 1000).allowed) {
    return { success: false, error: "Too many attempts. Wait a few minutes and try again." }
  }

  try {
    const { userId } = await acceptAdminInvitation(input)

    const { data: profile } = await createAdminClient()
      .from("profiles")
      .select("id, email, role, name")
      .eq("id", userId)
      .single()
    if (!profile) return { success: false, error: "Account created. Please sign in." }

    if (!isCustomAuthEnabled()) {
      // Supabase Auth mode: sign in through the SSR client so its session cookies are set.
      const supabase = await createClient()
      const { error } = await supabase.auth.signInWithPassword({ email: profile.email, password: input.password })
      return error ? { success: false, error: "Account created. Please sign in." } : { success: true }
    }

    const session = await createSession(profile, {
      userAgent: h.get("user-agent"),
      ip,
    })
    const jar = await cookies()
    jar.set(ACCESS_COOKIE, session.accessToken, sessionCookieOptions("access"))
    jar.set(REFRESH_COOKIE, session.refreshToken, sessionCookieOptions("refresh"))
    return { success: true }
  } catch (err) {
    return { success: false, error: err instanceof Error ? err.message : "Couldn't accept the invitation." }
  }
}
