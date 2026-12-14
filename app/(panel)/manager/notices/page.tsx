"use client";
import { useAuth } from "@/context/auth-context";
import PageHeader from "@/components/page-header";
import NoticeLedger from "@/components/overtime/notice-ledger";
export default function ManagerNoticesPage() {
  const { role } = useAuth();
  if (role !== "manager") return <p role="alert" className="text-sm text-red-800">This section is for unit managers.</p>;
  return <div className="space-y-6">
    <PageHeader title="HR notices" subtitle="Overtime list deadline and your extension history" />
    <NoticeLedger />
  </div>;
}
