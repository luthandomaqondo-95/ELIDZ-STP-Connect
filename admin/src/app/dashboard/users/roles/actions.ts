"use server";

import { revalidatePath } from "next/cache";
import { permissionSetFor, requireAdmin, requirePermission, requireSuperAdmin } from "@/lib/authz";
import { createAdminClient } from "@/lib/supabase/admin";
import { fetchAllRows } from "@/lib/report-utils";

export type PermissionDef = {
  permission_key: string;
  name: string;
  description: string;
  category: string;
};

export type AccessLevel = {
  name: string;
  description: string | null;
  admins: number;
  pendingInvites: number;
  permissions: string[];
};

export type AdminMember = {
  id: string;
  name: string;
  email: string;
  accessLevel: string | null;
};

export type RolesOverview = {
  /** False until the access-level migration has run; Admins then share one 'Admin' set. */
  migrated: boolean;
  levels: AccessLevel[];
  admins: AdminMember[];
  superAdmins: number;
  appRoles: { role: string; users: number }[];
};

type ActionResult = { success: true } | { success: false; error: string };

/** Level names can't clash with real profile roles (role_permissions is keyed by both). */
const RESERVED_NAMES = new Set(
  ["Super Admin", "Admin", "Entrepreneur", "SMME", "SME", "Tenant", "Student", "Investor", "Researcher", "User"].map(
    (n) => n.toLowerCase()
  )
);

const ROLES_PATHS = ["/dashboard/users/roles", "/dashboard/users/roles/permissions"];

function revalidateRoles() {
  for (const path of ROLES_PATHS) revalidatePath(path);
}

function isMissingRelation(message: string | undefined) {
  return !!message && /admin_access_level|admin_access_levels|admin_invitations|does not exist|schema cache/i.test(message);
}

export async function getCurrentAdminRole() {
  const { role } = await requireAdmin();
  return role;
}

export async function getRolesOverview(): Promise<RolesOverview> {
  await requirePermission("rbac.permissions.view");
  const db = createAdminClient();

  // Probe for the migration: profiles.admin_access_level + admin_access_levels.
  const probe = await db.from("admin_access_levels").select("name, description").order("name");
  const migrated = !probe.error;
  if (probe.error && !isMissingRelation(probe.error.message)) throw new Error(probe.error.message);

  type ProfileRow = { id: string; name: string | null; email: string | null; role: string | null; admin_access_level?: string | null };
  const profiles = await fetchAllRows<ProfileRow>((from, to) =>
    db
      .from("profiles")
      .select(migrated ? "id, name, email, role, admin_access_level" : "id, name, email, role")
      .order("id")
      .range(from, to) as unknown as PromiseLike<{ data: ProfileRow[] | null; error: { message: string } | null }>
  );

  const { data: permRows, error: permErr } = await db.from("role_permissions").select("role, permission_key");
  if (permErr) throw new Error(permErr.message);
  const permsBySet = new Map<string, string[]>();
  for (const row of permRows ?? []) {
    const list = permsBySet.get(row.role) ?? [];
    list.push(row.permission_key);
    permsBySet.set(row.role, list);
  }

  const pendingByLevel = new Map<string, number>();
  if (migrated) {
    const { data: invites } = await db
      .from("admin_invitations")
      .select("access_level")
      .is("accepted_at", null)
      .is("revoked_at", null)
      .gt("expires_at", new Date().toISOString());
    for (const row of invites ?? []) {
      if (row.access_level) pendingByLevel.set(row.access_level, (pendingByLevel.get(row.access_level) ?? 0) + 1);
    }
  }

  const adminRows = profiles.filter((p) => p.role === "Admin");
  const admins: AdminMember[] = adminRows
    .map((p) => ({
      id: p.id,
      name: p.name || p.email || "Unnamed admin",
      email: p.email ?? "",
      accessLevel: migrated ? p.admin_access_level ?? null : "Admin",
    }))
    .sort((a, b) => a.name.localeCompare(b.name));

  const levelNames: { name: string; description: string | null }[] = migrated
    ? (probe.data ?? []).map((l) => ({ name: l.name, description: l.description }))
    : [{ name: "Admin", description: "Shared permissions for every admin. Run the access-level migration to create separate levels." }];

  const levels: AccessLevel[] = levelNames.map((l) => ({
    name: l.name,
    description: l.description,
    admins: admins.filter((a) => a.accessLevel === l.name).length,
    pendingInvites: pendingByLevel.get(l.name) ?? 0,
    permissions: permsBySet.get(l.name) ?? [],
  }));

  const appCounts = new Map<string, number>();
  for (const p of profiles) {
    const role = p.role || "User";
    if (role === "Admin" || role === "Super Admin") continue;
    appCounts.set(role, (appCounts.get(role) ?? 0) + 1);
  }

  return {
    migrated,
    levels,
    admins,
    superAdmins: profiles.filter((p) => p.role === "Super Admin").length,
    appRoles: Array.from(appCounts, ([role, users]) => ({ role, users })).sort((a, b) => a.role.localeCompare(b.role)),
  };
}

/** Every permission, using the Super Admin rows as the master list. */
export async function getAllPermissions(): Promise<PermissionDef[]> {
  await requirePermission("rbac.permissions.view");
  const { data, error } = await createAdminClient()
    .from("role_permissions")
    .select("permission_key, name, description, category")
    .eq("role", "Super Admin")
    .order("category")
    .order("name");
  if (error) throw new Error(error.message);
  return (data ?? []) as PermissionDef[];
}

function validateLevelName(raw: string): { name: string } | { error: string } {
  const name = raw.trim().replace(/\s+/g, " ");
  if (name.length < 2 || name.length > 40) return { error: "Name must be 2–40 characters." };
  if (!/^[\p{L}\p{N} &'().\-/]+$/u.test(name)) return { error: "Use letters, numbers, spaces and & ' ( ) . - / only." };
  if (RESERVED_NAMES.has(name.toLowerCase())) return { error: `"${name}" is a reserved role name.` };
  return { name };
}

async function levelExists(name: string): Promise<boolean> {
  const { data } = await createAdminClient().from("admin_access_levels").select("name").eq("name", name).maybeSingle();
  return !!data;
}

/** Create a new access level, optionally copying another level's permissions. */
export async function createAccessLevel(input: {
  name: string;
  description?: string;
  copyFrom?: string | null;
}): Promise<ActionResult> {
  try {
    await requirePermission("rbac.permissions.manage");
    const checked = validateLevelName(input.name);
    if ("error" in checked) return { success: false, error: checked.error };
    const db = createAdminClient();

    const { error } = await db.from("admin_access_levels").insert({
      name: checked.name,
      description: input.description?.trim() || null,
    });
    if (error) {
      if (error.code === "23505") return { success: false, error: "An access level with that name already exists." };
      if (isMissingRelation(error.message)) return { success: false, error: "Run the access-level database migration first." };
      return { success: false, error: error.message };
    }

    if (input.copyFrom && (await levelExists(input.copyFrom))) {
      const { data: source } = await db
        .from("role_permissions")
        .select("permission_key, name, description, category")
        .eq("role", input.copyFrom);
      if (source?.length) {
        const { error: copyErr } = await db
          .from("role_permissions")
          .insert(source.map((p) => ({ ...p, role: checked.name })));
        if (copyErr) return { success: false, error: `Level created, but copying permissions failed: ${copyErr.message}` };
      }
    }

    revalidateRoles();
    return { success: true };
  } catch (e) {
    return { success: false, error: e instanceof Error ? e.message : "Failed to create access level." };
  }
}

export async function updateAccessLevelDescription(name: string, description: string): Promise<ActionResult> {
  try {
    await requirePermission("rbac.permissions.manage");
    const { error } = await createAdminClient()
      .from("admin_access_levels")
      .update({ description: description.trim() || null, updated_at: new Date().toISOString() })
      .eq("name", name);
    if (error) return { success: false, error: error.message };
    revalidateRoles();
    return { success: true };
  } catch (e) {
    return { success: false, error: e instanceof Error ? e.message : "Failed to update access level." };
  }
}

/** Delete an unused access level (no admins on it, no open invitations). */
export async function deleteAccessLevel(name: string): Promise<ActionResult> {
  try {
    await requirePermission("rbac.permissions.manage");
    // role_permissions also holds the Super Admin master list and the legacy 'Admin' set;
    // only real access levels may be deleted.
    if (RESERVED_NAMES.has(name.trim().toLowerCase()) || !(await levelExists(name))) {
      return { success: false, error: "That access level doesn't exist." };
    }
    const db = createAdminClient();

    const { count: adminCount } = await db
      .from("profiles")
      .select("id", { count: "exact", head: true })
      .eq("admin_access_level", name);
    if (adminCount) {
      return { success: false, error: `Move the ${adminCount} admin(s) on "${name}" to another level first.` };
    }
    const { count: inviteCount } = await db
      .from("admin_invitations")
      .select("id", { count: "exact", head: true })
      .eq("access_level", name)
      .is("accepted_at", null)
      .is("revoked_at", null);
    if (inviteCount) {
      return { success: false, error: `Revoke the ${inviteCount} open invitation(s) for "${name}" first.` };
    }

    const { error: permErr } = await db.from("role_permissions").delete().eq("role", name);
    if (permErr) return { success: false, error: permErr.message };
    const { error } = await db.from("admin_access_levels").delete().eq("name", name);
    if (error) return { success: false, error: error.message };

    revalidateRoles();
    return { success: true };
  } catch (e) {
    return { success: false, error: e instanceof Error ? e.message : "Failed to delete access level." };
  }
}

/** Replace an access level's permissions. Super Admin is immutable; levels only. */
export async function saveAccessLevelPermissions(level: string, newPermissionKeys: string[]): Promise<ActionResult> {
  try {
    const actor = await requirePermission("rbac.permissions.manage");

    if (level === "Super Admin") {
      return { success: false, error: "Super Admin always has every permission." };
    }
    const legacy = level === "Admin";
    if (!legacy && !(await levelExists(level))) {
      return { success: false, error: "That access level doesn't exist." };
    }
    // Otherwise an admin with rbac.permissions.manage could grant themselves anything.
    if (actor.role !== "Super Admin" && permissionSetFor(actor.role, actor.profile) === level) {
      return { success: false, error: "Only a Super Admin can change your own access level's permissions." };
    }

    const db = createAdminClient();
    const { data: masterList, error: masterErr } = await db
      .from("role_permissions")
      .select("permission_key, name, description, category")
      .eq("role", "Super Admin");
    if (masterErr) return { success: false, error: masterErr.message };
    const metaMap = new Map((masterList ?? []).map((p) => [p.permission_key, p]));
    const wanted = new Set(newPermissionKeys.filter((key) => metaMap.has(key)));

    const { data: currentRows, error: currentErr } = await db
      .from("role_permissions")
      .select("permission_key")
      .eq("role", level);
    if (currentErr) return { success: false, error: currentErr.message };
    const current = new Set((currentRows ?? []).map((r) => String(r.permission_key)));

    // Add first, then remove. PostgREST has no transaction here, so if a step fails the level
    // keeps a mix of old and new permissions instead of being wiped.
    const toAdd = [...wanted].filter((key) => !current.has(key));
    const toRemove = [...current].filter((key) => !wanted.has(key));

    if (toAdd.length > 0) {
      const { error } = await db.from("role_permissions").insert(
        toAdd.map((key) => {
          const meta = metaMap.get(key)!;
          return { role: level, permission_key: key, name: meta.name, description: meta.description, category: meta.category };
        })
      );
      if (error) return { success: false, error: error.message };
    }
    if (toRemove.length > 0) {
      const { error } = await db.from("role_permissions").delete().eq("role", level).in("permission_key", toRemove);
      if (error) return { success: false, error: error.message };
    }

    revalidateRoles();
    return { success: true };
  } catch (e) {
    return { success: false, error: e instanceof Error ? e.message : "Failed to save permissions." };
  }
}

/** Move an Admin to another access level. Super Admin only. */
export async function setAdminAccessLevel(userId: string, level: string): Promise<ActionResult> {
  try {
    await requireSuperAdmin();
    if (!(await levelExists(level))) return { success: false, error: "That access level doesn't exist." };
    const db = createAdminClient();
    const { data, error } = await db
      .from("profiles")
      .update({ admin_access_level: level, updated_at: new Date().toISOString() })
      .eq("id", userId)
      .eq("role", "Admin")
      .select("id")
      .maybeSingle();
    if (error) return { success: false, error: error.message };
    if (!data) return { success: false, error: "That user isn't an Admin." };
    revalidateRoles();
    return { success: true };
  } catch (e) {
    return { success: false, error: e instanceof Error ? e.message : "Failed to change access level." };
  }
}
