"use client";

import { useEffect, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import AppShell from "@/components/shell/app-shell";
import { useAuth } from "@/context/auth-context";
import { canAccess, roleHome } from "@/libs/enums/role.enum";
import ManagerDeadlineAlert from "@/components/overtime/deadline-alert";
import { FullPageLoader } from "@/components/ui/loading-spinner";

export default function ProtectedLayout({
  children,
}: {
  children: ReactNode;
}) {
  const { role, isAuthLoaded } = useAuth();
  const pathname = usePathname();
  const router = useRouter();

  useEffect(() => {
    if (!isAuthLoaded) return;

    if (!role) {
      router.replace("/login?expired=1");
    } else if (!canAccess(role, pathname)) {
      router.replace(roleHome[role]);
    }
  }, [role, isAuthLoaded, pathname, router]);

  if (!isAuthLoaded) return <FullPageLoader label="Checking your session..." />;

  if (!role || !canAccess(role, pathname)) return null;
  return (
    <AppShell>
      {/* The deadline alert stays sticky under the top bar */}
      <div className="contents [&>.sticky]:top-20">
        <ManagerDeadlineAlert />
      </div>
      {children}
    </AppShell>
  );
}
