"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import DataTable, { type Column } from "@/components/data-table";
import PageHeader from "@/components/page-header";
import Modal from "@/components/ui/modal";
import ConfirmDialog from "@/components/ui/confirm-dialog";
import MainButton from "@/components/button";
import TextField from "@/components/ui/text-field";
import SelectField from "@/components/ui/select-field";
import PersonnelLookup from "@/components/employees/personnel-lookup";
import { normalizeDigits } from "@/libs/auth/digits";
import SearchableSelect from "@/components/ui/searchable-select";
import { useToast } from "@/components/ui/toast";
import { api } from "@/libs/api/services";
import { BACKEND_ROLES } from "@/libs/api/backend";
import {
  unwrapPage,
  type Department,
  type Employee,
  type SubDepartment,
  type ThirdDepartment,
  type User,
} from "@/libs/api/types";


type FormValues = {
  userName: string;
  password: string;
  email: string;
  phoneNumber: string;
  roleId: string;
  employeeId: string;
  departmentId: string;
  subDepartmentId: string;
  thirdDepartmentId: string;
};

const newForm = (): FormValues => ({
  userName: "", password: "", email: "", phoneNumber: "", roleId: "Manager", employeeId: "",
  departmentId: "", subDepartmentId: "", thirdDepartmentId: "",
});

const organizationLevel = (role: string): "department" | "sub" | "unit" =>
  role === "Employee" ? "sub" : role === "Manager" ? "unit" : "department";

export default function AdminManagersPage() {
  const toast = useToast();
  const [users, setUsers] = useState<User[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [subDepartments, setSubDepartments] = useState<SubDepartment[]>([]);
  const [units, setUnits] = useState<ThirdDepartment[]>([]);
  const [personnel, setPersonnel] = useState<Employee[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<User | null>(null);
  const [form, setForm] = useState<FormValues>(newForm);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const deptById = useMemo(() => new Map(departments.map(d => [d.id, d])), [departments]);
  const subById = useMemo(() => new Map(subDepartments.map(d => [d.id, d])), [subDepartments]);
  const unitById = useMemo(() => new Map(units.map(d => [d.id, d])), [units]);

  async function load() {
    setLoading(true);
    try {
      const [u, d, s, unitsResult] = await Promise.all([
        api.users.getAllPages(),
        api.departments.getAll({ pageSize: 1000 }),
        api.subDepartments.getAll({ pageSize: 1000 }),
        api.thirdDepartments.getAll({ pageSize: 1000 }),
      ]);
      setUsers(unwrapPage(u));
      setDepartments(unwrapPage(d));
      setSubDepartments(unwrapPage(s));
      setUnits(unwrapPage(unitsResult));
    } catch (cause) {
      toast.error(cause instanceof Error ? cause.message : "Could not load the organisation structure");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { void load(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, []);

  const organizationName = (u: User): string =>
    u.roleName === "Employee" ? (u.subDepartmentName || "—") :
    u.roleName === "Manager" ? (u.thirdDepartmentName || "—") :
    (u.departmentName || (u.roleName === "SuperManager" ? "Organisation-wide access" : "—"));

  const columns: Column<User>[] = [
    { key: "userName", label: "Username" },
    { key: "employeeName", label: "Personnel file", render: v => String(v || "—") },
    { key: "roleName", label: "Role", render: v => BACKEND_ROLES.find(r => r.value === v)?.label || String(v) },
    { key: "thirdDepartmentName", label: "Organisation", render: (_v, u) => organizationName(u) },
    { key: "isSign", label: "Digital signature", render: v => v ? "On file" : "Not on file" },
  ];

  const openedEmployee = personnel.find(e => e.id === form.employeeId);
  const employeeSubId = openedEmployee ? unitById.get(openedEmployee.assignedDepartmentId ?? "")?.subDepartmentId : undefined;
  const linkedEmployeeIds = useMemo(() => new Set(users.flatMap(user =>
    user.employeeId && user.id !== editing?.id ? [user.employeeId] : [])), [users, editing?.id]);

  // Department is already the top level in the backend model. Do not duplicate
  // the hierarchy here by matching Persian display names.
  const departmentOptions = departments
    .map(d => ({ value: d.id, label: d.departmentName }))
    .sort((a, b) => a.label.localeCompare(b.label, "fa"));
  const subOptions = subDepartments.map(sub => {
    const parent = deptById.get(sub.departmentId)?.departmentName || "";
    return {
      value: sub.id,
      label: parent && parent !== sub.subDepartmentName ? `${parent} / ${sub.subDepartmentName}` : sub.subDepartmentName,
    };
  }).sort((a, b) => a.label.localeCompare(b.label, "fa"));
  const unitOptions = units.map(unit => {
    const sub = subById.get(unit.subDepartmentId);
    const parent = sub ? deptById.get(sub.departmentId)?.departmentName : "";
    const names = [parent, sub?.subDepartmentName, unit.thirdDepartmentName]
      .filter((name): name is string => !!name)
      .filter((name, i, arr) => i === 0 || name !== arr[i - 1]);
    return { value: unit.id, label: names.join(" / ") };
  }).sort((a, b) => a.label.localeCompare(b.label, "fa"));

  function openAdd() {
    setEditing(null);
    setForm(newForm());
    setErrors({});
    setPersonnel([]);
    setModalOpen(true);
  }
  function openEdit(user: User) {
    setEditing(user);
    setForm({
      userName: user.userName, password: "", email: user.email || "", phoneNumber: user.phoneNumber || "",
      roleId: BACKEND_ROLES.some(r => r.value === user.roleName) ? user.roleName : "Manager",
      employeeId: user.employeeId || "",
      departmentId: user.departmentId || "",
      subDepartmentId: user.subDepartmentId || "",
      thirdDepartmentId: user.thirdDepartmentId || "",
    });
    setErrors({}); setModalOpen(true);
    if (user.employeeId && !personnel.some(e => e.id === user.employeeId)) {
      void api.employees.getById(user.employeeId).then((found: Employee | null) => {
        if (found) setPersonnel(current => [...current.filter(e => e.id !== found.id), found]);
      }).catch(() => toast.error("The current personnel file could not be loaded"));
    }
  }

  async function handleSave() {
    const errs: Record<string, string> = {};
    if (!form.userName.trim()) errs.userName = "Username is required";
    if ((!editing || !!form.password) && form.password.length < 8)
      errs.password = "Password must be at least 8 characters.";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim()))
      errs.email = "Enter a valid email address.";
    const level = organizationLevel(form.roleId);
    if (level === "department" && form.roleId !== "SuperManager" && !form.departmentId)
      errs.departmentId = "Select a department";
    if (level === "unit" && !form.thirdDepartmentId)
      errs.thirdDepartmentId = "Select an organisational unit";
    if (level === "sub") {
      if (!form.employeeId) errs.employeeId = "Select a personnel file first";
      if (!form.subDepartmentId) errs.subDepartmentId = "Select a sub-department";
      if (employeeSubId && form.subDepartmentId && employeeSubId !== form.subDepartmentId)
        errs.subDepartmentId = "The sub-department must match the personnel file";
    }
    setErrors(errs);
    if (Object.keys(errs).length) return;
    setSaving(true);
    try {
      const payload = {
        userName: form.userName.trim(), roleId: form.roleId,
        email: form.email.trim(),
        phoneNumber: form.phoneNumber.trim() || null,
        employeeId: form.employeeId || null,
        departmentId: level === "department" ? form.departmentId || null : null,
        subDepartmentId: level === "sub" ? form.subDepartmentId || null : null,
        thirdDepartmentId: level === "unit" ? form.thirdDepartmentId || null : null,
      };
      if (editing) {
        await api.users.update(editing.id, { ...payload, newPassword: form.password || undefined });
        toast.success("User updated");
      } else {
        await api.users.create({ ...payload, password: form.password });
        toast.success("User created");
      }
      setModalOpen(false);
      await load();
    } catch (cause) {
      toast.error(cause instanceof Error ? cause.message : "Could not save the user");
    } finally { setSaving(false); }
  }

  async function handleDelete() {
    if (!deleteId) return;
    setBusy(true);
    try {
      await api.users.remove(deleteId);
      toast.success("Account deactivated"); setDeleteId(null); await load();
    } catch (cause) {
      toast.error(cause instanceof Error ? cause.message : "Could not deactivate the account");
    } finally { setBusy(false); }
  }

  const level = organizationLevel(form.roleId);
  const chosenUnit = form.thirdDepartmentId ? unitById.get(form.thirdDepartmentId) : undefined;
  const chosenSub = form.subDepartmentId ? subById.get(form.subDepartmentId) : undefined;

  return <div className="flex flex-col gap-8">
    <PageHeader title="Users and roles" subtitle="Employee, unit manager and central roles are created at the matching organisation level">
      <Link href="/admin/managers/quick-add" className="inline-flex items-center rounded-xl bg-primary px-5 py-3 text-sm font-bold text-white hover:bg-primary-700">Quick add (step by step)</Link>
      <MainButton text="Add user" variant="outline" onClick={openAdd} />
    </PageHeader>
    {loading ? <div className="rounded-2xl bg-white p-16 text-center">Loading...</div> :
      <DataTable columns={columns} data={users} getRowId={u => u.id}
        searchKeys={["userName", "employeeName", "roleName", "departmentName", "subDepartmentName", "thirdDepartmentName"]}
        searchPlaceholder="Search by user, role or unit..."
        filters={[{ key: "roleName", label: "Role", options: BACKEND_ROLES.map(r => ({value: r.value, label:r.label})) }]}
        rowActions={u => <div className="flex gap-2">
          {u.employeeId && <Link href={`/hr/employees/${u.employeeId}/edit`}
            className="whitespace-nowrap rounded-2xl border border-primary/30 px-4 py-2 text-sm font-bold text-primary hover:bg-primary/5">Edit file</Link>}
          <MainButton text="Edit" size="sm" variant="outline" onClick={() => openEdit(u)} />
          <MainButton text="Delete" size="sm" variant="danger" onClick={() => setDeleteId(u.id)} />
        </div>} />}
    <Modal open={modalOpen} onClose={() => {if (!saving) setModalOpen(false);}}
      title={editing ? "Edit user" : "Add user"}
      footer={<><MainButton text={saving ? "Saving..." : "Save"} onClick={() => {void handleSave();}} disabled={saving}/>
        <MainButton text="Cancel" variant="outline" disabled={saving} onClick={() => setModalOpen(false)} /></>}>
      <div className="flex flex-col gap-5">
        <TextField label="Username" dir="ltr" required value={form.userName} error={errors.userName}
          onChange={e => setForm(f => ({...f, userName:e.target.value}))} />
        <TextField label={editing ? "New password (optional)" : "Password"} dir="ltr" type="password"
          value={form.password} error={errors.password} placeholder="At least 8 characters"
          onChange={e => setForm(f => ({...f, password:e.target.value}))} />
        <SelectField label="Role" name="userRole" required value={form.roleId}
          onChange={e => setForm(f => ({...f, roleId:e.target.value,
            departmentId:"", subDepartmentId:"", thirdDepartmentId:""}))}
          options={BACKEND_ROLES.map(r => ({value:r.value, label:r.label}))} />
        <PersonnelLookup value={openedEmployee ?? null} linkedEmployeeIds={linkedEmployeeIds} disabled={saving}
          onChange={found => {
            if (found) setPersonnel(current => [...current.filter(person => person.id !== found.id), found]);
            const unit = found?.assignedDepartmentId ? unitById.get(found.assignedDepartmentId) : undefined;
            const sub = unit ? subById.get(unit.subDepartmentId) : undefined;
            setForm(f => ({ ...f, employeeId: found?.id || "", phoneNumber: found?.mobile || "",
              userName: editing ? f.userName : found?.nationalCode || f.userName,
              subDepartmentId: level === "sub" ? sub?.id || "" : f.subDepartmentId,
              thirdDepartmentId: level === "unit" ? unit?.id || "" : f.thirdDepartmentId,
              departmentId: level === "department" && f.roleId !== "SuperManager" ? sub?.departmentId || "" : f.departmentId }));
            setErrors({});
          }} />
        {errors.employeeId && <p role="alert" className="text-sm text-red-700">{errors.employeeId}</p>}
        <TextField label="Work email" dir="ltr" type="email" required autoComplete="email" value={form.email}
          placeholder="name@organisation.eu" error={errors.email}
          onChange={e => setForm(f => ({...f, email: e.target.value}))} />
        <TextField label="Phone (optional)" dir="ltr" value={form.phoneNumber}
          placeholder="+32 470 00 00 00" error={errors.phoneNumber}
          onChange={e => setForm(f => ({...f, phoneNumber: e.target.value}))} />
        {level === "sub" && <>
          <SearchableSelect label="Sub-department (for an employee)" required value={form.subDepartmentId}
            placeholder="Select a sub-department" error={errors.subDepartmentId}
            options={subOptions} onChange={value => setForm(f => ({...f,subDepartmentId:value}))} />
          {chosenSub && <p className="text-xs text-gray-500">Parent department: {deptById.get(chosenSub.departmentId)?.departmentName || "—"}</p>}
        </>}
        {level === "unit" && <>
          <SearchableSelect label="Organisational unit (for a unit manager)" required value={form.thirdDepartmentId}
            placeholder="Select a unit" error={errors.thirdDepartmentId}
            options={unitOptions} onChange={value => setForm(f => ({...f,thirdDepartmentId:value}))} />
          {chosenUnit && <p className="text-xs text-gray-500">Sub-department: {subById.get(chosenUnit.subDepartmentId)?.subDepartmentName || "—"}</p>}
        </>}
        {level === "department" && <SearchableSelect
          label="Department (for central roles)" required={form.roleId !== "SuperManager"}
          placeholder={form.roleId === "SuperManager" ? "No unit — organisation-wide access" : "Select a department"}
          value={form.departmentId} error={errors.departmentId} options={departmentOptions}
          onChange={value => setForm(f => ({...f,departmentId:value}))} />}
        <p className="text-xs leading-6 text-gray-500">
          An employee account must be linked to a personnel file held by HR. A unit manager selects only a level-three unit.
          Central roles sit on a top-level department, and the system administrator may have organisation-wide access.
        </p>
      </div>
    </Modal>
    <ConfirmDialog open={deleteId !== null} onClose={() => setDeleteId(null)}
      onConfirm={() => {void handleDelete();}} loading={busy} danger title="Deactivate account"
      message={`Deactivate the account “${users.find(u => u.id === deleteId)?.userName || ""}”?`} />
  </div>;
}
