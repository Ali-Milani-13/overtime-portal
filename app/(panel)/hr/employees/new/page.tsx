"use client";

import { useRouter } from "next/navigation";
import PageHeader from "@/components/page-header";
import EmployeeForm, { type EmployeeFormPayload } from "@/components/employees/employee-form";
import { useToast } from "@/components/ui/toast";
import { api } from "@/libs/api/services";

export default function NewEmployeePage() {
  const router = useRouter();
  const toast = useToast();

  const handleSubmit = async (payload: EmployeeFormPayload) => {
    try {
      await api.employees.create(payload);
      toast.success("The new employee was saved");
      router.push("/hr/employees");
    } catch (cause) {
      toast.error(cause instanceof Error ? cause.message : "The employee could not be saved");
      throw cause;
    }
  };

  return (
    <div className="flex flex-col gap-8">
      <PageHeader title="Add employee" subtitle="Enter the employee record manually. Dates use the civil calendar." />
      <EmployeeForm submitText="Save employee" onSubmit={handleSubmit} />
    </div>
  );
}
