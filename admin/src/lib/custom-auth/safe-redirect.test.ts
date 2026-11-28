import { describe, expect, it } from "vitest";
import { safeDashboardPath } from "./safe-redirect";

const BASE = "https://elidzconnect.vercel.app/api/auth/session/refresh";

describe("safeDashboardPath", () => {
  it("keeps same-origin dashboard paths and their query", () => {
    expect(safeDashboardPath("/dashboard/users/all?role=SMME", BASE)).toBe("/dashboard/users/all?role=SMME");
    expect(safeDashboardPath("/dashboard", BASE)).toBe("/dashboard");
  });

  it.each([
    "//evil.com",
    "/\\evil.com",
    "/\tevil.com",
    "https://evil.com/dashboard",
    "javascript:alert(1)",
    "/auth/login",
    "/dashboardx",
    "",
  ])("rejects %j", (raw) => {
    expect(safeDashboardPath(raw, BASE)).toBe("/dashboard");
  });

  it("falls back when missing", () => {
    expect(safeDashboardPath(null, BASE)).toBe("/dashboard");
  });
});
