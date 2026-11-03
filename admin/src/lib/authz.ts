import { cache } from "react";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { isCustomAuthEnabled } from "@/lib/custom-auth/feature-flag";
import { ACCESS_COOKIE, REFRESH_COOKIE, sessionCookieOptions } from "@/lib/custom-auth/cookies";
import { isAdminRole, resolveCustomAdminSession } from "@/lib/custom-auth/admin-session";
import { refresh as refreshCustomSession } from "@/lib/custom-auth/service";

export type AdminRole = "Admin" | "Super Admin";

export type ProfileRole =
  | "Super Admin"
  | "Admin"
  | "Investor"
  | "Tenant"
  | "SME"
  | "Entrepreneur"
  | "Researcher"
  | string;

/** Permission keys stored in `role_permissions` (Super Admin rows are the master list). */
export type Permission =
  | "applications.review"
  | "connect_solve.manage"
  | "content.events.manage"
  | "content.news.manage"
  | "design_centre.manage"
  | "enquiries.manage"
  | "facilities.manage"
  | "incubation.manage"
  | "labs.manage"
  | "messages.moderate"
  | "opportunities.manage"
  | "rbac.permissions.manage"
  | "rbac.permissions.view"
  | "renewable_energy.manage"
  | "reports.view"
  | "smme.verify"
  | "tenants.manage"
  | "users.delete"
  | "users.edit"
  | "users.invite"
  | "users.role.assign"
  | "users.view";

/** Permission keys granted to a role, read once per request. */
const loadRolePermissions = cache(async (role: string): Promise<ReadonlySet<string>> => {
  const { data, error } = await createAdminClient()
    .from("role_permissions")
    .select("permission_key")
    .eq("role", role);
  if (error) {
    // Fail closed: without the table we can't tell what this role may do.
    console.error("[authz] failed to load role permissions:", error.message);
    return new Set();
  }
  return new Set((data ?? []).map((row) => String(row.permission_key)));
});

/** Legacy shared permission set for every Admin, used until access levels are migrated. */
const LEGACY_ADMIN_PERMISSION_SET = "Admin";

/**
 * Which role_permissions set applies to this user. Admins use their access level
 * (profiles.admin_access_level); an Admin without a level gets nothing. Before the access
 * level migration the column doesn't exist, so fall back to the shared 'Admin' set.
 */
export function permissionSetFor(role: string, profile: Record<string, unknown> | null): string | null {
  if (role !== "Admin") return role;
  if (profile && "admin_access_level" in profile) {
    const level = profile.admin_access_level;
    return typeof level === "string" && level ? level : null;
  }
  return LEGACY_ADMIN_PERMISSION_SET;
}

/** Super Admin always has every permission, so nobody can lock themselves out. */
export async function actorHasPermission(
  role: string,
  profile: Record<string, unknown> | null,
  permission: Permission
): Promise<boolean> {
  if (role === "Super Admin") return true;
  const set = permissionSetFor(role, profile);
  return set ? (await loadRolePermissions(set)).has(permission) : false;
}

/** All permission keys this user has (Super Admin: every key in the master list). */
export async function getActorPermissions(
  role: string,
  profile: Record<string, unknown> | null
): Promise<string[]> {
  const set = role === "Super Admin" ? "Super Admin" : permissionSetFor(role, profile);
  return set ? Array.from(await loadRolePermissions(set)) : [];
}

/** Whether the signed-in user has `permission` (false when signed out). */
export async function currentUserHasPermission(permission: Permission): Promise<boolean> {
  const { user, profile } = await getAuthedProfile();
  if (!user) return false;
  return actorHasPermission(String(profile?.role ?? ""), profile, permission);
}

export type AuthedProfileResult = {
  user: { id: string; email?: string | null } | null;
  profile: Record<string, unknown> | null;
};

export type SidebarUser = {
  name: string;
  email: string;
  avatar: string;
  role: string;
};

/** Map authz result to sidebar display fields (Guest when unauthenticated). */
export function buildSidebarUser(
  user: AuthedProfileResult["user"],
  profile: AuthedProfileResult["profile"]
): SidebarUser {
  if (!user) {
    return { name: "Guest", email: "", avatar: "", role: "" };
  }
  return {
    name:
      (typeof profile?.name === "string" && profile.name) ||
      user.email ||
      "User",
    email: user.email || "",
    avatar: typeof profile?.avatar === "string" ? profile.avatar : "",
    role: typeof profile?.role === "string" ? profile.role : "",
  };
}

type CookieJar = Awaited<ReturnType<typeof cookies>>;

/**
 * Access JWT expired mid-page (15 min TTL): rotate the refresh cookie and continue, so
 * client fetches and server actions don't 401 until the next navigation. Only runs where
 * cookies are writable (route handlers / server actions); in server components the
 * middleware has already refreshed before render.
 */
async function refreshCustomAdminSession(jar: CookieJar) {
  const refreshToken = jar.get(REFRESH_COOKIE)?.value;
  if (!refreshToken) return null;

  try {
    // Probe writability first: rotating and then failing to store the new refresh
    // token would sign the admin out.
    jar.set("elidz_cookie_probe", "", { path: "/", maxAge: 0 });
  } catch {
    return null;
  }

  try {
    const session = await refreshCustomSession(refreshToken);
    if (!isAdminRole(session.user.role)) return null;
    jar.set(ACCESS_COOKIE, session.accessToken, sessionCookieOptions("access"));
    jar.set(REFRESH_COOKIE, session.refreshToken, sessionCookieOptions("refresh"));
    return await resolveCustomAdminSession(session.accessToken);
  } catch {
    // Revoked, expired, suspended, or a concurrent request rotated it first.
    return null;
  }
}

export async function getAuthedProfile() {
  if (isCustomAuthEnabled()) {
    try {
      const jar = await cookies();
      const access = jar.get(ACCESS_COOKIE)?.value;
      const session =
        (await resolveCustomAdminSession(access).catch(() => null)) ??
        (await refreshCustomAdminSession(jar));
      if (!session) {
        return { user: null, profile: null } satisfies AuthedProfileResult;
      }
      const supabase = createAdminClient();
      const { data: profile } = await supabase
        .from("profiles")
        .select("*")
        .eq("id", session.userId)
        .single();
      return {
        user: { id: session.userId, email: session.email },
        profile: (profile ?? null) as unknown as Record<string, unknown> | null,
      } satisfies AuthedProfileResult;
    } catch {
      return { user: null, profile: null } satisfies AuthedProfileResult;
    }
  }

  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return { user: null, profile: null } satisfies AuthedProfileResult;
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .single();

  return {
    user: { id: user.id, email: user.email },
    profile: (profile ?? null) as unknown as Record<string, unknown> | null,
  } satisfies AuthedProfileResult;
}

export async function requireAdmin() {
  const { user, profile } = await getAuthedProfile();
  const role = (profile?.role ?? "") as ProfileRole;

  if (!user) {
    throw new Error("Unauthorized");
  }

  if (role !== "Admin" && role !== "Super Admin") {
    throw new Error("Forbidden");
  }

  return { userId: user.id, role: role as AdminRole, profile };
}

/**
 * Page guard for section layouts: sends admins without `permission` back to the dashboard
 * home with a notice. Unauthenticated users go to login (middleware normally catches them).
 */
export async function requirePagePermission(permission: Permission) {
  const { redirect } = await import("next/navigation");
  const { user, profile } = await getAuthedProfile();
  if (!user) redirect("/auth/login");
  const role = String(profile?.role ?? "");
  if (!isAdminRole(role) || !(await actorHasPermission(role, profile, permission))) {
    redirect("/dashboard?error=forbidden");
  }
}

/** Server-action guard: an admin whose role holds `permission`. Throws "Forbidden" otherwise. */
export async function requirePermission(permission: Permission) {
  const auth = await requireAdmin();
  if (!(await actorHasPermission(auth.role, auth.profile, permission))) {
    throw new Error("Forbidden");
  }
  return auth;
}

type ApiAuthResult =
  | { ok: true; userId: string; role: AdminRole; profile: Record<string, unknown> | null }
  | { ok: false; response: NextResponse };

/**
 * Route-handler guard: returns a 401/403 JSON response instead of throwing.
 * Use at the top of every /api/admin/* handler before touching the service role.
 */
export async function requireAdminApi(
  options: { superAdmin?: boolean; permission?: Permission } = {}
): Promise<ApiAuthResult> {
  const { user, profile } = await getAuthedProfile();
  if (!user) {
    return { ok: false, response: NextResponse.json({ error: "Unauthorized" }, { status: 401 }) };
  }
  const role = (profile?.role ?? "") as ProfileRole;
  const allowed = options.superAdmin ? role === "Super Admin" : role === "Admin" || role === "Super Admin";
  if (!allowed) {
    return { ok: false, response: NextResponse.json({ error: "Forbidden" }, { status: 403 }) };
  }
  if (options.permission && !(await actorHasPermission(role, profile, options.permission))) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "You don't have permission to do this." },
        { status: 403 }
      ),
    };
  }
  return { ok: true, userId: user.id, role: role as AdminRole, profile };
}

/**
 * Guard for actions on another user's account (suspend/unsuspend/delete):
 * no acting on yourself, and only Super Admin may act on Admin/Super Admin accounts.
 * Returns the rejection, or null when the action is allowed.
 */
export async function checkManageableTarget(
  actor: { userId: string; role: AdminRole },
  targetUserId: string
): Promise<{ status: number; error: string } | null> {
  if (actor.userId === targetUserId) {
    return { status: 403, error: "You cannot perform this action on your own account" };
  }
  const { data: target } = await createAdminClient()
    .from("profiles")
    .select("role")
    .eq("id", targetUserId)
    .maybeSingle();
  if (!target) {
    return { status: 404, error: "User not found" };
  }
  try {
    assertCanManageRole(actor.role, target.role ?? "", target.role ?? "");
  } catch {
    return { status: 403, error: "Only a Super Admin can manage administrator accounts" };
  }
  return null;
}

/** Combined admin + target guard for user-account route handlers. */
export async function requireManageableTargetApi(
  targetUserId: string,
  permission: Permission
): Promise<ApiAuthResult> {
  const auth = await requireAdminApi({ permission });
  if (!auth.ok) return auth;
  const rejection = await checkManageableTarget(auth, targetUserId);
  if (rejection) {
    return { ok: false, response: NextResponse.json({ error: rejection.error }, { status: rejection.status }) };
  }
  return auth;
}

export function assertCanManageRole(actor: AdminRole, targetRole: ProfileRole, newRole: ProfileRole) {
  // Super Admin can manage any role.
  if (actor === "Super Admin") return;

  // Admin cannot grant/modify Admin or Super Admin roles.
  const restricted = new Set<ProfileRole>(["Admin", "Super Admin"]);
  if (restricted.has(newRole) || restricted.has(targetRole)) {
    throw new Error("Forbidden");
  }
}

export async function requireSuperAdmin() {
  const { user, profile } = await getAuthedProfile();
  const role = (profile?.role ?? "") as ProfileRole;

  if (!user) {
    throw new Error("Unauthorized");
  }

  if (role !== "Super Admin") {
    throw new Error("Forbidden - Super Admin access required");
  }

  return { userId: user.id, role: role as "Super Admin", profile };
}

/**
 * Authorized DB client for dashboard server components/actions.
 * Custom auth: require Admin/Super Admin session cookies, then use service-role
 * (dashboard has no Supabase Auth cookie / auth.uid() under custom auth).
 * Legacy Supabase Auth: keep the user-scoped SSR anon client + RLS.
 */
export async function createDashboardClient() {
  if (isCustomAuthEnabled()) {
    const { user, profile } = await getAuthedProfile();
    const role = (profile?.role ?? "") as ProfileRole;
    if (!user || (role !== "Admin" && role !== "Super Admin")) {
      // Avoid raw 500s from thrown Unauthorized in Server Components.
      const { redirect } = await import("next/navigation");
      redirect("/auth/login");
    }
    return createAdminClient();
  }
  return createClient();
}

