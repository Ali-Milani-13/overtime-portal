"use client";

import {
  useEffect,
} from "react";

import {
  useRouter,
} from "next/navigation";

import {
  useAuth,
} from "@/context/auth-context";

import type {
  AppRole,
} from "@/libs/enums/role.enum";

const archiveHome:
  Record<AppRole, string> = {
    superadmin:
      "/admin/archive",

    hr:
      "/hr/overtime/archive",

    manager:
      "/manager/overtime",

    finance:
      "/finance/archive",

    statistics:
      "/statistics/employees",

    employee:
      "/employee",
  };

export default function ArchiveRedirectPage() {
  const router =
    useRouter();

  const {
    role,
    isAuthLoaded,
  } = useAuth();

  useEffect(() => {
    if (!isAuthLoaded) {
      return;
    }

    if (!role) {
      router.replace(
        "/login"
      );

      return;
    }

    router.replace(
      archiveHome[role]
    );
  }, [
    role,
    isAuthLoaded,
    router,
  ]);

  return (
    <div className="p-12 text-center text-sm text-gray-500">
      Redirecting...
    </div>
  );
}
