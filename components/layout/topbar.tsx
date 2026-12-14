"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { roleHome } from "@/libs/enums/role.enum";
import { usePathname } from "next/navigation";
import { useAuth } from "@/context/auth-context";
import Icon from "@/components/ui/icon";
import NotificationsBell from "@/components/notifications/notifications-bell";
import ThemeToggle from "@/components/theme-toggle";
import LanguageSwitch from "@/components/language-switch";
import { useI18n } from "@/context/language-context";
import { findActiveNav } from "@/components/layout/sidebar";

interface TopbarProps {
  onMenu: () => void;
  menuOpen: boolean;
}

export default function Topbar({ onMenu, menuOpen }: TopbarProps) {
  const pathname = usePathname();
  const { role } = useAuth();
  const { t } = useI18n();
  const active = role ? findActiveNav(role, pathname) : null;
  const [today, setToday] = useState("");

  // Today's date is calculated only on the client to avoid a hydration mismatch
  useEffect(() => {
    setToday(
      new Intl.DateTimeFormat("en-GB", {
        weekday: "long",
        day: "numeric",
        month: "long",
        year: "numeric",
      }).format(new Date())
    );
  }, []);

  return (
    <header className="ui-topbar print-hide sticky top-3 z-30 mx-3 mt-3 flex h-16 items-center gap-3 rounded-2xl border border-white bg-white/90 px-3 sm:mx-6 sm:px-5 lg:top-4 lg:mx-8 lg:mt-4">
      <button
        type="button"
        onClick={onMenu}
        aria-label="Open menu"
        aria-expanded={menuOpen}
        aria-controls="mobile-nav"
        className="ui-icon-button grid h-10 w-10 shrink-0 place-items-center rounded-lg text-gray-600 transition-colors hover:bg-gray-100 hover:text-gray-900 lg:hidden"
      >
        <Icon name="menu" className="h-6 w-6" />
      </button>

      {role && <Link href={roleHome[role]} aria-label="Home" className="ui-icon-button hidden h-9 w-9 shrink-0 items-center justify-center rounded-xl text-primary sm:flex">
        <Icon name="dashboard" className="h-[18px] w-[18px]" />
      </Link>}
      <div className="min-w-0 flex-1">
        {active && (
          <ol className="flex items-center gap-1.5 text-sm" aria-label="Breadcrumb">
            <li className="hidden shrink-0 text-gray-500 sm:block">{t(active.group.label)}</li>
            <li aria-hidden className="hidden text-gray-400 sm:block">
              <Icon name="chevron-left" className="h-4 w-4" />
            </li>
            <li aria-current="page" className="truncate font-semibold text-gray-900">
              {t(active.item.label)}
            </li>
          </ol>
        )}
      </div>

      {today && (
        <span className="ui-date-pill hidden items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium text-gray-600 md:flex">
          <Icon name="calendar" className="h-4 w-4" />
          {today}
        </span>
      )}

      <LanguageSwitch />
      <ThemeToggle />
      {role && role !== "statistics" && <NotificationsBell />}
    </header>
  );
}
