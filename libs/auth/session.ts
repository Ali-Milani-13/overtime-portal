
import {
  TOKEN_COOKIE_NAME,
  decodeJwtPayload,
  getBackendRoleFromToken,
  mapBackendRoleToAppRole,
} from "@/libs/api/backend";

import type { AppRole } from "@/libs/enums/role.enum";

export const AUTH_EVENT = "overtime:auth-changed";

const TOKEN_STORAGE_KEY = TOKEN_COOKIE_NAME;
const USER_STORAGE_KEY = "ot_user";

const LEGACY_SESSION_KEY = "overtime.session.v3";
const LEGACY_SESSION_KEY_V2 = "overtime.session.v2";

export interface SessionUser {
  id: string;
  username: string;
  role: AppRole;
  backendRole: string;
  thirdDepartmentId?: string | null;
}

export interface AuthSession {
  version: 3;
  user: SessionUser;
  accessToken: string;
  expiresAt: number;
}

export function tokenExpiry(token: string): number {
  const payload = decodeJwtPayload(token);

  if (!payload || typeof payload.exp !== "number") {
    return 0;
  }

  return payload.exp * 1000;
}

function readStoredUser(): SessionUser | null {
  if (typeof window === "undefined") return null;

  try {
    const raw =
      window.localStorage.getItem(USER_STORAGE_KEY);

    if (!raw) return null;

    const value =
      JSON.parse(raw) as Partial<SessionUser>;

    if (
      typeof value.id !== "string" ||
      !value.id ||
      typeof value.username !== "string" ||
      !value.username ||
      typeof value.role !== "string" ||
      typeof value.backendRole !== "string"
    ) {
      return null;
    }

    return {
      id: value.id,
      username: value.username,
      role: value.role as AppRole,
      backendRole: value.backendRole,
      thirdDepartmentId:
        value.thirdDepartmentId ?? null,
    };
  } catch {
    return null;
  }
}

export function isSessionValid(
  value: unknown
): value is AuthSession {
  if (!value || typeof value !== "object") {
    return false;
  }

  const session = value as AuthSession;

  if (
    session.version !== 3 ||
    typeof session.accessToken !== "string" ||
    !session.accessToken ||
    !session.user?.id ||
    !session.user?.username
  ) {
    return false;
  }

  const expiresAt =
    tokenExpiry(session.accessToken);

  if (
    !Number.isFinite(expiresAt) ||
    expiresAt <= Date.now()
  ) {
    return false;
  }

  const backendRole =
    getBackendRoleFromToken(
      session.accessToken
    );

  const appRole =
    mapBackendRoleToAppRole(
      backendRole
    );

  return (
    appRole !== null &&
    appRole === session.user.role
  );
}

export function readSession(): AuthSession | null {
  if (typeof window === "undefined") return null;

  try {
    const accessToken =
      window.localStorage.getItem(
        TOKEN_STORAGE_KEY
      );

    const user = readStoredUser();

    if (!accessToken || !user) {
      return null;
    }

    const session: AuthSession = {
      version: 3,
      user,
      accessToken,
      expiresAt: tokenExpiry(accessToken),
    };

    if (isSessionValid(session)) {
      return session;
    }

    clearSession();
    return null;
  } catch {
    return null;
  }
}

export function clearSession(
  emit = true
): void {
  if (typeof window === "undefined") return;

  try {
    window.localStorage.removeItem(
      TOKEN_STORAGE_KEY
    );

    window.localStorage.removeItem(
      USER_STORAGE_KEY
    );

    // Remove old keys from previous versions.
    window.localStorage.removeItem(
      "auth_token"
    );

    window.localStorage.removeItem(
      "auth_user"
    );

    window.sessionStorage.removeItem(
      LEGACY_SESSION_KEY
    );

    window.sessionStorage.removeItem(
      LEGACY_SESSION_KEY_V2
    );

    window.sessionStorage.removeItem(
      "pending_login_user_id"
    );

    document.cookie =
      `${TOKEN_COOKIE_NAME}=; path=/; max-age=0; SameSite=Lax`;
  } finally {
    if (emit) {
      window.dispatchEvent(
        new Event(AUTH_EVENT)
      );
    }
  }
}

export function writeSession(
  user: SessionUser,
  accessToken: string
): AuthSession {
  if (typeof window === "undefined") {
    throw new Error(
      "A session can only be stored in the browser."
    );
  }

  const session: AuthSession = {
    version: 3,
    user,
    accessToken,
    expiresAt: tokenExpiry(accessToken),
  };

  if (!isSessionValid(session)) {
    throw new Error(
      "The token has expired or is not valid. Check the system clock."
    );
  }

  try {
    window.localStorage.setItem(
      TOKEN_STORAGE_KEY,
      accessToken
    );

    window.localStorage.setItem(
      USER_STORAGE_KEY,
      JSON.stringify(user)
    );

    // Remove obsolete duplicated session.
    window.sessionStorage.removeItem(
      LEGACY_SESSION_KEY
    );

    window.sessionStorage.removeItem(
      LEGACY_SESSION_KEY_V2
    );

    const maxAge = Math.max(
      1,
      Math.floor(
        (session.expiresAt - Date.now()) /
          1000
      )
    );

    document.cookie =
      `${TOKEN_COOKIE_NAME}=${encodeURIComponent(
        accessToken
      )}; path=/; max-age=${maxAge}; SameSite=Lax`;
  } catch {
    throw new Error(
      "The session could not be stored in the browser. Check the browser storage settings."
    );
  }

  window.dispatchEvent(
    new Event(AUTH_EVENT)
  );

  return session;
}

export function getAccessToken(): string {
  return readSession()?.accessToken ?? "";
}
