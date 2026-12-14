"use client";

import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import PageHeader from "@/components/page-header";
import MainButton from "@/components/button";
import TextField from "@/components/ui/text-field";
import LoadingSpinner from "@/components/ui/loading-spinner";
import Icon from "@/components/ui/icon";
import { useToast } from "@/components/ui/toast";
import { useI18n } from "@/context/language-context";
import { account, type AccountProfile } from "@/libs/api/account";
import { BACKEND_ROLES } from "@/libs/api/backend";
import { clearSession } from "@/libs/auth/session";
import { formatJalali } from "@/libs/utils/jalali";
import { EDUCATION_LEVEL_OPTIONS, EMPLOYMENT_STATUS_OPTIONS, GENDER_OPTIONS, MARITAL_STATUS_OPTIONS,
  OFFICIAL_RANK_OPTIONS, POSITION_LEVEL_OPTIONS, VETERAN_STATUS_OPTIONS, VETERAN_RELATION_OPTIONS, labelFor } from "@/libs/enums/employee-labels";

function Section({ title, children }: { title: string; children: ReactNode }) {
  const { tx } = useI18n();
  return <section className="rounded-3xl border border-gray-200 bg-white p-6 shadow-sm">
    <h2 className="mb-5 flex items-center gap-2 text-base font-black text-gray-800"><span className="h-5 w-1 rounded-full bg-primary" />{tx(title)}</h2>
    {children}
  </section>;
}
function Fields({ items }: { items: [string, ReactNode][] }) {
  const { tx } = useI18n();
  return <dl className="grid gap-x-6 gap-y-5 sm:grid-cols-2">{items.map(([label, value]) => <div key={label}>
    <dt className="mb-1.5 text-xs font-bold text-gray-400">{tx(label)}</dt>
    <dd className="break-words text-sm font-bold leading-6 text-gray-800">{typeof value === "string" ? tx(value) : (value ?? "—")}</dd>
  </div>)}</dl>;
}
const number = (value: number | null | undefined) => (value ?? 0).toLocaleString("en-GB");
const quota = (value: number | null | undefined, unit: string) => value && value > 0 ? `${number(value)} ${unit}` : "No cap";

export default function ProfilePage() {
  const { t } = useI18n();
  const toast = useToast();
  const [profile, setProfile] = useState<AccountProfile | null>(null);
  const [loading, setLoading] = useState(true), [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [passwords, setPasswords] = useState({ currentPassword: "", newPassword: "", confirmPassword: "" });
  const [showPasswords, setShowPasswords] = useState(false), [saving, setSaving] = useState(false);
  const [passwordError, setPasswordError] = useState("");
  const inFlight = useRef(false);
  useEffect(() => {
    let cancelled = false; setLoading(true); setError("");
    account.profile().then(result => { if (!cancelled) setProfile(result); })
      .catch(cause => { if (!cancelled) setError(cause instanceof Error ? cause.message : "Your profile could not be loaded."); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [attempt]);
  const e = profile?.employee;
  const minimum = profile?.passwordMinimumLength ?? 5;
  async function changePassword(event: FormEvent) {
    event.preventDefault(); if (inFlight.current) return;
    if (!passwords.currentPassword || passwords.newPassword.length < minimum || passwords.newPassword.length > 128)
      return setPasswordError(`Enter your current password. The new password must be between ${number(minimum)} and 128 characters.`);
    if (passwords.newPassword !== passwords.confirmPassword) return setPasswordError("The new password and its confirmation do not match.");
    if (passwords.newPassword === passwords.currentPassword) return setPasswordError("The new password must be different from the current password.");
    inFlight.current = true; setSaving(true); setPasswordError("");
    try {
      await account.changePassword(passwords);
      setPasswords({ currentPassword: "", newPassword: "", confirmPassword: "" });
      toast.success("Your password has been changed. Sign in with the new password.");
      clearSession(); window.location.replace("/login?passwordChanged=1");
    } catch (cause) { setPasswordError(cause instanceof Error ? cause.message : "The password could not be changed."); }
    finally { inFlight.current = false; setSaving(false); }
  }
  return <div className="space-y-7">
    <PageHeader title={t("profile.title")} subtitle={t("profile.subtitle")} />
    {loading ? <div className="flex items-center justify-center gap-3 rounded-3xl border border-gray-200 bg-white py-20 text-sm text-gray-500"><LoadingSpinner />{t("profile.loading")}</div>
      : error ? <div role="alert" className="space-y-4 rounded-2xl bg-red-50 p-6 text-red-700"><p>{error}</p><MainButton text="Try again" variant="outline" onClick={() => setAttempt(a => a + 1)} /></div>
      : profile && <>
        <div className="flex flex-wrap items-center gap-5 rounded-3xl border border-primary/15 bg-gradient-to-l from-primary/10 via-white to-white p-7 shadow-sm">
          <div className="flex h-20 w-20 items-center justify-center rounded-3xl bg-white text-3xl font-black text-primary shadow-sm">{(e?.firstName || profile.userName).slice(0, 1)}</div>
          <div className="min-w-0 flex-1"><h2 className="text-xl font-black text-gray-900">{e ? `${e.firstName} ${e.lastName}` : profile.userName}</h2>
            <p className="mt-2 text-sm text-gray-500">{BACKEND_ROLES.find(r => r.value === profile.roleName)?.label || profile.roleName}</p>
            <p className="mt-1 text-xs text-gray-400">{e?.assignedDepartmentName || profile.thirdDepartmentName || profile.subDepartmentName || profile.departmentName || "No unit assigned"}</p>
          </div>
          <a href="#password-settings" className="inline-flex items-center gap-2 rounded-2xl border border-primary/25 bg-white px-5 py-3 text-sm font-bold text-primary hover:bg-primary/5"><Icon name="pen" className="h-4 w-4" />Change password</a>
        </div>
        <div className="grid items-start gap-6 lg:grid-cols-2">
          <Section title="Account"><Fields items={[["Username", profile.userName], ["Role", BACKEND_ROLES.find(r => r.value === profile.roleName)?.label || profile.roleName],
            ["Account phone", profile.phoneNumber || "—"], ["Email", profile.email || "—"], ["Department", profile.departmentName || "—"],
            ["Sub-department", profile.subDepartmentName || "—"], ["Unit", profile.thirdDepartmentName || "—"], ["Signature", profile.hasSignature ? "On file" : "Not on file"]]} /></Section>
          {e ? <>
            <Section title="Personal details"><Fields items={[["First name", e.firstName], ["Last name", e.lastName], ["Employee number", String(e.personalCode)],
              ["Employee reference", <span dir="ltr">{e.nationalCode}</span>], ["Phone", <span dir="ltr">{e.mobile}</span>], ["Date of birth", formatJalali(e.birthDate)],
              ["Gender", labelFor(GENDER_OPTIONS, e.gender)], ["Marital status", labelFor(MARITAL_STATUS_OPTIONS, e.maritalStatus)], ["Children", number(e.childrenCount)],
              ["Record status", e.isActive ? "Active" : "Inactive"]]} /></Section>
            <Section title="Post and place of work"><Fields items={[["Assigned unit", e.assignedDepartmentName || "—"], ["Official unit", e.officialDepartmentName || "—"],
              ["Assigned post", e.assignedPositionName || "—"], ["Official post", e.officialPositionName || "—"], ["Place of work", e.workLocation || "—"], ["Start date", formatJalali(e.hireDate)],
              ["Employment status", labelFor(EMPLOYMENT_STATUS_OPTIONS, e.emolymentStatus)], ["Post level", labelFor(POSITION_LEVEL_OPTIONS, e.positionLevel)]]} /></Section>
            <Section title="Education and personnel settings"><Fields items={[["Education", labelFor(EDUCATION_LEVEL_OPTIONS, e.educationLevel)], ["Official rank", labelFor(OFFICIAL_RANK_OPTIONS, e.officialRank)],
              ["Service recognition", labelFor(VETERAN_STATUS_OPTIONS, e.veteranStatus ?? null)], ["Family relationship", labelFor(VETERAN_RELATION_OPTIONS, e.veteranRelation ?? null)],
              ["Monthly hour cap", quota(e.monthlyOvertimeQuota, "hours")]]} /></Section>
          </> : <Section title="Employee record"><p className="rounded-2xl bg-amber-50 p-4 text-sm leading-7 text-amber-800">{t("profile.unlinked")}</p></Section>}
        </div>
        <p className="text-xs leading-6 text-gray-500">Contact HR if your employee record needs to be corrected.</p>
        <div id="password-settings" className="scroll-mt-8"><Section title="Change password">
          <form onSubmit={changePassword} className="space-y-5">
            <p className="text-sm leading-7 text-gray-500">Enter your current password and choose a new one. After you save, sign in to Meridian again with the new password.</p>
            <div className="grid gap-5 lg:grid-cols-3">{[
              ["currentPassword", "Current password", "current-password"], ["newPassword", "New password", "new-password"], ["confirmPassword", "Confirm new password", "new-password"],
            ].map(([key, label, completion]) => <TextField key={key} name={key} label={label} required type={showPasswords ? "text" : "password"} dir="ltr"
              autoComplete={completion} disabled={saving} value={passwords[key as keyof typeof passwords]} maxLength={key === "currentPassword" ? undefined : 128}
              onChange={event => { setPasswords(p => ({ ...p, [key]: event.target.value })); setPasswordError(""); }} />)}</div>
            <div className="flex flex-wrap items-center justify-between gap-3"><label className="flex items-center gap-2 text-sm text-gray-600"><input type="checkbox" checked={showPasswords} disabled={saving} onChange={event => setShowPasswords(event.target.checked)} />Show passwords</label>
              <p className="text-xs text-gray-400">At least {number(minimum)} characters. The new password and its confirmation must match.</p></div>
            {passwordError && <p role="alert" className="rounded-xl bg-red-50 p-4 text-sm text-red-700">{passwordError}</p>}
            <div className="flex justify-end"><MainButton type="submit" disabled={saving} aria-busy={saving} text={<>{saving && <LoadingSpinner />}{saving ? "Saving password..." : "Save new password"}</>} /></div>
          </form>
        </Section></div>
      </>}
  </div>;
}
