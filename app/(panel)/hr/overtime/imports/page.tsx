import ApprovalQueue from "@/components/overtime/approval-queue";

export default function HrOvertimeImportsPage() {
  return (
    <ApprovalQueue
      stage="hr"
      title="Overtime requests"
      subtitle="Review the detail, then approve or reject requests submitted by units"
    />
  );
}
