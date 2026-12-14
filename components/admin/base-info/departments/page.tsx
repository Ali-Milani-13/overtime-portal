import BaseInfoManager from "@/components/admin/base-info-manager";

export default function AdminDepartmentsPage() {
  return (
    <BaseInfoManager
      kind="departments"
      title="Departments"
      subtitle="Top-level organisation — the basis for units"
      nameLabel="Department name"
      nameField="departmentName"
    />
  );
}
