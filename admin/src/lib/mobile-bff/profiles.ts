import { createAdminClient } from "@/lib/supabase/admin";
import { isProfileSuspended } from "@/lib/account-status";

const ALLOWED_ROLES = ["Entrepreneur", "SMME", "Student", "Tenant"] as const;

/** Statuses a user may move from when (re)submitting for verification themselves. */
const SELF_PENDING_FROM = new Set([null, "", "unverified", "pending", "rejected"]);

const OWN_PROFILE_COLUMNS =
  "id, name, email, role, address, organization, bio, avatar, verification_status, created_at, updated_at, id_number";

export async function getOwnProfile(userId: string) {
  const supabase = createAdminClient();
  const { data, error } = await supabase.from("profiles").select(OWN_PROFILE_COLUMNS).eq("id", userId).single();

  if (error) throw new Error(error.message);
  return data;
}

/**
 * Self-service profile edit. Security rules (the client is never trusted):
 * - suspended accounts can't edit anything (and so can't unsuspend themselves);
 * - email can't be changed here: there's no confirm-by-email flow yet, and an unverified
 *   email could be used to hijack another person's Google/Apple sign-in or invitation;
 * - only app roles; changing role resets verification, so a verified status can't be
 *   carried across to a role that needs separate verification;
 * - verification status: only "pending" (submitting for review), and only from an
 *   undecided or rejected state. Verified/suspended are set by admins only.
 */
export async function updateOwnProfile(userId: string, updates: Record<string, unknown>) {
  const supabase = createAdminClient();
  const current = await getOwnProfile(userId);
  if (isProfileSuspended(current)) throw new Error("Account suspended");

  const patch: Record<string, unknown> = {};
  if (typeof updates.name === "string") patch.name = updates.name.trim();
  if (typeof updates.address === "string") patch.address = updates.address.trim();
  if (typeof updates.organization === "string") patch.organization = updates.organization.trim();
  if (typeof updates.bio === "string") patch.bio = updates.bio.trim();
  if (typeof updates.avatar === "string") patch.avatar = updates.avatar;

  if (typeof updates.email === "string") {
    const requested = updates.email.trim().toLowerCase();
    if (requested && requested !== String(current.email ?? "").toLowerCase()) {
      throw new Error("Changing your email isn't supported in the app yet. Please contact support.");
    }
  }

  if (
    typeof updates.role === "string" &&
    (ALLOWED_ROLES as readonly string[]).includes(updates.role) &&
    updates.role !== current.role
  ) {
    patch.role = updates.role;
    patch.verification_status = "unverified";
  }

  if (
    updates.verification_status === "pending" &&
    !("verification_status" in patch) &&
    SELF_PENDING_FROM.has((current.verification_status as string | null) ?? null)
  ) {
    patch.verification_status = "pending";
  }

  if (Object.keys(patch).length === 0) {
    return current;
  }

  patch.updated_at = new Date().toISOString();

  const { data, error } = await supabase
    .from("profiles")
    .update(patch)
    .eq("id", userId)
    .select(OWN_PROFILE_COLUMNS)
    .single();

  if (error) throw new Error(error.message);
  return data;
}

/** Public-safe subset for viewing another user (no id_number, no email). */
export async function getPublicProfile(profileId: string) {
  const supabase = createAdminClient();
  const { data, error } = await supabase
    .from("profiles")
    .select("id, name, role, organization, bio, avatar, verification_status, created_at")
    .eq("id", profileId)
    .maybeSingle();

  if (error) throw new Error(error.message);
  return data;
}
