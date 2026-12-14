"use client";

import { useEffect, useRef } from "react";
import BrandLogo from "@/components/brand-logo";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAuth } from "@/context/auth-context";
import { type AppRole } from "@/libs/enums/role.enum";
import Icon, { type IconName } from "@/components/ui/icon";
import { useI18n } from "@/context/language-context";

export interface NavItem {
  href: string;
  label: string;
  icon: IconName;
}

export interface NavGroup {
  label: string;
  items: NavItem[];
}

// R1/R2.1 — Role-based menu; there is deliberately no standalone "Add employee" link.
// (The add action lives on the employee list.)
const NAV_GROUPS: Record<AppRole, NavGroup[]> = {
  superadmin: [
    {
      label: "nav.overview",
      items: [
        { href: "/admin/dashboard", label: "nav.dashboard", icon: "dashboard" },
        { href: "/hr/dashboard", label: "nav.hrDashboard", icon: "dashboard" },
        { href: "/finance/dashboard", label: "nav.financeDashboard", icon: "dashboard" },
        { href: "/statistics/dashboard", label: "nav.statisticsDashboard", icon: "chart" },
      ],
    },
    {
      label: "nav.overtime",
      items: [
        { href: "/manager/overtime", label: "nav.submitUnit", icon: "clock" },
        { href: "/hr/overtime/imports", label: "nav.hrApproval", icon: "approve" },
        { href: "/finance/overtime", label: "nav.financeApproval", icon: "money" },
        { href: "/hr/overtime-levels", label: "nav.levels", icon: "sliders" },
        { href: "/hr/overtime-overview", label: "nav.titles", icon: "chart" },
        { href: "/hr/overtime-notices", label: "nav.notices", icon: "bell" },
        { href: "/admin/archive", label: "nav.archive", icon: "archive" },
      ],
    },
    {
      label: "nav.personnel",
      items: [
        { href: "/hr/employees", label: "nav.records", icon: "users" },
        { href: "/statistics/employees", label: "nav.stats", icon: "chart" },
        { href: "/employee", label: "nav.portal", icon: "user" },
      ],
    },
    {
      label: "nav.administration",
      items: [
        { href: "/admin/base-info", label: "nav.reference", icon: "database" },
        { href: "/admin/managers", label: "nav.users", icon: "users" },
        { href: "/admin/signatures", label: "nav.signatures", icon: "pen" },
        { href: "/admin/login-logs", label: "nav.signInLog", icon: "shield" },
      ],
    },
  ],
  hr: [
    {
      label: "nav.overview",
      items: [{ href: "/hr/dashboard", label: "nav.dashboard", icon: "dashboard" }],
    },
    {
      label: "nav.personnel",
      items: [
        { href: "/hr/employees", label: "nav.manageEmployees", icon: "users" },
        { href: "/hr/overtime-levels", label: "nav.levels", icon: "sliders" },
        { href: "/hr/overtime-overview", label: "nav.titles", icon: "chart" },
      ],
    },
    {
      label: "nav.overtime",
      items: [
        { href: "/hr/overtime/imports", label: "nav.approve", icon: "approve" },
        { href: "/hr/overtime-notices", label: "nav.notices", icon: "bell" },
        { href: "/hr/overtime/archive", label: "nav.archive", icon: "archive" },
      ],
    },
  ],
  manager: [
    {
      label: "nav.overview",
      items: [{ href: "/manager/dashboard", label: "nav.dashboard", icon: "dashboard" }],
    },
    {
      label: "nav.overtime",
      items: [
        { href: "/manager/overtime", label: "nav.submit", icon: "clock" },
        { href: "/manager/notices", label: "nav.hrNotices", icon: "bell" },
        { href: "/manager/signature", label: "nav.mySignature", icon: "pen" },
      ],
    },
  ],
  finance: [
    {
      label: "nav.overview",
      items: [{ href: "/finance/dashboard", label: "nav.dashboard", icon: "dashboard" }],
    },
    {
      label: "nav.overtime",
      items: [
        { href: "/finance/overtime", label: "nav.financeApproval", icon: "money" },
        { href: "/finance/archive", label: "nav.archive", icon: "archive" },
      ],
    },
  ],
  statistics: [
    {
      label: "nav.overview",
      items: [
        { href: "/statistics/dashboard", label: "nav.dashboard", icon: "dashboard" },
        { href: "/statistics/employees", label: "nav.stats", icon: "chart" },
      ],
    },
  ],
  employee: [
    {
      label: "nav.personnel",
      items: [{ href: "/employee", label: "nav.portal", icon: "user" }],
    },
  ],
};

/** Navigation groups for each role, including account and support. */
export function navGroupsFor(role: AppRole): NavGroup[] {
  const account: NavItem[] = [{ href: "/profile", label: "nav.profile", icon: "user" }];
  if (role !== "statistics") {
    account.push({ href: "/notifications", label: "nav.tickets", icon: "support" });
  }
  return [...NAV_GROUPS[role], { label: "nav.account", items: account }];
}

const matches = (pathname: string, href: string) =>
  pathname === href || pathname.startsWith(`${href}/`);

/** Longest matching navigation link for the current path; only one item is active. */
export function findActiveNav(
  role: AppRole,
  pathname: string
): { group: NavGroup; item: NavItem } | null {
  let best: { group: NavGroup; item: NavItem } | null = null;
  for (const group of navGroupsFor(role)) {
    for (const item of group.items) {
      if (matches(pathname, item.href) && (!best || item.href.length > best.item.href.length)) {
        best = { group, item };
      }
    }
  }
  return best;
}

function SidebarContent({ role }: { role: AppRole }) {
  const { t } = useI18n();
  const pathname = usePathname();
  const { user, fullName, logout } = useAuth();
  const groups = navGroupsFor(role);
  const activeHref = findActiveNav(role, pathname)?.item.href;
  const displayName = fullName || user?.username || "";

  return (
    <>
      <div className="ui-sidebar-brand flex h-[4.5rem] shrink-0 items-center gap-3 border-b border-white/10 px-5">
        <span className="ui-brand-mark grid h-10 w-10 shrink-0 place-items-center">
          <BrandLogo size={40} />
        </span>
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-white">Meridian</p>
          <p className="truncate text-xs text-white/60">{t(`role.${role}`)}</p>
        </div>
      </div>

      <nav
        aria-label={t("common.menu")}
        className="ui-sidebar-nav flex-1 overflow-y-auto px-3 py-4 [scrollbar-color:rgb(255_255_255/0.2)_transparent]"
      >
        {groups.map((group) => (
          <div key={group.label} className="mb-5 last:mb-0">
            <p className="mb-1.5 px-3 text-xs font-medium text-white/55">{t(group.label)}</p>
            <ul className="space-y-0.5">
              {group.items.map((item) => {
                const active = item.href === activeHref;
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      aria-current={active ? "page" : undefined}
                      className={`ui-nav-link relative flex min-h-10 items-center gap-3 rounded-xl px-3 py-2 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-300 ${
                        active
                          ? "bg-white/10 font-semibold text-white before:absolute before:bottom-2 before:start-0 before:top-2 before:w-[3px] before:rounded-full before:bg-primary-300"
                          : "text-white/70 hover:bg-white/[0.06] hover:text-white"
                      }`}
                    >
                      <Icon name={item.icon} className="h-[18px] w-[18px] shrink-0" />
                      <span className="min-w-0 truncate">{t(item.label)}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      {user && (
        <div className="ui-sidebar-account shrink-0 border-t border-white/10 p-3">
          <div className="flex items-center gap-1">
            <Link
              href="/profile"
              aria-label="View my profile"
              className="ui-profile-link flex min-w-0 flex-1 items-center gap-3 rounded-xl p-2 transition-colors hover:bg-white/[0.06] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-300"
            >
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-primary-600 text-sm font-semibold text-white">
                {displayName.slice(0, 1).toUpperCase()}
              </span>
              <span className="min-w-0">
                <span dir="auto" className="block truncate text-sm font-medium text-white">{displayName}</span>
                {fullName && (
                  <span dir="auto" className="block truncate text-xs text-white/60">{user.username}</span>
                )}
              </span>
            </Link>
            <button
              type="button"
              onClick={logout}
              aria-label="Sign out"
              title={t("common.signOut")}
              className="grid h-10 w-10 shrink-0 place-items-center rounded-lg text-white/70 transition-colors hover:bg-red-500/15 hover:text-red-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-300"
            >
              <Icon name="logout" />
            </button>
          </div>
        </div>
      )}
    </>
  );
}

interface SidebarProps {
  mobileOpen: boolean;
  onMobileClose: () => void;
}

export default function Sidebar({ mobileOpen, onMobileClose }: SidebarProps) {
  const { role } = useAuth();
  const closeRef = useRef<HTMLButtonElement>(null);
  const drawerRef = useRef<HTMLElement>(null);

  useEffect(() => {
    if (!mobileOpen) return;
    const previousFocus = document.activeElement as HTMLElement | null;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeRef.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") { event.preventDefault(); onMobileClose(); }
      if (event.key !== "Tab") return;
      const nodes = Array.from(drawerRef.current?.querySelectorAll<HTMLElement>('a[href], button:not([disabled])') ?? []);
      const first = nodes[0], last = nodes[nodes.length - 1];
      if (!first || !last) return;
      const outside = !drawerRef.current?.contains(document.activeElement);
      if (event.shiftKey && (document.activeElement === first || outside)) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && (document.activeElement === last || outside)) { event.preventDefault(); first.focus(); }
    };
    const desktop = window.matchMedia("(min-width: 1024px)");
    const resized = () => { if (desktop.matches) onMobileClose(); };
    desktop.addEventListener("change", resized);
    document.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previous;
      document.removeEventListener("keydown", onKey);
      desktop.removeEventListener("change", resized);
      previousFocus?.focus({ preventScroll: true });
    };
  }, [mobileOpen, onMobileClose]);

  if (!role) return null;

  return (
    <>
      {/* Desktop: fixed sidebar */}
      <aside className="ui-sidebar print-hide fixed inset-y-3 start-3 z-40 hidden w-[16.5rem] flex-col overflow-hidden rounded-3xl border border-white/10 bg-ink lg:flex">
        <SidebarContent role={role} />
      </aside>

      {/* Mobile: drawer */}
      {mobileOpen && (
        <div className="print-hide fixed inset-0 z-50 lg:hidden">
          <div
            className="absolute inset-0 bg-gray-900/55 motion-safe:animate-fade-in"
            onClick={onMobileClose}
            aria-hidden
          />
          <aside
            id="mobile-nav"
            ref={drawerRef}
            role="dialog"
            aria-modal="true"
            aria-label="Main menu"
            className="ui-sidebar ui-mobile-sidebar absolute inset-y-2 start-2 flex w-[19rem] max-w-[85vw] flex-col overflow-hidden rounded-3xl border border-white/10 bg-ink shadow-2xl motion-safe:animate-drawer-in"
          >
            <button
              ref={closeRef}
              type="button"
              onClick={onMobileClose}
              aria-label="Close menu"
              className="absolute end-3 top-3.5 z-10 grid h-9 w-9 place-items-center rounded-lg text-white/70 transition-colors hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-300"
            >
              <Icon name="close" />
            </button>
            <SidebarContent role={role} />
          </aside>
        </div>
      )}
    </>
  );
}
