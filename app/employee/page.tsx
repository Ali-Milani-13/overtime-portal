"use client";
import { useState } from "react";
import PageHeader from "@/components/page-header";
import MainButton from "@/components/button";
import DataTable from "@/components/data-table";
import StatusBadge from "@/components/ui/status-badge";
import { Resource, useResource, dateFa, num, exportRows } from "@/components/shared/resource";
import type { MyProfile, PersonalOvertime } from "@/libs/api/portal";
import { useToast } from "@/components/ui/toast";
export default function EmployeePage() {
  const profile = useResource<MyProfile>("/portal/me"); const overtime = useResource<PersonalOvertime[]>("/portal/my-overtime");
  const [exporting, setExporting] = useState(false); const toast = useToast(); const emp = profile.data?.employee;
  async function download() { setExporting(true); try { await exportRows((overtime.data || []).map(r => ({ "Date": dateFa(r.overtimeDate), "Hours": r.overTimeHours, "Status": r.status, "Description": r.description })), "my-overtime.xlsx"); } catch { toast.error("Export failed."); } finally { setExporting(false); } }
  return <div className="space-y-7"><PageHeader title="Personal portal" subtitle="Your personnel details and overtime history"></PageHeader>
    <Resource {...profile} retry={profile.refresh}>{emp ? <div className="grid gap-5 rounded-2xl bg-white p-6 sm:grid-cols-3">
      {[["Name", `${emp.firstName} ${emp.lastName}`], ["Employee number", emp.personalCode], ["Unit", emp.assignedDepartmentName], ["Position", emp.assignedPositionName], ["Phone", emp.mobile], ["Monthly cap", `${emp.monthlyOvertimeQuota} hours`]].map(([k,v]) => <div key={k}><p className="mb-2 text-sm text-gray-500">{k}</p><b>{v}</b></div>)}
    </div> : <p className="rounded-xl bg-amber-50 p-5">Your account is not linked to an employee record. Ask an administrator to link the record to your account.</p>}</Resource>
    <div className="flex flex-wrap items-center justify-between gap-4"><h2 className="text-xl font-bold">Overtime history</h2><MainButton text="Export to Excel" onClick={download} disabled={exporting || !overtime.data?.length} /></div>
    <Resource {...overtime} retry={overtime.refresh}><DataTable data={overtime.data || []} getRowId={r => r.id} searchKeys={["description", "status"]} columns={[
      { key: "overtimeDate", label: "Date", render: v => dateFa(String(v)) }, { key: "overTimeHours", label: "Hours", isFormattedNumber: true },
      { key: "description", label: "Description" }, { key: "status", label: "Status", render: v => <StatusBadge status={String(v)} /> }
    ]} /></Resource></div>;
}
