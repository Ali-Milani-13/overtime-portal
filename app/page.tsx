"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/context/auth-context";
import { roleHome } from "@/libs/enums/role.enum";
import { FullPageLoader } from "@/components/ui/loading-spinner";

export default function RootPage() {
  const router = useRouter();
  const { role, isAuthLoaded } = useAuth();

  useEffect(() => {
    if (!isAuthLoaded) return;
    router.replace(role ? roleHome[role] : "/login");
  }, [isAuthLoaded, role, router]);

  return <FullPageLoader label="Redirecting..." />;
}
