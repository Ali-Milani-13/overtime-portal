"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import PageHeader from "@/components/page-header";
import MainButton from "@/components/button";
import TextField from "@/components/ui/text-field";
import SelectField from "@/components/ui/select-field";
import SearchableSelect from "@/components/ui/searchable-select";
import EmployeeForm, { type EmployeeFormPayload } from "@/components/employees/employee-form";
import PersonnelLookup from "@/components/employees/personnel-lookup";
import { api } from "@/libs/api/services";
import { BACKEND_ROLES } from "@/libs/api/backend";
import { unwrapPage, type Department, type Employee, type SubDepartment, type ThirdDepartment } from "@/libs/api/types";
import { useToast } from "@/components/ui/toast";

const STEPS = ["Personal details", "Job details", "Account and access", "Review and save"];

export default function QuickAddUserPage() {
  const toast = useToast();
  const [step, setStep] = useState(0);
  const [mode, setMode] = useState<"new" | "existing">("new");
  const [person, setPerson] = useState<Employee | null>(null);
  const [draft, setDraft] = useState<EmployeeFormPayload | null>(null);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [subs, setSubs] = useState<SubDepartment[]>([]);
  const [units, setUnits] = useState<ThirdDepartment[]>([]);
  const [linked, setLinked] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState("");
  const [created, setCreated] = useState(false);
  const savingRef = useRef(false);
  const [account, setAccount] = useState({ userName: "", password: "", confirm: "", email: "", roleId: "Employee", organizationId: "" });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const activePerson = mode === "new" ? draft : person;
  const unitById = useMemo(() => new Map(units.map(unit => [unit.id, unit])), [units]);
  const subById = useMemo(() => new Map(subs.map(sub => [sub.id, sub])), [subs]);
  const departmentById = useMemo(() => new Map(departments.map(department => [department.id, department])), [departments]);
  const employeeSub = activePerson?.assignedDepartmentId ? unitById.get(activePerson.assignedDepartmentId)?.subDepartmentId : undefined;
  const roleLevel = account.roleId === "Employee" ? "sub" : account.roleId === "Manager" ? "unit" : "department";
  const organizationOptions = roleLevel === "sub"
    ? subs.filter(sub => !employeeSub || sub.id === employeeSub).map(sub => ({ value: sub.id, label: `${departmentById.get(sub.departmentId)?.departmentName || ""} / ${sub.subDepartmentName}` }))
    : roleLevel === "unit"
      ? units.map(unit => {
          const sub = subById.get(unit.subDepartmentId);
          return { value: unit.id, label: [sub && departmentById.get(sub.departmentId)?.departmentName, sub?.subDepartmentName, unit.thirdDepartmentName].filter(Boolean).join(" / ") };
        })
      : departments.map(department => ({ value: department.id, label: department.departmentName }));

  useEffect(() => {
    let cancelled = false;
    setLoading(true); setLoadError("");
    Promise.all([api.users.getAllPages(), api.departments.getAll({ pageSize: 2000 }),
      api.subDepartments.getAll({ pageSize: 2000 }), api.thirdDepartments.getAll({ pageSize: 2000 })])
      .then(([users, d, s, u]) => {
        if (cancelled) return;
        setLinked(new Set(users.flatMap(user => user.employeeId ? [user.employeeId] : [])));
        setDepartments(unwrapPage(d)); setSubs(unwrapPage(s)); setUnits(unwrapPage(u));
      }).catch(cause => { if (!cancelled) setLoadError(cause instanceof Error ? cause.message : "Could not load reference data."); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [attempt]);

  useEffect(() => {
    if (!activePerson) return;
    setAccount(current => ({ ...current,
      userName: current.userName || activePerson.nationalCode,
      organizationId: current.roleId === "Employee" ? employeeSub || "" : current.organizationId,
    }));
  }, [activePerson, employeeSub]);

  useEffect(() => {
    if (created) return;
    const warn = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = ""; };
    if (step > 0 || person || draft) window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [step, person, draft, created]);

  function review() {
    const next: Record<string, string> = {};
    if (!account.userName.trim()) next.userName = "Username is required.";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(account.email.trim())) next.email = "Enter a valid email address.";
    if (account.password.length < 8 || !/[A-Z]/.test(account.password) || !/[a-z]/.test(account.password) || !/\d/.test(account.password))
      next.password = "Password must be at least 8 characters and include upper case, lower case, and a digit.";
    if (account.password !== account.confirm) next.confirm = "The passwords do not match.";
    if (account.roleId !== "SuperManager" && !account.organizationId) next.organizationId = "Select an organisational placement.";
    if (account.roleId === "Employee" && !employeeSub) next.organizationId = "For the employee role, set the assigned unit on the personnel record.";
    if (account.roleId === "Employee" && account.organizationId !== employeeSub) next.organizationId = "The sub-department must match the personnel record.";
    if (account.organizationId && !organizationOptions.some(option => option.value === account.organizationId)) next.organizationId = "Select a valid organisational placement.";
    setErrors(next);
    if (!Object.keys(next).length) { setSaveError(""); setStep(3); }
  }

  async function save() {
    if (savingRef.current || !activePerson || loading || loadError) return;
    savingRef.current = true; setSaving(true); setSaveError("");
    try {
      await api.users.quickCreate({
        userName: account.userName.trim(),
        email: account.email.trim(),
        password: account.password,
        roleId: account.roleId,
        employeeId: mode === "existing" ? person?.id : null,
        newEmployee: mode === "new" ? draft : null,
        departmentId: roleLevel === "department" ? account.organizationId || null : null,
        subDepartmentId: roleLevel === "sub" ? account.organizationId : null,
        thirdDepartmentId: roleLevel === "unit" ? account.organizationId : null,
      });
      setCreated(true); setAccount(current => ({ ...current, password: "", confirm: "" }));
      toast.success("The personnel record and user account were saved.");
    } catch (cause) { setSaveError(cause instanceof Error ? cause.message : "Could not save. The details you entered have been kept."); }
    finally { savingRef.current = false; setSaving(false); }
  }

  if (created) return <div className="mx-auto max-w-3xl rounded-2xl border border-emerald-200 bg-white p-8 text-center">
    <h1 className="text-2xl font-bold text-emerald-800">User account created</h1>
    <p className="mt-4 leading-8">{activePerson?.firstName} {activePerson?.lastName} was saved with username <bdi className="font-bold">{account.userName}</bdi> and role {BACKEND_ROLES.find(role => role.value === account.roleId)?.label}.</p>
    <p className="mt-2 text-sm text-gray-500">The sign-in code is shown in the browser. It is not sent by text message.</p>
    <div className="mt-6 flex justify-center gap-3"><Link href="/admin/managers" className="rounded-xl bg-primary px-5 py-3 text-sm font-bold text-white">User list</Link>
      <MainButton text="Add another person" variant="outline" onClick={() => window.location.reload()} /></div>
  </div>;

  return <div className="mx-auto flex w-full max-w-6xl flex-col gap-6">
    <PageHeader title="Quick add user" subtitle="Personnel record, job details and user account in one flow">
      <Link href="/admin/managers" className="text-sm font-bold text-primary underline">Back to users</Link>
    </PageHeader>
    <ol aria-label="Steps to add a user" className="ui-wizard-steps grid grid-cols-2 gap-3 sm:grid-cols-4">
      {STEPS.map((label, index) => <li key={label} aria-current={step === index ? "step" : undefined}
        className={`flex items-center gap-3 rounded-xl border p-4 text-sm ${step === index ? "border-primary bg-primary/5 font-bold text-primary" : index < step ? "border-primary/20 bg-white text-gray-700" : "border-gray-200 bg-white text-gray-500"}`}>
        <span className={`grid h-7 w-7 shrink-0 place-items-center rounded-full ${index <= step ? "bg-primary text-white" : "bg-gray-100"}`}>{(index + 1).toLocaleString("en-GB")}</span>{label}
      </li>)}
    </ol>
    {loadError && <p role="alert" className="rounded-xl bg-red-50 p-4 text-sm text-red-700">{loadError}
      <button type="button" className="mr-3 font-bold underline" onClick={() => setAttempt(v => v + 1)}>Try again</button></p>}
{!loading && !loadError && units.length === 0 && <p className="rounded-xl bg-amber-50 p-4 text-sm leading-7 text-amber-800">Before a new record can be added, define units and positions under <Link href="/admin/base-info" className="font-bold underline">reference data</Link>.</p>}
    {step === 0 && <section className="space-y-5 rounded-2xl border border-gray-200 bg-white p-6">
      <fieldset className="flex flex-wrap gap-5"><legend className="mb-3 font-bold">Personnel record</legend>
        {([ ["new", "Create a new record"], ["existing", "Choose an existing record"] ] as const).map(([key, label]) => <label key={key} className="flex cursor-pointer items-center gap-2 text-sm">
          <input type="radio" name="personnel-mode" value={key} checked={mode === key} onChange={() => { setMode(key); setErrors({}); }} />{label}</label>)}
      </fieldset>
      {mode === "existing" && <><PersonnelLookup value={person} onChange={employee => {
          setPerson(employee);
          setAccount(current => ({ ...current, userName: employee?.nationalCode || "", organizationId: "" }));
          setErrors({});
        }} linkedEmployeeIds={linked} disabled={loading || !!loadError} />
        <div className="flex justify-end"><MainButton text="Continue: account and access" disabled={!person || loading || !!loadError} onClick={() => setStep(2)} /></div></>}
    </section>}
    <div hidden={mode !== "new" || step > 1}>
      <EmployeeForm wizardStep={step === 0 ? 0 : 1} onWizardStepChange={setStep} submitText="Continue: account and access"
        onSubmit={async payload => { setDraft(payload); setStep(2); }} />
    </div>
    {step === 2 && <form noValidate className="space-y-5 rounded-2xl border border-gray-200 bg-white p-6" onSubmit={event => { event.preventDefault(); review(); }}>
      <h2 className="ui-section-heading font-bold">Account and access for {activePerson?.firstName} {activePerson?.lastName}</h2>
      <div className="grid gap-5 md:grid-cols-2">
        <TextField name="quick-user-name" label="Username" required dir="ltr" autoComplete="off" value={account.userName} error={errors.userName} onChange={event => setAccount(a => ({ ...a, userName: event.target.value }))} />
        <TextField name="quick-email" label="Work email" required type="email" dir="ltr" autoComplete="email" value={account.email} error={errors.email} placeholder="name@organisation.eu" onChange={event => setAccount(a => ({ ...a, email: event.target.value }))} />
        <TextField name="quick-password" label="Password" required type="password" autoComplete="new-password" dir="ltr" value={account.password} error={errors.password} onChange={event => setAccount(a => ({ ...a, password: event.target.value }))} />
        <TextField name="quick-confirm" label="Confirm password" required type="password" autoComplete="new-password" dir="ltr" value={account.confirm} error={errors.confirm} onChange={event => setAccount(a => ({ ...a, confirm: event.target.value }))} />
        <SelectField name="quick-role" label="Role" required value={account.roleId} options={BACKEND_ROLES.map(role => ({ value: role.value, label: role.label }))}
          onChange={event => { const roleId = event.target.value; setAccount(a => ({ ...a, roleId, organizationId: roleId === "Employee" ? employeeSub || "" : roleId === "Manager" ? activePerson?.assignedDepartmentId || "" : "" })); setErrors({}); }} />
        <SearchableSelect name="quick-organization" label={roleLevel === "sub" ? "Sub-department" : roleLevel === "unit" ? "Manager's organisational unit" : "Department"} required={account.roleId !== "SuperManager"}
          placeholder={account.roleId === "SuperManager" ? "Organisation-wide access" : "Select"} value={account.organizationId} options={organizationOptions} error={errors.organizationId}
          onChange={value => setAccount(a => ({ ...a, organizationId: value }))} />
      </div>
      <div className="flex justify-end gap-3"><MainButton type="button" text="Previous step" variant="outline" onClick={() => setStep(mode === "new" ? 1 : 0)} />
        <MainButton type="submit" text="Review details" disabled={loading || !!loadError} /></div>
    </form>}
    {step === 3 && activePerson && <section className="space-y-6 rounded-2xl border border-gray-200 bg-white p-6">
      <h2 className="ui-section-heading font-bold">Review before saving</h2>
      <dl className="grid gap-5 text-sm sm:grid-cols-2">
        {[["Full name", `${activePerson.firstName} ${activePerson.lastName}`], ["Employee number", String(activePerson.personalCode)],
          ["Employee reference", activePerson.nationalCode], ["Work email", account.email], ["Username", account.userName],
          ["Role", BACKEND_ROLES.find(role => role.value === account.roleId)?.label],
          ["Access placement", organizationOptions.find(option => option.value === account.organizationId)?.label || "Organisation-wide access"],
          ["Record", mode === "new" ? "A new record is created with the account" : "The account is linked to the selected record"],
          ["Assigned unit", unitById.get(activePerson.assignedDepartmentId || "")?.thirdDepartmentName || "Not set"],
          ["Official unit", unitById.get(activePerson.officialDepartmentId)?.thirdDepartmentName || "—"]].map(([label, value]) => <div key={label}><dt className="text-gray-500">{label}</dt><dd className="mt-1 font-bold"><bdi>{value || "—"}</bdi></dd></div>)}
      </dl>
      <p className="rounded-xl bg-gray-50 p-4 text-sm leading-7">Saving stores the record and the account together. If something goes wrong, what you entered stays on the form so you can correct it.</p>
      {saveError && <p role="alert" className="rounded-xl bg-red-50 p-4 text-sm text-red-700">{saveError}</p>}
      <div className="flex justify-end gap-3"><MainButton text="Edit details" variant="outline" disabled={saving} onClick={() => setStep(2)} />
        <MainButton text="Save record and account" loading={saving} disabled={loading || !!loadError} onClick={() => { void save(); }} /></div>
    </section>}
  </div>;
}
