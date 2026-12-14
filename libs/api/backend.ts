import type { AppRole } from "@/libs/enums/role.enum";

export {
  GENDER_OPTIONS,
  EMPLOYMENT_STATUS_OPTIONS,
  EDUCATION_LEVEL_OPTIONS,
  EDUCATION_OPTIONS,
} from "@/libs/enums/employee-labels";

export const TOKEN_COOKIE_NAME = "ot_token";

export const BACKEND_ROLES = [
  {
    value: "SuperManager",
    label: "System administrator",
  },
  {
    value: "HrManager",
    label: "HR manager",
  },
  {
    value: "HrAdmin",
    label: "HR specialist",
  },
  {
    value: "Manager",
    label: "Unit manager",
  },
  {
    value: "Employee",
    label: "Employee",
  },
  {
    value: "FinanceManager",
    label: "Finance manager",
  },
  {
    value: "Statisticmanager",
    label: "Statistics officer",
  },
] as const;

export function mapBackendRoleToAppRole(
  role: string | null | undefined
): AppRole | null {
  switch (role) {
    case "SuperManager":
      return "superadmin";

    case "HrManager":
    case "HrAdmin":
      return "hr";

    case "Manager":
      return "manager";

    case "Employee":
      return "employee";

    case "FinanceManager":
      return "finance";

    case "Statisticmanager":
      return "statistics";

    default:
      return null;
  }
}

export const OVERTIME_STATUS = {
  pendingHr: {
    id:
      "11111111-1111-1111-1111-111111111111",
    name:
      "Pending HR approval",
  },

  hrApproved: {
    id: "",
    name:
      "Approved by HR",
  },

  hrRejected: {
    id:
      "22222222-2222-2222-2222-222222222222",
    name:
      "Rejected by HR",
  },

  pendingFinance: {
    id:
      "33333333-3333-3333-3333-333333333333",
    name:
      "Pending finance approval",
  },

  financeApproved: {
    id:
      "44444444-4444-4444-4444-444444444444",
    name:
      "Approved by finance",
  },

  financeRejected: {
    id:
      "55555555-5555-5555-5555-555555555555",
    name:
      "Rejected by finance",
  },
} as const;

export const OVERTIME_STATUS_OPTIONS =
  Object.values(OVERTIME_STATUS)
    .filter((status) => status.id)
    .map((status) => ({
      value: status.id,
      label: status.name,
    }));

export const TICKET_STATUS_OPTIONS = [
  { value: 0, label: "Open" },
  { value: 1, label: "In review" },
  { value: 2, label: "Answered" },
  { value: 3, label: "Closed" },
] as const;

const ROLE_CLAIM_KEYS = [
  "role",
  "roles",
  "http://schemas.microsoft.com/ws/2008/06/identity/claims/role",
];

export function decodeJwtPayload(
  token: string
): Record<string, unknown> | null {
  try {
    const part = token.split(".")[1];

    if (!part) return null;

    const normalized =
      part
        .replace(/-/g, "+")
        .replace(/_/g, "/");

    const padded =
      normalized.padEnd(
        Math.ceil(normalized.length / 4) * 4,
        "="
      );

    const binary = atob(padded);

    const bytes =
      Uint8Array.from(
        binary,
        (char) => char.charCodeAt(0)
      );

    return JSON.parse(
      new TextDecoder().decode(bytes)
    ) as Record<string, unknown>;
  } catch {
    return null;
  }
}

export function getBackendRoleFromToken(
  token: string
): string | null {
  const payload =
    decodeJwtPayload(token);

  if (!payload) return null;

  for (const key of ROLE_CLAIM_KEYS) {
    const value = payload[key];

    if (typeof value === "string") {
      return value;
    }

    if (
      Array.isArray(value) &&
      typeof value[0] === "string"
    ) {
      return value[0];
    }
  }

  return null;
}

export function getThirdDepartmentIdFromToken(
  token: string
): string | null {
  const payload =
    decodeJwtPayload(token);

  if (!payload) return null;

  const value =
    payload["ThirdDepartmentId"] ??
    payload["thirdDepartmentId"];

  return (
    typeof value === "string" &&
    value
      ? value
      : null
  );
}
