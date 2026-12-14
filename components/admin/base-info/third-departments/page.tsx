import BaseInfoManager from "@/components/admin/base-info-manager";

export default function AdminThirdDepartmentsPage() {
  return (
    <BaseInfoManager
      kind="thirdDepartments"
      title="Organisational units"
      subtitle="Level three — units that managers belong to and that overtime is recorded against"
      nameLabel="Unit name"
      nameField="thirdDepartmentName"
      parent={{
        kind: "subDepartments",
        field: "subDepartmentId",
        label: "Sub-department",
        nameField: "subDepartmentName",
      }}
    />
  );
}
