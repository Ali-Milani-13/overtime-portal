import BaseInfoManager from "@/components/admin/base-info-manager";

export default function AdminPositionsPage() {
  return (
    <BaseInfoManager
      kind="positions"
      title="Positions"
      subtitle="Assigned and official posts, and the import-template list"
      nameLabel="Position name"
      nameField="positionName"
      level={{ field: "positionLevel", label: "Position level" }}
    />
  );
}
