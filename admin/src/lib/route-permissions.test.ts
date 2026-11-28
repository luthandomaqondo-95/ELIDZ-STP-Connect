import { existsSync, readFileSync } from "fs";
import { join } from "path";
import { describe, expect, it } from "vitest";
import { permissionForPath, ROUTE_PERMISSIONS } from "./route-permissions";

describe("permissionForPath", () => {
  it("matches a section and its sub-pages", () => {
    expect(permissionForPath("/dashboard/tenants")).toBe("tenants.manage");
    expect(permissionForPath("/dashboard/tenants/create")).toBe("tenants.manage");
    expect(permissionForPath("/dashboard/users/roles/permissions")).toBe("rbac.permissions.view");
  });

  it("does not match sibling paths that share a prefix", () => {
    expect(permissionForPath("/dashboard/users")).toBeNull();
    expect(permissionForPath("/dashboard/reportsx")).toBeNull();
  });

  it("leaves open pages unrestricted", () => {
    expect(permissionForPath("/dashboard")).toBeNull();
    expect(permissionForPath("/dashboard/communication/messages")).toBeNull();
  });
});

describe("section layouts", () => {
  // Each guarded section has a layout.tsx calling requirePagePermission; keep it in step
  // with the map the sidebar uses.
  it.each(ROUTE_PERMISSIONS.map(([path, permission]) => [path, permission]))(
    "%s layout requires %s",
    (path, permission) => {
      const layout = join(__dirname, "..", "app", ...path.split("/").filter(Boolean), "layout.tsx");
      expect(existsSync(layout), `${layout} is missing`).toBe(true);
      expect(readFileSync(layout, "utf8")).toContain(`requirePagePermission("${permission}")`);
    }
  );
});
