import BaseInfoManager from "@/components/admin/base-info-manager";

export default function AdminSubDepartmentsPage() {
  return (
    <BaseInfoManager
      kind="subDepartments"
      title="Sub-departments"
      subtitle="Second-level organisation structure, linked to a department"
      nameLabel="Sub-department name"
      nameField="subDepartmentName"
      parent={{
        kind: "departments",
        field: "departmentId",
        label: "Department",
        nameField: "departmentName",
      }}
    />
  );
}
