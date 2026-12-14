"use client";

import { useEffect, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/context/auth-context";
import AppShell from "@/components/shell/app-shell";
import ManagerDeadlineAlert from "@/components/overtime/deadline-alert";
import { FullPageLoader } from "@/components/ui/loading-spinner";

export default function PanelLayout({ children }: { children: ReactNode }) {
  const router = useRouter();
  const { role, isAuthLoaded } = useAuth();

  useEffect(() => {
    if (isAuthLoaded && !role) router.replace("/login");
  }, [isAuthLoaded, role, router]);

  if (!isAuthLoaded || !role) return <FullPageLoader />;

  return (
    <AppShell>
      {/* The deadline notice stays sticky under the top bar */}
      <div className="contents [&>.sticky]:top-20">
        <ManagerDeadlineAlert />
      </div>
      {children}
    </AppShell>
  );
}
