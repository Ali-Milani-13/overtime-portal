"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Role, roleLabels, roleHome } from "@/libs/enums/role.enum";
import { sidebarConfig } from "@/libs/sidebar-config";
import { useAuth } from "@/context/auth-context";

export default function RoleSidebar({ isOpen, toggle }: { isOpen: boolean; toggle: () => void }) {
  const pathname = usePathname();
  const { role, user, fullName, logout } = useAuth();

  const appRole = (Object.values(Role) as string[]).includes(String(role))
    ? (role as Role)
    : Role.MANAGER;

  const groups = (role ? sidebarConfig[appRole] ?? [] : []).map((group) => ({
    ...group,
    items: group.items,
  }));

  return (
    <div className="flex h-full flex-col justify-between overflow-y-auto py-6">
      <div className="flex flex-col gap-6">
        {groups.map((group) => (
          <div key={group.label}>
            {isOpen && (
              <p className="mb-2 px-6 text-[11px] font-bold tracking-wide text-gray-400">
                {group.label}
              </p>
            )}
            <ul className="flex flex-col gap-1 px-3">
              {group.items.map((item) => {
                const active =
                  pathname === item.path ||
                  (item.path !== roleHome[appRole] && pathname?.startsWith(item.path + "/"));
                return (
                  <li key={item.path}>
                    <Link
                      href={item.path}
                      title={item.label}
                      className={`flex items-center gap-3 rounded-lg px-3 py-2.5 transition-all ${
                        active
                          ? "bg-primary/10 font-semibold text-primary"
                          : "text-gray-600 hover:bg-gray-100 hover:text-gray-900"
                      }`}
                    >
                      <svg
                        className="h-5 w-5 shrink-0"
                        fill="none"
                        viewBox="0 0 24 24"
                        stroke="currentColor"
                        strokeWidth={2}
                      >
                        <path strokeLinecap="round" strokeLinejoin="round" d={item.icon} />
                      </svg>
                      {isOpen && <span className="whitespace-nowrap text-sm">{item.label}</span>}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </div>

      <div className="flex flex-col gap-3 px-4">
        {isOpen && role && (
          <Link href="/profile" className="rounded-lg bg-gray-50 px-3 py-2 text-xs text-gray-600 hover:bg-primary/5">
            {fullName && <span dir="auto" className="block break-words text-sm font-bold leading-5 text-gray-800">{fullName}</span>}
            <span dir="auto" className={fullName ? "mt-1 block truncate text-gray-500" : "block font-bold"}>{user?.username}</span>
            <span className="block text-gray-400">{roleLabels[appRole]}</span>
            <span className="mt-1 block font-bold text-primary">View profile</span>
          </Link>
        )}
        {!isOpen && <Link href="/profile" aria-label="My profile" title="My profile" className="rounded-lg bg-gray-50 p-2 text-center text-primary">Profile</Link>}

        <button
          onClick={logout}
          title="Sign out"
          className="flex items-center justify-center gap-2 rounded-lg bg-gray-50 py-2.5 text-sm text-gray-500 transition-colors hover:bg-red-50 hover:text-red-600"
        >
          <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M15.75 9V5.25A2.25 2.25 0 0013.5 3h-6a2.25 2.25 0 00-2.25 2.25v13.5A2.25 2.25 0 007.5 21h6a2.25 2.25 0 002.25-2.25V15m3 0l3-3m0 0l-3-3m3 3H9"
            />
          </svg>
          {isOpen && <span>Sign out</span>}
        </button>

        <button
          onClick={toggle}
          className="flex w-full items-center justify-center rounded-lg bg-gray-50 py-2.5 text-gray-500 transition-colors hover:bg-gray-100 hover:text-primary"
        >
          <svg
            className={`h-5 w-5 transition-transform duration-300 ${isOpen ? "rotate-180" : ""}`}
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth={2}
          >
            <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
          </svg>
        </button>
      </div>
    </div>
  );
}
