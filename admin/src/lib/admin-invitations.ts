import { createAdminClient } from "@/lib/supabase/admin";
import { getAppOrigin } from "@/lib/app-url";
import { isEmailConfigured, sendEmail } from "@/lib/email-service";
import { generateOpaqueToken, hashOpaqueToken } from "@/lib/custom-auth/tokens";
import { createInvitedAdminAccount } from "@/lib/custom-auth/service";
import { isValidEmail, normalizeEmail } from "@/lib/custom-auth/normalize";
import { validatePasswordStrength } from "@/lib/custom-auth/password";
import { isCustomAuthEnabled } from "@/lib/custom-auth/feature-flag";

/**
 * Admin email invitations (both auth modes). Nothing is created until the invitee opens the
 * link and sets a password; only the token's SHA-256 is stored. Callers authorize.
 */

export const INVITE_TTL_DAYS = 7;

export type InviteRole = "Admin" | "Super Admin";

export type PendingInvitation = {
  id: string;
  email: string;
  name: string;
  role: InviteRole;
  accessLevel: string | null;
  invitedBy: string | null;
  createdAt: string;
  expiresAt: string;
  expired: boolean;
};

export type InviteIssued = { inviteUrl: string; emailSent: boolean };

function inviteUrl(token: string) {
  return `${getAppOrigin()}/auth/accept-invite?token=${encodeURIComponent(token)}`;
}

function expiryIso() {
  return new Date(Date.now() + INVITE_TTL_DAYS * 24 * 60 * 60 * 1000).toISOString();
}

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}

async function sendInviteEmail(input: {
  email: string;
  name: string;
  role: InviteRole;
  accessLevel: string | null;
  inviterName: string | null;
  url: string;
}): Promise<boolean> {
  if (!isEmailConfigured()) return false;
  const what = input.role === "Super Admin" ? "a Super Admin" : `an admin (${input.accessLevel})`;
  const inviter = input.inviterName ? `${escapeHtml(input.inviterName)} has` : "You have been";
  await sendEmail({
    to: input.email,
    subject: "You're invited to the ELIDZ STP admin dashboard",
    html: `
      <div style="font-family:Arial,sans-serif;line-height:1.5;color:#0f172a;max-width:520px">
        <h2 style="margin:0 0 12px">ELIDZ STP Connect</h2>
        <p>Hi ${escapeHtml(input.name)},</p>
        <p>${inviter} invited you to join the ELIDZ STP admin dashboard as ${escapeHtml(what)}.</p>
        <p style="margin:24px 0">
          <a href="${input.url}" style="background:#1e3a8a;color:#fff;padding:12px 20px;border-radius:24px;text-decoration:none;display:inline-block">
            Accept invitation
          </a>
        </p>
        <p style="font-size:13px;color:#475569">You'll choose a password to finish setting up your account.
        This link expires in ${INVITE_TTL_DAYS} days and can only be used once.</p>
        <p style="font-size:12px;color:#64748b">If you weren't expecting this, you can ignore this email.</p>
      </div>`,
  });
  return true;
}

/** Create (or replace) an invitation for `email` and send it. Returns the link for manual sharing. */
export async function createAdminInvitation(input: {
  email: string;
  name: string;
  role: InviteRole;
  accessLevel: string | null;
  /** Null only for the bootstrap invitation of the first Super Admin. */
  invitedBy: { id: string; name: string | null } | null;
}): Promise<InviteIssued> {
  const email = normalizeEmail(input.email);
  const name = input.name.trim();
  if (!name) throw new Error("Name is required.");
  if (!isValidEmail(email)) throw new Error("Enter a valid email address.");
  if (input.role !== "Admin" && input.role !== "Super Admin") throw new Error("Invalid admin role.");
  const accessLevel = input.role === "Admin" ? input.accessLevel : null;
  if (input.role === "Admin" && !accessLevel) throw new Error("Choose an access level.");

  const db = createAdminClient();
  const { data: existing } = await db.from("profiles").select("id, role").eq("email", email).maybeSingle();
  if (existing) throw new Error("Someone with this email already has an account.");

  if (accessLevel) {
    const { data: level } = await db.from("admin_access_levels").select("name").eq("name", accessLevel).maybeSingle();
    if (!level) throw new Error("That access level doesn't exist.");
  }

  // Replace any open invitation for this email (only one may be open at a time).
  const nowIso = new Date().toISOString();
  await db
    .from("admin_invitations")
    .update({ revoked_at: nowIso })
    .eq("email", email)
    .is("accepted_at", null)
    .is("revoked_at", null);

  const token = generateOpaqueToken();
  const { error } = await db.from("admin_invitations").insert({
    email,
    name,
    role: input.role,
    access_level: accessLevel,
    token_hash: hashOpaqueToken(token),
    invited_by: input.invitedBy?.id ?? null,
    expires_at: expiryIso(),
  });
  if (error) {
    if (/admin_invitations|does not exist|schema cache/i.test(error.message)) {
      throw new Error("Run the admin invitations database migration first.");
    }
    throw new Error(error.message);
  }

  const url = inviteUrl(token);
  const emailSent = await sendInviteEmail({
    email,
    name,
    role: input.role,
    accessLevel,
    inviterName: input.invitedBy?.name ?? null,
    url,
  }).catch((err) => {
    console.error("[admin-invitations] email failed:", err instanceof Error ? err.message : err);
    return false;
  });

  return { inviteUrl: url, emailSent };
}

/** Issue a fresh link (new token, new expiry) for an open invitation and email it again. */
export async function resendAdminInvitation(id: string, inviterName: string | null): Promise<InviteIssued> {
  const db = createAdminClient();
  const token = generateOpaqueToken();
  const { data: invite, error } = await db
    .from("admin_invitations")
    .update({ token_hash: hashOpaqueToken(token), expires_at: expiryIso() })
    .eq("id", id)
    .is("accepted_at", null)
    .is("revoked_at", null)
    .select("email, name, role, access_level")
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!invite) throw new Error("This invitation was already accepted or revoked.");

  const url = inviteUrl(token);
  const emailSent = await sendInviteEmail({
    email: invite.email,
    name: invite.name,
    role: invite.role as InviteRole,
    accessLevel: invite.access_level,
    inviterName,
    url,
  }).catch(() => false);
  return { inviteUrl: url, emailSent };
}

export async function revokeAdminInvitation(id: string): Promise<void> {
  const { data, error } = await createAdminClient()
    .from("admin_invitations")
    .update({ revoked_at: new Date().toISOString() })
    .eq("id", id)
    .is("accepted_at", null)
    .is("revoked_at", null)
    .select("id")
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) throw new Error("This invitation was already accepted or revoked.");
}

/** Access level names for invite forms. Empty before the migration. */
export async function listAccessLevelNames(): Promise<string[]> {
  const { data, error } = await createAdminClient().from("admin_access_levels").select("name").order("name");
  if (error) return [];
  return (data ?? []).map((row) => row.name);
}

/** Open (not accepted, not revoked) invitations, newest first. Empty before the migration. */
export async function listPendingAdminInvitations(): Promise<PendingInvitation[]> {
  const db = createAdminClient();
  const { data, error } = await db
    .from("admin_invitations")
    .select("id, email, name, role, access_level, created_at, expires_at, inviter:profiles!admin_invitations_invited_by_fkey(name)")
    .is("accepted_at", null)
    .is("revoked_at", null)
    .order("created_at", { ascending: false });
  if (error) {
    if (/admin_invitations|does not exist|schema cache/i.test(error.message)) return [];
    throw new Error(error.message);
  }
  const now = Date.now();
  return (data ?? []).map((row) => {
    const inviter = Array.isArray(row.inviter) ? row.inviter[0] : row.inviter;
    return {
      id: row.id,
      email: row.email,
      name: row.name,
      role: row.role as InviteRole,
      accessLevel: row.access_level,
      invitedBy: (inviter as { name?: string | null } | null)?.name ?? null,
      createdAt: row.created_at,
      expiresAt: row.expires_at,
      expired: new Date(row.expires_at).getTime() <= now,
    };
  });
}

export type InvitationLookup =
  | { ok: true; invitation: { id: string; email: string; name: string; role: InviteRole; accessLevel: string | null; expiresAt: string } }
  | { ok: false; reason: "invalid" | "expired" | "used" };

/** Resolve a raw token from an invite link. */
export async function findInvitationByToken(token: string): Promise<InvitationLookup> {
  if (!token || token.length > 200) return { ok: false, reason: "invalid" };
  const { data } = await createAdminClient()
    .from("admin_invitations")
    .select("id, email, name, role, access_level, expires_at, accepted_at, revoked_at")
    .eq("token_hash", hashOpaqueToken(token))
    .maybeSingle();
  if (!data || data.revoked_at) return { ok: false, reason: "invalid" };
  if (data.accepted_at) return { ok: false, reason: "used" };
  if (new Date(data.expires_at).getTime() <= Date.now()) return { ok: false, reason: "expired" };
  return {
    ok: true,
    invitation: {
      id: data.id,
      email: data.email,
      name: data.name,
      role: data.role as InviteRole,
      accessLevel: data.access_level,
      expiresAt: data.expires_at,
    },
  };
}

/**
 * Supabase Auth mode (custom auth off): create the admin as a confirmed Supabase user with
 * the chosen password. Same rule as custom auth: nothing exists until the invite is accepted.
 */
async function createSupabaseAuthAdminAccount(input: {
  email: string;
  name: string;
  role: InviteRole;
  accessLevel: string | null;
  password: string;
}): Promise<{ userId: string }> {
  const passwordError = validatePasswordStrength(input.password);
  if (passwordError) throw new Error(passwordError);
  const name = input.name.trim();
  if (!name) throw new Error("Name is required.");

  const db = createAdminClient();
  const { data: existing } = await db.from("profiles").select("id").eq("email", input.email).maybeSingle();
  if (existing) throw new Error("This email is already registered. Sign in instead.");

  const { data, error } = await db.auth.admin.createUser({
    email: input.email,
    password: input.password,
    email_confirm: true,
    user_metadata: { name },
  });
  if (error || !data.user) {
    throw new Error(/already/i.test(error?.message ?? "") ? "This email is already registered. Sign in instead." : error?.message || "Couldn't create the account.");
  }

  const { error: profileError } = await db.from("profiles").insert({
    id: data.user.id,
    name,
    email: input.email,
    role: input.role,
    admin_access_level: input.role === "Admin" ? input.accessLevel : null,
  });
  if (profileError) {
    await db.auth.admin.deleteUser(data.user.id);
    throw new Error(profileError.message);
  }
  return { userId: data.user.id };
}

/**
 * Accept an invitation: claim it (so it can't be used twice), then create the account.
 * If account creation fails the claim is released so the link can be retried.
 */
export async function acceptAdminInvitation(input: {
  token: string;
  name: string;
  password: string;
}): Promise<{ userId: string }> {
  const lookup = await findInvitationByToken(input.token);
  if (!lookup.ok) {
    throw new Error(
      lookup.reason === "expired"
        ? "This invitation has expired. Ask a Super Admin to send a new one."
        : lookup.reason === "used"
          ? "This invitation has already been used. Sign in instead."
          : "This invitation link isn't valid."
    );
  }
  const { invitation } = lookup;
  const db = createAdminClient();

  const claimedAt = new Date().toISOString();
  const { data: claimed } = await db
    .from("admin_invitations")
    .update({ accepted_at: claimedAt })
    .eq("id", invitation.id)
    .is("accepted_at", null)
    .is("revoked_at", null)
    .select("id")
    .maybeSingle();
  if (!claimed) throw new Error("This invitation has already been used. Sign in instead.");

  try {
    const createAccount = isCustomAuthEnabled() ? createInvitedAdminAccount : createSupabaseAuthAdminAccount;
    const { userId } = await createAccount({
      email: invitation.email,
      name: input.name.trim() || invitation.name,
      role: invitation.role,
      accessLevel: invitation.accessLevel,
      password: input.password,
    });
    await db.from("admin_invitations").update({ accepted_user_id: userId }).eq("id", invitation.id);
    return { userId };
  } catch (err) {
    await db.from("admin_invitations").update({ accepted_at: null }).eq("id", invitation.id).eq("accepted_at", claimedAt);
    throw err;
  }
}
