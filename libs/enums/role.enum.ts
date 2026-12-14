export type AppRole =
  | "superadmin"
  | "hr"
  | "manager"
  | "finance"
  | "statistics"
  | "employee";

export const ROLE_LABELS: Record<AppRole, string> = {
  superadmin: "System administrator",
  hr: "HR",
  manager: "Unit manager",
  finance: "Finance",
  statistics: "Statistics",
  employee: "Employee",
};

export const roleHome: Record<AppRole, string> = {
  superadmin: "/admin/dashboard",
  hr: "/hr/dashboard",
  manager: "/manager/dashboard",
  finance: "/finance/dashboard",
  statistics: "/statistics/dashboard",
  employee: "/employee",
};

export const NAV_ACCESS: Record<AppRole, string[]> = {
  superadmin: ["/admin", "/hr", "/manager", "/finance", "/statistics", "/employee"],
  hr: ["/hr"],
  manager: ["/manager"],
  finance: ["/finance"],
  statistics: ["/statistics"],
  employee: ["/employee"],
};

// Pages available to every authenticated role.
const SHARED_AUTHENTICATED_PATHS = [
  "/notifications",
  "/dashboard",
  "/profile",
];

function matchesPrefix(
  pathname: string,
  prefix: string
): boolean {
  return (
    pathname === prefix ||
    pathname.startsWith(`${prefix}/`)
  );
}

export function canAccess(
  role: AppRole,
  pathname: string
): boolean {
  if (matchesPrefix(pathname, "/manager/signature")) return role === "manager" || role === "superadmin";
  if (["/admin/signatures", "/hr/signatures"].some(prefix => matchesPrefix(pathname, prefix))) {
    return role === "superadmin";
  }
  if (
    SHARED_AUTHENTICATED_PATHS.some(
      (prefix) =>
        matchesPrefix(pathname, prefix)
    )
  ) {
    return true;
  }

  return NAV_ACCESS[role].some(
    (prefix) =>
      matchesPrefix(pathname, prefix)
  );
}

// Compatibility exports for the older components that still exist in the tree.
export const Role = {
  ADMIN: "superadmin",
  HR: "hr",
  MANAGER: "manager",
  FINANCE: "finance",
  STATISTICS: "statistics",
  EMPLOYEE: "employee",
} as const;

export type Role = AppRole;

export const roleLabels = ROLE_LABELS;
export const canAccessPath = canAccess;
