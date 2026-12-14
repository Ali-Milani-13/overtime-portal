"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import {
  AUTH_EVENT,
  clearSession,
  readSession,
  writeSession,
  type SessionUser,
} from "@/libs/auth/session";
import type { AppRole } from "@/libs/enums/role.enum";
import { account } from "@/libs/api/account";

export type AuthUser = SessionUser;

interface AuthContextValue {
  user: AuthUser | null;
  fullName: string | null;
  token: string | null;
  role: AppRole | null;
  isAuthLoaded: boolean;
  login: (user: AuthUser, token: string) => void;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used within AuthProvider.");
  return context;
}

export default function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [isAuthLoaded, setIsAuthLoaded] = useState(false);
  const [profileName, setProfileName] = useState<{
    userId: string;
    token: string;
    fullName: string;
  } | null>(null);
  const userId = user?.id;
  const fullName = profileName?.userId === userId && profileName?.token === token
    ? profileName.fullName
    : null;

  const syncFromStorage = useCallback(() => {
    const session = readSession();
    setUser(session?.user ?? null);
    setToken(session?.accessToken ?? null);
    setIsAuthLoaded(true);
  }, []);

  useEffect(() => {
    syncFromStorage();
    window.addEventListener(AUTH_EVENT, syncFromStorage);
    window.addEventListener("storage", syncFromStorage);
    return () => {
      window.removeEventListener(AUTH_EVENT, syncFromStorage);
      window.removeEventListener("storage", syncFromStorage);
    };
  }, [syncFromStorage]);

  useEffect(() => {
    if (!userId || !token) {
      setProfileName(null);
      return;
    }

    let cancelled = false;
    account.profile()
      .then((profile) => {
        if (cancelled || profile.id !== userId) return;
        const name = [profile.employee?.firstName, profile.employee?.lastName]
          .map((part) => part?.trim())
          .filter(Boolean)
          .join(" ");
        setProfileName(name ? { userId, token, fullName: name } : null);
      })
      .catch(() => {
        if (!cancelled) setProfileName(null);
      });

    return () => { cancelled = true; };
  }, [userId, token]);

  const login = useCallback((nextUser: AuthUser, nextToken: string) => {
    const session = writeSession(nextUser, nextToken);
    setUser(session.user);
    setToken(session.accessToken);
    setIsAuthLoaded(true);
  }, []);

  const logout = useCallback(() => {
    clearSession();
    setUser(null);
    setToken(null);
    window.location.replace("/login");
  }, []);

  return (
    <AuthContext.Provider
      value={{ user, fullName, token, role: user?.role ?? null, isAuthLoaded, login, logout }}
    >
      {children}
    </AuthContext.Provider>
  );
}
