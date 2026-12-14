"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import PageHeader from "@/components/page-header";
import EmployeeForm, { type EmployeeFormPayload } from "@/components/employees/employee-form";
import { useToast } from "@/components/ui/toast";
import { api } from "@/libs/api/services";
import type { Employee } from "@/libs/api/types";

export default function EditEmployeePage() {
  const params = useParams();
  const router = useRouter();
  const toast = useToast();
  const id = String(params?.id ?? "");
  const [employee, setEmployee] = useState<Employee | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!id) return;
    let cancelled = false;
    api.employees
      .getById(id)
      .then((result) => {
        if (cancelled) return;
        setEmployee(result ?? null);
        setLoading(false);
      })
      .catch((cause: Error) => {
        if (!cancelled) toast.error(cause.message || "Could not load the employee.");
        setLoading(false);
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  const handleSubmit = async (payload: EmployeeFormPayload) => {
    try {
      await api.employees.update(id, payload);
      toast.success("Changes saved.");
      router.push("/hr/employees");
    } catch (cause) {
      toast.error(cause instanceof Error ? cause.message : "Could not save the changes.");
      throw cause;
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center rounded-2xl border border-gray-200 bg-white py-24 text-sm text-gray-500">
        Loading...
      </div>
    );
  }

  if (!employee) {
    return (
      <div className="flex flex-col items-center gap-4 rounded-2xl border border-gray-200 bg-white py-24 text-center">
        <p className="font-bold text-gray-900">Employee not found</p>
        <p className="text-sm text-gray-500">That identifier does not exist.</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        title={`Edit: ${employee.firstName} ${employee.lastName}`}
        subtitle="Update the employee record"
      />
      <EmployeeForm initialData={employee} submitText="Save changes" onSubmit={handleSubmit} />
    </div>
  );
}
