import { beforeEach, describe, expect, it, vi } from "vitest";

const createAdminClient = vi.fn();
const createInvitedAdminAccount = vi.fn();

vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: () => createAdminClient() }));
vi.mock("@/lib/custom-auth/service", () => ({
  createInvitedAdminAccount: (...args: unknown[]) => createInvitedAdminAccount(...args),
}));
vi.mock("@/lib/email-service", () => ({ isEmailConfigured: () => false, sendEmail: vi.fn() }));
vi.mock("@/lib/custom-auth/feature-flag", () => ({ isCustomAuthEnabled: () => true }));

const future = new Date(Date.now() + 86_400_000).toISOString();
const past = new Date(Date.now() - 86_400_000).toISOString();

type Row = Record<string, unknown> | null;

/**
 * Minimal chainable stand-in for the Supabase query builder: every filter returns the
 * builder, and awaiting / maybeSingle resolves to the next queued result.
 */
function mockDb(results: Row[]) {
  const updates: Record<string, unknown>[] = [];
  const builder: Record<string, unknown> = {};
  const next = () => Promise.resolve({ data: results.shift() ?? null, error: null });
  for (const method of ["from", "select", "eq", "is", "gt"]) builder[method] = () => builder;
  builder.update = (values: Record<string, unknown>) => {
    updates.push(values);
    return builder;
  };
  builder.maybeSingle = next;
  builder.then = (resolve: (v: unknown) => unknown) => next().then(resolve);
  createAdminClient.mockReturnValue(builder);
  return { updates };
}

const invite = {
  id: "inv-1",
  email: "thandi@example.com",
  name: "Thandi",
  role: "Admin",
  access_level: "Content Manager",
  expires_at: future,
  accepted_at: null,
  revoked_at: null,
};

describe("findInvitationByToken", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.resetModules();
  });

  it.each([
    ["unknown token", null, "invalid"],
    ["revoked", { ...invite, revoked_at: past }, "invalid"],
    ["already accepted", { ...invite, accepted_at: past }, "used"],
    ["expired", { ...invite, expires_at: past }, "expired"],
  ])("rejects %s", async (_label, row, reason) => {
    mockDb([row as Row]);
    const { findInvitationByToken } = await import("./admin-invitations");
    await expect(findInvitationByToken("token")).resolves.toEqual({ ok: false, reason });
  });

  it("accepts an open invitation", async () => {
    mockDb([invite]);
    const { findInvitationByToken } = await import("./admin-invitations");
    const result = await findInvitationByToken("token");
    expect(result).toMatchObject({ ok: true, invitation: { email: invite.email, accessLevel: "Content Manager" } });
  });
});

describe("acceptAdminInvitation", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.resetModules();
  });

  it("refuses when another request already claimed the invitation", async () => {
    mockDb([invite, null]); // lookup succeeds, conditional claim updates nothing
    const { acceptAdminInvitation } = await import("./admin-invitations");
    await expect(acceptAdminInvitation({ token: "t", name: "Thandi", password: "longpassword1" })).rejects.toThrow(
      /already been used/
    );
    expect(createInvitedAdminAccount).not.toHaveBeenCalled();
  });

  it("creates the account on the invited level", async () => {
    mockDb([invite, { id: "inv-1" }, null]);
    createInvitedAdminAccount.mockResolvedValue({ userId: "user-1" });
    const { acceptAdminInvitation } = await import("./admin-invitations");
    await expect(acceptAdminInvitation({ token: "t", name: "Thandi M", password: "longpassword1" })).resolves.toEqual({
      userId: "user-1",
    });
    expect(createInvitedAdminAccount).toHaveBeenCalledWith(
      expect.objectContaining({ email: invite.email, role: "Admin", accessLevel: "Content Manager", name: "Thandi M" })
    );
  });

  it("releases the claim when account creation fails so the link can be retried", async () => {
    const { updates } = mockDb([invite, { id: "inv-1" }, null]);
    createInvitedAdminAccount.mockRejectedValue(new Error("Password too weak"));
    const { acceptAdminInvitation } = await import("./admin-invitations");
    await expect(acceptAdminInvitation({ token: "t", name: "Thandi", password: "x" })).rejects.toThrow("Password too weak");
    expect(updates.at(-1)).toEqual({ accepted_at: null });
  });
});
