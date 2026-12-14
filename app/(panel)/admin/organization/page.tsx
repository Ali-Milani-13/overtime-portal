"use client";
import { useEffect, useState } from "react";
import MainButton from "@/components/button";
import DataTable from "@/components/data-table";
import PageHeader from "@/components/page-header";
import Modal from "@/components/ui/modal";
import TextField from "@/components/ui/text-field";
import SearchableSelect from "@/components/ui/searchable-select";
import ConfirmDialog from "@/components/ui/confirm-dialog";
import { useToast } from "@/components/ui/toast";
import { fetchApi } from "@/libs/api/client";
import { unwrapPage, type PagedResult } from "@/libs/api/types";
import { Resource } from "@/components/shared/resource";
type Kind = "Departments" | "SubDepartments" | "ThirdDepartments" | "Positions";
interface Row { id: string; name: string; parentId: string; parentName: string }
const config: Record<Kind, { label: string; field: string; parent?: Kind; parentField?: string; parentLabel?: string }> = {
  Departments: { label: "Department", field: "departmentName" },
  SubDepartments: { label: "Sub-department", field: "subDepartmentName", parent: "Departments", parentField: "departmentId", parentLabel: "departmentName" },
  ThirdDepartments: { label: "Unit", field: "thirdDepartmentName", parent: "SubDepartments", parentField: "subDepartmentId", parentLabel: "subDepartmentName" },
  Positions: { label: "Position", field: "positionName" },
};
async function list(kind: Kind): Promise<Row[]> {
  const cfg = config[kind]; const rows = unwrapPage(await fetchApi<PagedResult<Record<string, string>>>(`/${kind}?pageSize=10000`));
  return rows.map(r => ({ id: r.id, name: r[cfg.field], parentId: cfg.parentField ? r[cfg.parentField] : "", parentName: cfg.parentLabel ? r[cfg.parentLabel] : "" }));
}
export default function OrganizationPage() {
  const [kind, setKind] = useState<Kind>("Departments"); const [rows, setRows] = useState<Row[]>([]); const [parents, setParents] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true); const [error, setError] = useState(""); const [editing, setEditing] = useState<Row | null>(null);
  const [open, setOpen] = useState(false); const [name, setName] = useState(""); const [parentId, setParent] = useState("");
  const [deleting, setDeleting] = useState<Row | null>(null); const [busy, setBusy] = useState(false); const toast = useToast(); const cfg = config[kind];
  async function load() { setLoading(true); setError(""); try { const [r,p] = await Promise.all([list(kind), cfg.parent ? list(cfg.parent) : Promise.resolve([])]); setRows(r); setParents(p); } catch(e) { setError(e instanceof Error ? e.message : "Something went wrong."); } finally { setLoading(false); } }
  useEffect(() => { void load(); }, [kind]); // eslint-disable-line react-hooks/exhaustive-deps
  function edit(row: Row | null) { setEditing(row); setName(row?.name || ""); setParent(row?.parentId || ""); setOpen(true); }
  async function save() {
    if (busy) return; if (!name.trim() || (cfg.parent && !parentId)) return toast.error("Enter a name and choose a parent.");
    setBusy(true); try { await fetchApi(`/${kind}${editing ? `/${editing.id}` : ""}`, { method: editing ? "PUT" : "POST", body: JSON.stringify({ [cfg.field]: name.trim(), ...(cfg.parentField ? { [cfg.parentField]: parentId } : {}) }) }); setOpen(false); await load(); toast.success("Saved."); }
    catch(e) { toast.error(e instanceof Error ? e.message : "Something went wrong."); } finally { setBusy(false); }
  }
  async function remove() { if(!deleting || busy)return; setBusy(true); try { await fetchApi(`/${kind}/${deleting.id}`, { method: "DELETE" }); setDeleting(null); await load(); toast.success("Deleted. An administrator can restore it from Recovery."); } catch(e) { toast.error(e instanceof Error ? e.message : "Something went wrong."); } finally { setBusy(false); } }
  return <div className="space-y-6"><PageHeader title="Reference data: organisation and positions" subtitle="Manage departments, sub-departments, units and positions"><MainButton text={`Add ${cfg.label}`} onClick={() => edit(null)} /></PageHeader>
    <div className="flex flex-wrap gap-2">{(Object.keys(config) as Kind[]).map(k => <button key={k} onClick={() => setKind(k)} className={`rounded-xl px-5 py-3 text-sm ${kind === k ? "bg-primary text-white" : "bg-white"}`}>{config[k].label}</button>)}</div>
    <Resource loading={loading} error={error} retry={load}><DataTable data={rows} getRowId={r => r.id} searchKeys={["name", "parentName"]} columns={[{ key:"name",label:cfg.label }, ...(cfg.parent ? [{ key:"parentName",label:"Parent" }] : [])]} rowActions={r => <><MainButton size="sm" text="Edit" variant="outline" onClick={() => edit(r)} /><MainButton size="sm" text="Delete" variant="danger" onClick={() => setDeleting(r)} /></>} /></Resource>
    <Modal open={open} onClose={() => {if(!busy)setOpen(false);}} title={`${editing ? "Edit" : "Add"} ${cfg.label}`} footer={<MainButton text="Save" disabled={busy} onClick={save} />}>
      <div className="space-y-5"><TextField label="Name" value={name} onChange={e=>setName(e.target.value)} />{cfg.parent && <SearchableSelect label="Parent" value={parentId} onChange={value=>setParent(value)} placeholder="Choose" options={parents.map(r=>({value:r.id,label:r.name}))} />}</div>
    </Modal><ConfirmDialog open={!!deleting} onClose={()=>setDeleting(null)} title="Delete reference data" message={`Delete "${deleting?.name}"?`} onConfirm={remove} loading={busy} danger /></div>;
}
