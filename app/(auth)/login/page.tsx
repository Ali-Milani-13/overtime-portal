"use client";

import { type FormEvent, type KeyboardEvent, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import MainButton from "@/components/button";
import TextField from "@/components/ui/text-field";
import Icon from "@/components/ui/icon";
import AuthSteps from "@/components/auth/auth-steps";
import { useAuth } from "@/context/auth-context";
import { api } from "@/libs/api/services";
import { mapBackendRoleToAppRole } from "@/libs/api/backend";
import { useI18n } from "@/context/language-context";
import { roleHome } from "@/libs/enums/role.enum";

const DEMO_PASSWORD = "DemoUser!234";

const DEMO_ROLES = [
  { id: "statistics", userName: "demo.statistics", label: "auth.demoStatistics", hint: "auth.demoStatisticsHint" },
  { id: "employee", userName: "demo.employee01", label: "auth.demoEmployee", hint: "auth.demoEmployeeHint" },
  { id: "manager", userName: "demo.manager01", label: "auth.demoManager", hint: "auth.demoManagerHint" },
  { id: "hr", userName: "demo.hr.manager", label: "auth.demoHr", hint: "auth.demoHrHint" },
  { id: "finance", userName: "demo.finance", label: "auth.demoFinance", hint: "auth.demoFinanceHint" },
] as const;

export default function LoginPage() {
  const { t } = useI18n();
  const router = useRouter();
  const { login, role, isAuthLoaded } = useAuth();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [capsLock, setCapsLock] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [passwordChanged, setPasswordChanged] = useState(false);
  const [sessionExpired, setSessionExpired] = useState(false);
  const loginInProgress = useRef(false);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    setPasswordChanged(params.get("passwordChanged") === "1");
    setSessionExpired(params.get("expired") === "1");
  }, []);

  useEffect(() => {
    if (isAuthLoaded && role) router.replace(roleHome[role]);
  }, [isAuthLoaded, role, router]);

  async function exploreAs(userName: string) {
    if (loginInProgress.current) return;
    setError("");
    loginInProgress.current = true;
    setLoading(true);
    sessionStorage.removeItem("pending_login_user_id");
    sessionStorage.removeItem("pending_login_code");
    try {
      const response = await api.auth.login(userName, DEMO_PASSWORD);
      if (!response?.userId || !response.verificationCode) {
        throw new Error("The demo account could not be opened.");
      }
      const verified = await api.auth.verifyOtp(response.userId, response.verificationCode);
      const appRole = mapBackendRoleToAppRole(verified.role);
      if (!appRole) throw new Error("This account's role is not supported.");
      login(
        {
          id: verified.userId,
          username: verified.userName,
          role: appRole,
          backendRole: verified.role,
          thirdDepartmentId: verified.thirdDepartmentId ?? null,
        },
        verified.token
      );
      window.location.replace(roleHome[appRole]);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not open the demo role.");
      loginInProgress.current = false;
      setLoading(false);
    }
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (loginInProgress.current) return;
    setError("");
    if (!username.trim() || !password) {
      setError(t("auth.required"));
      return;
    }
    loginInProgress.current = true;
    setLoading(true);
    sessionStorage.removeItem("pending_login_user_id");
    sessionStorage.removeItem("pending_login_code");
    try {
      const response = await api.auth.login(username.trim(), password);
      if (!response || typeof response.userId !== "string" || !response.userId) {
        throw new Error("The server did not return a user id.");
      }
      sessionStorage.setItem("pending_login_user_id", response.userId);
      if (response.verificationCode) {
        sessionStorage.setItem("pending_login_code", response.verificationCode);
      }
      router.replace("/verify-otp");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not sign in.");
    } finally {
      loginInProgress.current = false;
      setLoading(false);
    }
  }

  const detectCapsLock = (event: KeyboardEvent<HTMLInputElement>) =>
    setCapsLock(event.getModifierState("CapsLock"));

  if (isAuthLoaded && role) return null;

  return (
    <div>
      <AuthSteps current={1} />
      <h1 className="text-2xl font-bold text-gray-900">{t("auth.signIn")}</h1>
      <p className="mt-2 text-sm leading-7 text-gray-500">{t("auth.lead")}</p>

      <form onSubmit={handleSubmit} noValidate className="mt-8 space-y-5">
        {passwordChanged && (
          <p role="status" className="flex items-start gap-2.5 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm leading-6 text-emerald-800">
            <Icon name="approve" className="mt-0.5 h-5 w-5 shrink-0" />
            {t("auth.updated")}
          </p>
        )}
        {sessionExpired && !passwordChanged && (
          <p role="status" className="flex items-start gap-2.5 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm leading-6 text-amber-900">
            <Icon name="info" className="mt-0.5 h-5 w-5 shrink-0" />
            {t("auth.expired")}
          </p>
        )}

        <TextField
          id="username"
          name="username"
          label={t("auth.username")}
          autoComplete="username"
          autoFocus
          dir="ltr"
          value={username}
          onChange={(e) => setUsername(e.target.value)}
        />

        <div>
          <TextField
            id="password"
            name="password"
            label={t("auth.password")}
            type={showPassword ? "text" : "password"}
            autoComplete="current-password"
            dir="ltr"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            onKeyUp={detectCapsLock}
            onKeyDown={detectCapsLock}
            onBlur={() => setCapsLock(false)}
            endAdornment={
              <button
                type="button"
                onClick={() => setShowPassword((value) => !value)}
                aria-label={showPassword ? t("auth.hidePassword") : t("auth.showPassword")}
                aria-pressed={showPassword}
                className="grid h-8 w-8 place-items-center rounded-md text-gray-500 transition-colors hover:bg-gray-100 hover:text-gray-800"
              >
                <Icon name={showPassword ? "eye-off" : "eye"} className="h-[18px] w-[18px]" />
              </button>
            }
          />
          {capsLock && (
            <p role="status" className="mt-1.5 flex items-center gap-1.5 text-xs font-medium text-amber-700">
              <Icon name="alert" className="h-4 w-4" />
              {t("auth.caps")}
            </p>
          )}
        </div>

        {error && (
          <div role="alert" className="flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm leading-6 text-red-800">
            <Icon name="x-circle" className="mt-0.5 h-5 w-5 shrink-0" />
            {error}
          </div>
        )}

        <MainButton type="submit" size="xl" className="w-full" loading={loading}>
          {loading ? t("auth.signingIn") : t("auth.continue")}
        </MainButton>
      </form>

      <div className="mt-8 border-t border-gray-200 pt-6">
        <p className="text-sm font-semibold text-gray-900">{t("auth.demoTitle")}</p>
        <p className="mt-1 text-xs leading-5 text-gray-500">{t("auth.demoLead")}</p>
        <div className="mt-4 grid grid-cols-2 gap-2">
          {DEMO_ROLES.map((entry) => (
            <button
              key={entry.id}
              type="button"
              disabled={loading}
              onClick={() => { void exploreAs(entry.userName); }}
              className={`rounded-lg border border-gray-200 bg-white px-3 py-2.5 text-left transition-colors hover:border-primary-300 hover:bg-primary-50 disabled:cursor-not-allowed disabled:opacity-60 ${entry.id === "statistics" ? "col-span-2" : ""}`}
            >
              <span className="block text-sm font-semibold text-gray-900">{t(entry.label)}</span>
              <span className="mt-0.5 block text-xs text-gray-500">{t(entry.hint)}</span>
            </button>
          ))}
        </div>
      </div>

      <p className="mt-6 text-center text-xs leading-6 text-gray-500">
        {t("auth.needAccount")}
      </p>
    </div>
  );
}
