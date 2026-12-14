"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import OtpInput from "@/components/ui/otp-input";
import MainButton from "@/components/button";
import Icon from "@/components/ui/icon";
import AuthSteps from "@/components/auth/auth-steps";
import { useAuth } from "@/context/auth-context";
import { api } from "@/libs/api/services";
import { mapBackendRoleToAppRole } from "@/libs/api/backend";
import { useI18n } from "@/context/language-context";
import { roleHome } from "@/libs/enums/role.enum";

export default function VerifyOtpPage() {
  const { t } = useI18n();
  const router = useRouter();
  const { login, role, isAuthLoaded } = useAuth();
  const [otp, setOtp] = useState("");
  const [issuedCode, setIssuedCode] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const verifyingRef = useRef(false);

  useEffect(() => {
    setIssuedCode(sessionStorage.getItem("pending_login_code") ?? "");
  }, []);

  useEffect(() => {
    if (!isAuthLoaded) return;
    if (role) router.replace(roleHome[role]);
    else if (!sessionStorage.getItem("pending_login_user_id")) router.replace("/login");
  }, [isAuthLoaded, role, router]);

  const handleVerify = async (completedOtp?: string) => {
    if (verifyingRef.current) return;
    const codeToVerify = typeof completedOtp === "string" ? completedOtp : otp;
    if (!/^\d{6}$/.test(codeToVerify)) {
      setError(t("auth.enterCode"));
      return;
    }
    verifyingRef.current = true;
    setError("");
    setLoading(true);
    try {
      const userId = sessionStorage.getItem("pending_login_user_id");
      if (!userId) throw new Error("The sign-in session was not found. Start again.");

      const response = await api.auth.verifyOtp(userId, codeToVerify);
      const appRole = mapBackendRoleToAppRole(response.role);
      if (!appRole) throw new Error("This account's role is not supported.");

      login(
        {
          id: response.userId,
          username: response.userName,
          role: appRole,
          backendRole: response.role,
          thirdDepartmentId: response.thirdDepartmentId ?? null,
        },
        response.token
      );
      sessionStorage.removeItem("pending_login_user_id");
      sessionStorage.removeItem("pending_login_code");
      window.location.replace(roleHome[appRole]);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "That code is not correct.");
    } finally {
      verifyingRef.current = false;
      setLoading(false);
    }
  };

  return (
    <div>
      <AuthSteps current={2} />
      <h1 className="text-2xl font-bold text-gray-900">{t("auth.code")}</h1>
      <p className="mt-2 text-sm leading-7 text-gray-500">{t("auth.codeLead")}</p>

      {issuedCode && (
        <div role="status" className="mt-6 rounded-xl border border-primary-200 bg-primary-50 px-4 py-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-primary-800">{t("auth.received")}</p>
          <p className="mt-1 font-mono text-3xl font-semibold tracking-[0.3em] text-primary-950" dir="ltr">{issuedCode}</p>
          <button
            type="button"
            className="mt-3 text-sm font-semibold text-primary-800 underline-offset-2 hover:underline"
            onClick={() => {
              setOtp(issuedCode);
              void handleVerify(issuedCode);
            }}
          >
            {t("auth.useCode")}
          </button>
        </div>
      )}

      <div className="mt-8 rounded-2xl border border-gray-200 bg-white p-6 shadow-sm sm:p-8">
        {error && (
          <div role="alert" className="mb-6 flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm leading-6 text-red-800">
            <Icon name="x-circle" className="mt-0.5 h-5 w-5 shrink-0" />
            {error}
          </div>
        )}
        <OtpInput
          value={otp}
          onChange={(value) => {
            setOtp(value);
            setError("");
          }}
          onComplete={handleVerify}
          timerSeconds={300}
          disabled={loading}
        />
        <MainButton
          size="xl"
          className="mt-8 w-full"
          onClick={() => { void handleVerify(); }}
          loading={loading}
          disabled={otp.length !== 6}
        >
          {loading ? t("auth.verifying") : t("auth.verify")}
        </MainButton>
      </div>

      <button
        type="button"
        onClick={() => {
          sessionStorage.removeItem("pending_login_user_id");
          sessionStorage.removeItem("pending_login_code");
          router.replace("/login");
        }}
        className="mx-auto mt-6 flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-semibold text-gray-600 transition-colors hover:bg-gray-100 hover:text-gray-900"
      >
        <Icon name="arrow-left" className="h-4 w-4" />
        {t("auth.signIn")}
      </button>
    </div>
  );
}
