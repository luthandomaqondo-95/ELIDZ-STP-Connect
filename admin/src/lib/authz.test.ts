import { beforeEach, describe, expect, it, vi } from "vitest";

const cookiesGet = vi.fn();
const resolveCustomAdminSession = vi.fn();
const createAdminClient = vi.fn();
const createClient = vi.fn();

vi.mock("next/headers", () => ({
  cookies: async () => ({ get: cookiesGet }),
}));

vi.mock("@/lib/custom-auth/feature-flag", () => ({
  isCustomAuthEnabled: vi.fn(() => true),
}));

vi.mock("@/lib/custom-auth/admin-session", () => ({
  resolveCustomAdminSession: (...args: unknown[]) => resolveCustomAdminSession(...args),
}));

vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: (...args: unknown[]) => createAdminClient(...args),
}));

vi.mock("@/lib/supabase/server", () => ({
  createClient: (...args: unknown[]) => createClient(...args),
}));

vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw new Error(`REDIRECT:${url}`);
  },
}));

describe("buildSidebarUser / getAuthedProfile (custom auth)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.resetModules();
  });

  it("shows Guest when unauthenticated", async () => {
    const { buildSidebarUser } = await import("./authz");
    expect(buildSidebarUser(null, null)).toEqual({
      name: "Guest",
      email: "",
      avatar: "",
      role: "",
    });
  });

  it("maps Super Admin profile for sidebar after custom-auth session resolve", async () => {
    const { buildSidebarUser } = await import("./authz");
    const sidebar = buildSidebarUser(
      { id: "user-1", email: "tebogo.lekgothoane@appimate.com" },
      {
        name: "Tebogo Lekgothoane",
        role: "Super Admin",
        avatar: "",
      }
    );
    expect(sidebar.name).toBe("Tebogo Lekgothoane");
    expect(sidebar.email).toBe("tebogo.lekgothoane@appimate.com");
    expect(sidebar.role).toBe("Super Admin");
    expect(sidebar.name).not.toBe("Guest");
  });

  it("getAuthedProfile returns null user without access cookie (guest path)", async () => {
    cookiesGet.mockReturnValue(undefined);
    resolveCustomAdminSession.mockResolvedValue(null);

    const { getAuthedProfile } = await import("./authz");
    const result = await getAuthedProfile();
    expect(result.user).toBeNull();
    expect(result.profile).toBeNull();
  });

  it("getAuthedProfile loads Super Admin profile from custom-auth cookie session", async () => {
    cookiesGet.mockReturnValue({ value: "access-token" });
    resolveCustomAdminSession.mockResolvedValue({
      userId: "user-1",
      email: "tebogo.lekgothoane@appimate.com",
      role: "Super Admin",
      name: "Tebogo Lekgothoane",
      sessionId: "sid-1",
    });
    createAdminClient.mockReturnValue({
      from: () => ({
        select: () => ({
          eq: () => ({
            single: async () => ({
              data: {
                id: "user-1",
                name: "Tebogo Lekgothoane",
                email: "tebogo.lekgothoane@appimate.com",
                role: "Super Admin",
                avatar: "",
              },
            }),
          }),
        }),
      }),
    });

    const { getAuthedProfile, buildSidebarUser } = await import("./authz");
    const result = await getAuthedProfile();
    expect(result.user?.id).toBe("user-1");
    expect(result.profile?.role).toBe("Super Admin");

    const sidebar = buildSidebarUser(result.user, result.profile);
    expect(sidebar.role).toBe("Super Admin");
    expect(sidebar.name).toBe("Tebogo Lekgothoane");
  });
});

describe("createDashboardClient", () => {
  it("uses service-role admin client when custom auth is enabled after requireAdmin", async () => {
    cookiesGet.mockReturnValue({ value: "access-token" });
    resolveCustomAdminSession.mockResolvedValue({
      userId: "user-1",
      email: "admin@example.com",
      role: "Super Admin",
      name: "Admin",
      sessionId: "sid-1",
    });
    const adminClient = {
      kind: "admin",
      from: () => ({
        select: () => ({
          eq: () => ({
            single: async () => ({
              data: {
                id: "user-1",
                role: "Super Admin",
                name: "Admin",
                email: "admin@example.com",
              },
            }),
          }),
        }),
      }),
    };
    createAdminClient.mockReturnValue(adminClient);

    const { createDashboardClient } = await import("./authz");
    const client = await createDashboardClient();
    expect(client).toBe(adminClient);
    expect(createClient).not.toHaveBeenCalled();
  });
});

describe("session cookie helpers", () => {
  it("sets httpOnly access and refresh cookies on login response", async () => {
    const { NextResponse } = await import("next/server");
    const { setSessionCookies, ACCESS_COOKIE, REFRESH_COOKIE } = await import(
      "./custom-auth/cookies"
    );
    const response = NextResponse.json({ ok: true });
    setSessionCookies(response, {
      accessToken: "access-test",
      refreshToken: "refresh-test",
    });
    const access = response.cookies.get(ACCESS_COOKIE);
    const refresh = response.cookies.get(REFRESH_COOKIE);
    expect(access?.value).toBe("access-test");
    expect(refresh?.value).toBe("refresh-test");
    expect(access?.httpOnly).toBe(true);
    expect(refresh?.httpOnly).toBe(true);
    expect(access?.path).toBe("/");
    expect(refresh?.path).toBe("/");
    expect(access?.sameSite).toBe("lax");
  });

  it("clears session cookies on logout response", async () => {
    const { NextResponse } = await import("next/server");
    const { clearSessionCookies, ACCESS_COOKIE, REFRESH_COOKIE } = await import(
      "./custom-auth/cookies"
    );
    const response = NextResponse.json({ ok: true });
    clearSessionCookies(response);
    expect(response.cookies.get(ACCESS_COOKIE)?.value).toBe("");
    expect(response.cookies.get(REFRESH_COOKIE)?.value).toBe("");
    expect(response.cookies.get(ACCESS_COOKIE)?.maxAge).toBe(0);
  });
});

describe("actorHasPermission / permissionSetFor", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.resetModules();
  });

  function mockRolePermissions(result: { data: { permission_key: string }[] | null; error: { message: string } | null }) {
    const eq = vi.fn(async () => result);
    createAdminClient.mockReturnValue({ from: () => ({ select: () => ({ eq }) }) });
    return eq;
  }

  it("grants Super Admin everything without reading the table", async () => {
    const eq = mockRolePermissions({ data: [], error: null });
    const { actorHasPermission } = await import("./authz");
    await expect(actorHasPermission("Super Admin", null, "users.delete")).resolves.toBe(true);
    expect(eq).not.toHaveBeenCalled();
  });

  it("checks an Admin against their access level", async () => {
    const eq = mockRolePermissions({ data: [{ permission_key: "content.news.manage" }], error: null });
    const { actorHasPermission } = await import("./authz");
    const profile = { role: "Admin", admin_access_level: "Content Manager" };
    await expect(actorHasPermission("Admin", profile, "content.news.manage")).resolves.toBe(true);
    await expect(actorHasPermission("Admin", profile, "users.view")).resolves.toBe(false);
    expect(eq).toHaveBeenCalledWith("role", "Content Manager");
  });

  it("gives an Admin with no access level nothing", async () => {
    const eq = mockRolePermissions({ data: [{ permission_key: "users.view" }], error: null });
    const { actorHasPermission } = await import("./authz");
    await expect(
      actorHasPermission("Admin", { role: "Admin", admin_access_level: null }, "users.view")
    ).resolves.toBe(false);
    expect(eq).not.toHaveBeenCalled();
  });

  it("falls back to the shared Admin set before the access level migration", async () => {
    const { permissionSetFor } = await import("./authz");
    expect(permissionSetFor("Admin", { role: "Admin" })).toBe("Admin");
    expect(permissionSetFor("Admin", { role: "Admin", admin_access_level: "Content Manager" })).toBe(
      "Content Manager"
    );
  });

  it("denies when the permissions table can't be read", async () => {
    mockRolePermissions({ data: null, error: { message: "boom" } });
    const { actorHasPermission } = await import("./authz");
    await expect(
      actorHasPermission("Admin", { role: "Admin", admin_access_level: "General Admin" }, "users.view")
    ).resolves.toBe(false);
  });
});
