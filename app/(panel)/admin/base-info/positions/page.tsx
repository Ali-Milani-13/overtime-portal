import BaseInfoManager from "@/components/admin/base-info-manager";

export default function AdminPositionsPage() {
  return (
    <BaseInfoManager
      kind="positions"
      title="Positions"
      subtitle="Source of assigned and official positions, and of the import-template dropdown"
      nameLabel="Position name"
      nameField="positionName"
      level={{ field: "positionLevel", label: "Position level" }}
    />
  );
}
