import {
  ADMIN_PERMISSION_MODULES,
  buildAdminPresetPermissions,
  buildFullDistrictAdminPermissions,
  canAccessPath,
  canAccessRoute,
  countEnabledModules,
  getAdminAssignedDistrictIds,
  getDefaultLandingPath,
  hasActionPermission,
  isAdminRole,
  isOwnerRole,
  isPrivilegedRole,
  normalizeAdminPermissions,
  normalizeRole,
  OWNER_ONLY_MODULES,
  OWNER_ONLY_PATHS,
} from "./accessPolicy";

describe("accessPolicy", () => {
  test("normalizes roles and rejects non-privileged accounts", () => {
    expect(normalizeRole(" Owner ")).toBe("owner");
    expect(isOwnerRole("OWNER")).toBe(true);
    expect(isAdminRole("Admin")).toBe(true);
    expect(isPrivilegedRole("Customer")).toBe(false);
    expect(isPrivilegedRole("")).toBe(false);
  });

  test("Owner can access every registered path", () => {
    OWNER_ONLY_PATHS.forEach((path) => {
      expect(canAccessPath("owner", path)).toBe(true);
    });
    expect(canAccessPath("owner", "/admin-management")).toBe(true);
  });

  test("Admin is denied owner-only modules", () => {
    OWNER_ONLY_PATHS.forEach((path) => {
      expect(canAccessPath("admin", path)).toBe(false);
    });
  });

  test("Admin can access shared operational modules (role-only fallback)", () => {
    [
      "/dashboard",
      "/admin-management",
      "/user-management",
      "/city-zones",
      "/city-zones/edit-district/123",
      "/city-zones/create-zone",
      "/city-zones/edit-zone/456",
      "/scheduling-ops",
      "/dispatch-ops",
      "/complaints",
      "/reports-ratings",
      "/profile",
    ].forEach((path) => {
      expect(canAccessPath("admin", path)).toBe(true);
    });
  });

  test("Owner-only paths block Admins including permissions and create-district", () => {
    expect(canAccessPath("admin", "/permissions")).toBe(false);
    expect(canAccessPath("admin", "/owner/permissions")).toBe(false);
    expect(canAccessPath("admin", "/city-zones/create-district")).toBe(false);
    expect(canAccessPath("owner", "/owner/permissions")).toBe(true);
    expect(canAccessPath("owner", "/city-zones/create-district")).toBe(true);
  });

  test("Admin user object enforces per-screen and per-action permissions", () => {
    const dispatchLead = {
      role: "Admin",
      assignedDistricts: [{ _id: "d1", name: "Coimbatore" }],
      adminPermissions: buildAdminPresetPermissions("dispatch_ops"),
    };

    expect(canAccessPath(dispatchLead, "/owner/dashboard")).toBe(true);
    expect(canAccessPath(dispatchLead, "/owner/scheduling-ops")).toBe(true);
    expect(canAccessPath(dispatchLead, "/owner/user-management")).toBe(true);
    expect(canAccessPath(dispatchLead, "/owner/complaints")).toBe(false);
    expect(canAccessPath(dispatchLead, "/owner/admin-management")).toBe(false);
    expect(canAccessPath(dispatchLead, "/owner/profile")).toBe(true);

    expect(hasActionPermission(dispatchLead, "scheduling", "assign_dispatch")).toBe(true);
    expect(hasActionPermission(dispatchLead, "technicians", "manage_work_status")).toBe(false);
    expect(getAdminAssignedDistrictIds(dispatchLead)).toEqual(["d1"]);
  });

  test("getDefaultLandingPath picks first enabled Admin module or profile", () => {
    const complaintsOnly = {
      role: "admin",
      adminPermissions: {
        complaints: { enabled: true, actions: ["view"] },
      },
    };
    const noModules = {
      role: "admin",
      adminPermissions: {},
    };

    expect(getDefaultLandingPath({ role: "owner" })).toBe("/owner/dashboard");
    expect(getDefaultLandingPath(complaintsOnly)).toBe("/owner/complaints");
    expect(getDefaultLandingPath(noModules)).toBe("/owner/profile");
  });

  test("normalizeAdminPermissions and presets enforce view action and full coverage", () => {
    const full = buildFullDistrictAdminPermissions();
    expect(countEnabledModules(full)).toBe(7);

    const normalized = normalizeAdminPermissions({
      technicians: { enabled: true, actions: ["manage_work_status"] },
      complaints: { enabled: false, actions: ["adjudicate_penalties"] },
      products: { enabled: true, actions: ["delete"] },
    });

    expect(normalized.technicians.enabled).toBe(true);
    expect(normalized.technicians.actions).toEqual(["view", "manage_work_status"]);
    expect(normalized.complaints).toEqual({ enabled: false, actions: [] });
    expect(normalized.products).toBeUndefined();
  });

  test("layout-prefixed paths use the same policy", () => {
    expect(canAccessPath("admin", "/owner/reports-ratings")).toBe(true);
    expect(canAccessPath("admin", "/owner/finance-tracking")).toBe(false);
    expect(canAccessPath("owner", "/owner/finance-tracking")).toBe(true);
  });

  test("route metadata is authoritative for explicit role lists", () => {
    expect(
      canAccessRoute("admin", { path: "/dashboard", roles: ["owner", "admin"] })
    ).toBe(true);
    expect(
      canAccessRoute("admin", { path: "/finance-tracking", roles: ["owner"] })
    ).toBe(false);
    expect(
      canAccessRoute("owner", { path: "/finance-tracking", roles: ["owner"] })
    ).toBe(true);
  });

  test("unauthenticated and unknown roles fail closed", () => {
    expect(canAccessPath("", "/dashboard")).toBe(false);
    expect(canAccessPath("customer", "/dashboard")).toBe(false);
    expect(canAccessRoute(null, { path: "/dashboard" })).toBe(false);
  });

  test("Admin permission catalog never exposes destructive delete actions", () => {
    ADMIN_PERMISSION_MODULES.forEach((mod) => {
      expect(
        mod.actions.some((action) => /delete|destroy|remove/i.test(action.key))
      ).toBe(false);
    });

    const zoneModule = ADMIN_PERMISSION_MODULES.find(
      (mod) => mod.key === "city_zones"
    );
    const manageZones = zoneModule.actions.find(
      (action) => action.key === "manage_zones"
    );
    expect(manageZones.description).toMatch(/deleting zones stays owner-only/i);
    expect(
      OWNER_ONLY_MODULES.find((mod) => mod.key === "system_configs")?.reason
    ).toMatch(/destructive delete/i);
  });
});
