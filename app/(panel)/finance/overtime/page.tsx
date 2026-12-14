import ApprovalQueue from "@/components/overtime/approval-queue";

export default function FinanceOvertimePage() {
  return (
    <ApprovalQueue
      stage="finance"
      title="Final finance approval"
      subtitle="Review and give final approval to requests sent by HR"
      serverExport
    />
  );
}
