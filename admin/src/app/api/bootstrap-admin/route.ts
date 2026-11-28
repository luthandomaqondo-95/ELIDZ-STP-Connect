import { NextResponse } from "next/server";
import { createHash, timingSafeEqual } from "crypto";
import { createAdminClient } from "@/lib/supabase/admin";
import { createAdminInvitation } from "@/lib/admin-invitations";

/**
 * One-time setup: invite the first Super Admin.
 *
 * Only works while no Super Admin exists, and never creates or promotes an account
 * directly: it issues a Super Admin invitation, so the account exists (and is active)
 * only after the invitee opens the link and sets a password. After that, Super Admins
 * invite everyone else from the dashboard. Unset BOOTSTRAP_ADMIN_SECRET when done.
 */

function secretsMatch(provided: string, expected: string): boolean {
  // Hash both sides so lengths match and the comparison is constant-time.
  const a = createHash("sha256").update(provided).digest();
  const b = createHash("sha256").update(expected).digest();
  return timingSafeEqual(a, b);
}

export async function POST(request: Request) {
  const secret = request.headers.get("x-bootstrap-secret") ?? "";
  const expected = process.env.BOOTSTRAP_ADMIN_SECRET ?? "";

  if (!expected.trim() || !secretsMatch(secret, expected)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { count, error: countError } = await createAdminClient()
    .from("profiles")
    .select("id", { count: "exact", head: true })
    .eq("role", "Super Admin");
  if (countError) {
    return NextResponse.json({ error: "Could not check existing Super Admins" }, { status: 500 });
  }
  if ((count ?? 0) > 0) {
    return NextResponse.json(
      { error: "A Super Admin already exists. Invite admins from the dashboard instead." },
      { status: 409 }
    );
  }

  const body = (await request.json().catch(() => null)) as { email?: string; fullName?: string } | null;
  const email = (body?.email ?? "").trim();
  const fullName = (body?.fullName ?? "").trim();
  if (!email || !fullName) {
    return NextResponse.json({ error: "Invalid payload: require email and fullName" }, { status: 400 });
  }

  try {
    const { inviteUrl, emailSent } = await createAdminInvitation({
      email,
      name: fullName,
      role: "Super Admin",
      accessLevel: null,
      invitedBy: null,
    });
    // The link is returned to whoever holds the bootstrap secret so it works without SMTP.
    return NextResponse.json({ ok: true, email, emailSent, inviteUrl });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to create invitation" },
      { status: 400 }
    );
  }
}
