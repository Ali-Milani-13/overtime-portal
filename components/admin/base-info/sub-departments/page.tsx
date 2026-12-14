import BaseInfoManager from "@/components/admin/base-info-manager";

export default function AdminSubDepartmentsPage() {
  return (
    <BaseInfoManager
      kind="subDepartments"
      title="Sub-departments"
      subtitle="Level two of the organisation, linked to a department"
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
