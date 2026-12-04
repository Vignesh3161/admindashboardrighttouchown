export const ROLES = Object.freeze({
  OWNER: "owner",
  ADMIN: "admin",
});

export const PRIVILEGED_ROLES = Object.freeze([ROLES.OWNER, ROLES.ADMIN]);

export const OWNER_ONLY_PATHS = Object.freeze([
  "/product-management",
  "/service-management",
  "/finance-tracking",
  "/technician-payouts",
  "/commission-management",
  "/admin-payments",
  "/rewards",
  "/product-insights",
  "/credentials",
  "/permissions",
  "/city-zones/create-district",
  "/skill-requests",
]);

export const ALWAYS_ALLOWED_AUTHENTICATED_PATHS = Object.freeze(["/profile"]);

export const ADMIN_PERMISSION_MODULES = Object.freeze([
  {
    key: "dashboard",
    label: "Operations Dashboard",
    description:
      "View operations KPIs and service bookings for assigned districts.",
    paths: ["/dashboard"],
    actions: [
      {
        key: "view",
        label: "View Operations Overview",
        description:
          "View district service booking KPIs and recent activity.",
      },
    ],
  },
  {
    key: "technicians",
    label: "Technician Management",
    description:
      "Manage technicians, KYC/bank verification, training, base location, district coverage, and work status inside assigned districts.",
    paths: ["/admin-management"],
    actions: [
      {
        key: "view",
        label: "View Technicians",
        description:
          "View technician profiles, KYC, bank details, and wallet summaries in assigned districts.",
      },
      {
        key: "verify_kyc",
        label: "Verify KYC, Bank & GSTIN",
        description:
          "Approve, reject, or update technician KYC, bank, and GSTIN details.",
      },
      {
        key: "manage_training",
        label: "Manage Training",
        description:
          "Mark technician onboarding/training completed or pending.",
      },
      {
        key: "manage_work_status",
        label: "Manage Work Status",
        description:
          "Approve, set pending, or suspend technicians in assigned districts.",
      },
      {
        key: "manage_base_location",
        label: "Manage Base Location",
        description:
          "Set or verify technician service base origin in assigned districts.",
      },
      {
        key: "manage_district_coverage",
        label: "Manage District Coverage",
        description:
          "Grant or revoke assigned district coverage for technicians.",
      },
    ],
  },
  {
    key: "users",
    label: "User Management",
    description:
      "View and support customers located or booking in assigned districts.",
    paths: ["/user-management"],
    actions: [
      {
        key: "view",
        label: "View Customers",
        description:
          "View customer profiles, addresses, and booking history in assigned districts.",
      },
      {
        key: "allocate_technician",
        label: "Allocate Technician",
        description:
          "Assist with customer technician allocation inside assigned districts.",
      },
    ],
  },
  {
    key: "city_zones",
    label: "City & Zones",
    description:
      "Manage zones, service availability, district flags, and technician zone coverage inside assigned districts (Create/Delete District and deleting zones stay Owner-only).",
    paths: [
      "/city-zones",
      "/city-zones/edit-district",
      "/city-zones/create-zone",
      "/city-zones/edit-zone",
    ],
    actions: [
      {
        key: "view",
        label: "View Districts & Zones",
        description:
          "View assigned districts, city zones, spatial hierarchy, and live monitors.",
      },
      {
        key: "manage_zones",
        label: "Manage City Zones",
        description:
          "Create, edit, or toggle micro-zones inside assigned districts. Deleting zones stays Owner-only.",
      },
      {
        key: "manage_service_availability",
        label: "Manage Service Availability",
        description:
          "Toggle service availability matrix and zone-service mappings in assigned districts.",
      },
      {
        key: "manage_district_flags",
        label: "Manage District Flags",
        description:
          "Toggle registration, job dispatch, and active status on assigned districts.",
      },
      {
        key: "manage_tech_coverage",
        label: "Manage Technician Zone Coverage",
        description:
          "Grant or revoke technician permissions inside assigned districts.",
      },
    ],
  },
  {
    key: "scheduling",
    label: "Scheduling & Dispatch",
    description:
      "Manage scheduled job pool, live bookings, dispatch outbox, no-show claims, and zone health inside assigned districts.",
    paths: ["/scheduling-ops", "/dispatch-ops", "/cancellation-management"],
    actions: [
      {
        key: "view",
        label: "View Scheduling & Dispatch",
        description:
          "View scheduled pool, bookings, dispatch queue, zone health, and metrics for assigned districts.",
      },
      {
        key: "assign_dispatch",
        label: "Assign & Dispatch Bookings",
        description:
          "Manually assign/reassign bookings, notify technicians, and retry/rebroadcast dispatch items.",
      },
      {
        key: "modify_bookings",
        label: "Cancel, Reschedule & Archive",
        description:
          "Cancel, reschedule, soft-archive bookings, and review customer no-show claims in assigned districts.",
      },
    ],
  },
  {
    key: "complaints",
    label: "Complaint Management",
    description:
      "Investigate complaints, update statuses, and adjudicate penalties inside assigned districts (customer cash refunds stay Owner-only).",
    paths: ["/complaints"],
    actions: [
      {
        key: "view",
        label: "View Complaints",
        description:
          "View complaints and evidence linked to assigned districts.",
      },
      {
        key: "manage_complaints",
        label: "Investigate & Update Status",
        description:
          "Assign, add notes, request info, update status, or dismiss complaints.",
      },
      {
        key: "adjudicate_penalties",
        label: "Approve / Reject / Waive Penalties",
        description:
          "Recommend, approve, reject, or waive penalties and penalty reversals in assigned districts.",
      },
    ],
  },
  {
    key: "ratings",
    label: "Ratings & Reviews",
    description:
      "View and moderate customer ratings and reviews inside assigned districts (deleting ratings stays Owner-only).",
    paths: ["/reports-ratings"],
    actions: [
      {
        key: "view",
        label: "View Ratings",
        description:
          "View ratings and reviews for bookings and technicians in assigned districts.",
      },
      {
        key: "edit",
        label: "Edit / Moderate Ratings",
        description:
          "Edit or moderate rating comments and scores in assigned districts.",
      },
    ],
  },
]);

export const ADMIN_MODULE_KEYS = Object.freeze(
  ADMIN_PERMISSION_MODULES.map((m) => m.key)
);

export const ADMIN_MODULE_MAP = Object.freeze(
  ADMIN_PERMISSION_MODULES.reduce((acc, mod) => {
    acc[mod.key] = mod;
    return acc;
  }, {})
);

export const OWNER_ONLY_MODULES = Object.freeze([
  {
    key: "credentials",
    label: "Credentials Management",
    reason: "Create/edit Owner & Admin accounts and roles.",
  },
  {
    key: "permissions",
    label: "Admin Permissions & Governance",
    reason: "Assign districts and screen permissions to Admins.",
  },
  {
    key: "products",
    label: "Product Management & Insights",
    reason: "Global product catalog and sales analytics.",
  },
  {
    key: "services",
    label: "Service Management",
    reason: "Global service catalog, pricing, and base commission rules.",
  },
  {
    key: "finance",
    label: "Finance Tracking",
    reason: "Global revenue ledger and financial breakdown.",
  },
  {
    key: "payouts",
    label: "Pay to Technician & Wallet Freeze",
    reason: "Technician bank payouts, wallet adjustments, and payout holds.",
  },
  {
    key: "commissions",
    label: "Commission Management",
    reason: "Platform commission rules and GST settings.",
  },
  {
    key: "rewards",
    label: "Rewards Management",
    reason: "Global loyalty & reward policy configuration.",
  },
  {
    key: "districts_master",
    label: "Create / Delete Top-Level Districts",
    reason: "Adding or removing operational districts is Owner-only.",
  },
  {
    key: "system_configs",
    label: "Global Controls & Destructive Deletes",
    reason:
      "Global dispatch worker, pool timing rules, customer bank refunds, and every destructive delete action.",
  },
]);

export const ADMIN_PRESETS = Object.freeze({
  full_district: {
    label: "Full District Admin",
    description: "All 7 district operations screens & actions enabled.",
  },
  dispatch_ops: {
    label: "Dispatch & Scheduling Lead",
    description: "Operations dashboard, user allocation, and scheduling/dispatch.",
  },
  tech_zone_ops: {
    label: "Technician & Zone Lead",
    description: "Operations dashboard, technician KYC/status, and city zones.",
  },
  support_complaints: {
    label: "Support & Complaints Lead",
    description:
      "Operations dashboard, users, complaints & penalty adjudication, and ratings.",
  },
  custom: {
    label: "Custom Permissions",
    description: "Choose exact screens and sub-actions manually.",
  },
});

export const buildEmptyAdminPermissions = () =>
  ADMIN_PERMISSION_MODULES.reduce((acc, mod) => {
    acc[mod.key] = { enabled: false, actions: [] };
    return acc;
  }, {});

export const buildFullDistrictAdminPermissions = () =>
  ADMIN_PERMISSION_MODULES.reduce((acc, mod) => {
    acc[mod.key] = {
      enabled: true,
      actions: mod.actions.map((a) => a.key),
    };
    return acc;
  }, {});

export const buildAdminPresetPermissions = (presetKey) => {
  if (presetKey === "full_district") {
    return buildFullDistrictAdminPermissions();
  }
  const base = buildEmptyAdminPermissions();
  if (presetKey === "dispatch_ops") {
    base.dashboard = { enabled: true, actions: ["view"] };
    base.users = { enabled: true, actions: ["view", "allocate_technician"] };
    base.scheduling = {
      enabled: true,
      actions: ["view", "assign_dispatch", "modify_bookings"],
    };
    return base;
  }
  if (presetKey === "tech_zone_ops") {
    base.dashboard = { enabled: true, actions: ["view"] };
    base.technicians = {
      enabled: true,
      actions: ADMIN_MODULE_MAP.technicians.actions.map((a) => a.key),
    };
    base.city_zones = {
      enabled: true,
      actions: ADMIN_MODULE_MAP.city_zones.actions.map((a) => a.key),
    };
    return base;
  }
  if (presetKey === "support_complaints") {
    base.dashboard = { enabled: true, actions: ["view"] };
    base.users = { enabled: true, actions: ["view"] };
    base.complaints = {
      enabled: true,
      actions: ["view", "manage_complaints", "adjudicate_penalties"],
    };
    base.ratings = { enabled: true, actions: ["view", "edit"] };
    return base;
  }
  return base;
};

export const buildViewOnlyAdminPermissions = () =>
  ADMIN_PERMISSION_MODULES.reduce((acc, mod) => {
    const hasView = mod.actions.some((a) => a.key === "view");
    acc[mod.key] = {
      enabled: true,
      actions: hasView ? ["view"] : [mod.actions[0]?.key].filter(Boolean),
    };
    return acc;
  }, {});

const ORDERED_PRESET_KEYS = [
  "full_district",
  "dispatch_ops",
  "tech_zone_ops",
  "support_complaints",
];

/**
 * Returns the matching built-in preset key when normalized permissions
 * equal a standard template, or "custom" otherwise.
 */
export const detectMatchingAdminPreset = (rawPermissions) => {
  const target = normalizeAdminPermissions(rawPermissions);
  for (const presetKey of ORDERED_PRESET_KEYS) {
    const template = buildAdminPresetPermissions(presetKey);
    const matches = ADMIN_PERMISSION_MODULES.every((mod) => {
      const a = target[mod.key] || { enabled: false, actions: [] };
      const b = template[mod.key] || { enabled: false, actions: [] };
      if (Boolean(a.enabled) !== Boolean(b.enabled)) return false;
      const listA = [...(a.actions || [])].sort().join(",");
      const listB = [...(b.actions || [])].sort().join(",");
      return listA === listB;
    });
    if (matches) return presetKey;
  }
  return "custom";
};

export const normalizeAdminPermissions = (raw) => {
  const input =
    raw && typeof raw === "object" && !Array.isArray(raw) ? raw : {};
  const normalized = {};

  for (const mod of ADMIN_PERMISSION_MODULES) {
    const allowedActionKeys = mod.actions.map((a) => a.key);
    const entry = input[mod.key];
    let enabled = false;
    let actions = [];

    if (typeof entry === "boolean") {
      enabled = entry;
      actions = entry ? [...allowedActionKeys] : [];
    } else if (entry && typeof entry === "object") {
      const rawActions = Array.isArray(entry.actions)
        ? entry.actions
            .map((a) => String(a).trim())
            .filter((a) => allowedActionKeys.includes(a))
        : [];
      const uniqueActions = Array.from(new Set(rawActions));
      enabled = Boolean(entry.enabled);
      if (enabled) {
        if (
          allowedActionKeys.includes("view") &&
          !uniqueActions.includes("view")
        ) {
          uniqueActions.unshift("view");
        }
        actions = uniqueActions.length > 0 ? uniqueActions : ["view"];
      } else {
        actions = [];
      }
    }

    normalized[mod.key] = { enabled, actions };
  }

  return normalized;
};

export const countEnabledModules = (perms) => {
  const normalized = normalizeAdminPermissions(perms);
  return ADMIN_MODULE_KEYS.filter((key) => normalized[key]?.enabled).length;
};

export const normalizeRole = (role) =>
  (role || "").toString().trim().toLowerCase();

export const extractRole = (userOrRole) => {
  if (typeof userOrRole === "string") return normalizeRole(userOrRole);
  if (userOrRole && typeof userOrRole === "object") {
    return normalizeRole(userOrRole.role || userOrRole.roleName);
  }
  return "";
};

export const isOwnerRole = (userOrRole) =>
  extractRole(userOrRole) === ROLES.OWNER;

export const isAdminRole = (userOrRole) =>
  extractRole(userOrRole) === ROLES.ADMIN;

export const isPrivilegedRole = (userOrRole) =>
  PRIVILEGED_ROLES.includes(extractRole(userOrRole));

const normalizePath = (path) => {
  const raw = String(path || "").split("?")[0].split("#")[0];
  const stripped = raw.replace(/^\/(owner|admin)(?=\/|$)/i, "");
  if (!stripped) return "/";
  return stripped.length > 1 ? stripped.replace(/\/+$/, "") : stripped;
};

const matchesPathPrefix = (candidatePath, prefix) =>
  candidatePath === prefix || candidatePath.startsWith(`${prefix}/`);

export const isOwnerOnlyPath = (path) => {
  const normalized = normalizePath(path);
  return OWNER_ONLY_PATHS.some((prefix) =>
    matchesPathPrefix(normalized, prefix)
  );
};

export const resolveModuleForPath = (path) => {
  const normalized = normalizePath(path);
  if (!normalized || isOwnerOnlyPath(normalized)) return null;

  for (const mod of ADMIN_PERMISSION_MODULES) {
    if (mod.paths.some((prefix) => matchesPathPrefix(normalized, prefix))) {
      return mod.key;
    }
  }
  return null;
};

export const getAdminAssignedDistricts = (user) => {
  if (!user || typeof user !== "object") return [];
  const raw = Array.isArray(user.assignedDistricts)
    ? user.assignedDistricts
    : [];
  return raw
    .map((entry) => {
      if (!entry) return null;
      if (typeof entry === "string") {
        const clean = entry.trim();
        return clean ? { _id: clean, id: clean, name: clean } : null;
      }
      if (typeof entry === "object") {
        const id = String(entry._id || entry.id || "").trim();
        if (!id) return null;
        return {
          ...entry,
          _id: id,
          id,
          name: entry.name || entry.slug || id,
        };
      }
      return null;
    })
    .filter(Boolean);
};

export const getAdminAssignedDistrictIds = (user) =>
  getAdminAssignedDistricts(user).map((d) => String(d._id || d.id));

export const hasActionPermission = (
  userOrRole,
  moduleKey,
  actionKey = null
) => {
  const role = extractRole(userOrRole);
  if (role === ROLES.OWNER) return true;
  if (role !== ROLES.ADMIN) return false;
  if (!ADMIN_MODULE_MAP[moduleKey]) return false;

  if (typeof userOrRole === "string") {
    return true;
  }

  const perms = userOrRole?.adminPermissions;
  if (!perms || typeof perms !== "object") return false;

  const entry = perms[moduleKey];
  if (!entry || entry.enabled !== true) return false;
  if (!actionKey) return true;
  return Array.isArray(entry.actions) && entry.actions.includes(actionKey);
};

export const canAccessPath = (userOrRole, path) => {
  const normalizedRole = extractRole(userOrRole);
  if (!isPrivilegedRole(normalizedRole)) return false;
  if (isOwnerRole(normalizedRole)) return true;

  const normalized = normalizePath(path);
  if (
    ALWAYS_ALLOWED_AUTHENTICATED_PATHS.some((prefix) =>
      matchesPathPrefix(normalized, prefix)
    )
  ) {
    return true;
  }

  if (isOwnerOnlyPath(normalized)) return false;

  if (typeof userOrRole === "string") {
    return true;
  }

  const moduleKey = resolveModuleForPath(normalized);
  if (!moduleKey) return false;
  return hasActionPermission(userOrRole, moduleKey, "view");
};

export const canAccessRoute = (userOrRole, route) => {
  const normalizedRole = extractRole(userOrRole);
  if (!isPrivilegedRole(normalizedRole) || !route) return false;
  if (isOwnerRole(normalizedRole)) return true;

  if (
    Array.isArray(route.roles) &&
    route.roles.length > 0 &&
    !route.roles.map(normalizeRole).includes(normalizedRole)
  ) {
    return false;
  }

  if (route.moduleKey) {
    return hasActionPermission(
      userOrRole,
      route.moduleKey,
      route.requiredAction || "view"
    );
  }

  return canAccessPath(userOrRole, route.path);
};

export const getDefaultLandingPath = (userOrRole, layout = "/owner") => {
  const normalizedRole = extractRole(userOrRole);
  if (normalizedRole === ROLES.OWNER) return `${layout}/dashboard`;
  if (normalizedRole !== ROLES.ADMIN) return "/auth/signin";

  if (typeof userOrRole === "string") {
    return `${layout}/dashboard`;
  }

  for (const mod of ADMIN_PERMISSION_MODULES) {
    if (hasActionPermission(userOrRole, mod.key, "view")) {
      return `${layout}${mod.paths[0]}`;
    }
  }
  return `${layout}/profile`;
};
