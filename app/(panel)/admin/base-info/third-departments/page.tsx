import BaseInfoManager from "@/components/admin/base-info-manager";

export default function AdminThirdDepartmentsPage() {
  return (
    <BaseInfoManager
      kind="thirdDepartments"
      title="Organisational units"
      subtitle="Level-three structure — units that managers belong to, and for which overtime is recorded"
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
