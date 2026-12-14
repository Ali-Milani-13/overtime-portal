"use client";

import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { useState } from "react";
import LinkButton from "@/components/linkButton";
import NotificationsBell from "@/components/notifications/notifications-bell";
import { useAuth } from "@/context/auth-context";
import { Role, canAccessPath, roleHome } from "@/libs/enums/role.enum";

const pages = [
  { id: "hr", title: "HR", path: "/hr" },
  { id: "finance", title: "Finance", path: "/finance" },
];

export default function Navbar() {
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);
  const { user, fullName, role, logout } = useAuth();
  const visiblePages = role ? pages.filter((page) => canAccessPath(role, page.path)) : [];

  return (
    <header className="sticky top-0 z-50 w-full border-b border-gray-100 bg-white/85 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <div className="flex items-center gap-10">
          <Link href="/" className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary-50">
              <Image src="/fullstack-mark.svg" alt="Logo" width={28} height={28} className="object-contain" priority />
            </div>
            <span className="text-xl font-bold text-gray-900">
              <span className="text-primary">Meridian</span>
            </span>
          </Link>

          <nav className="hidden items-center gap-1 md:flex" aria-label="Main navigation">
            {visiblePages.map((page) => {
              const active = pathname?.startsWith(page.path);
              return (
                <Link
                  key={page.id}
                  href={page.path}
                  aria-current={active ? "page" : undefined}
                  className={`rounded-lg px-4 py-2 text-[15px] font-medium transition-colors ${
                    active ? "bg-primary-50 text-primary-700" : "text-gray-500 hover:bg-gray-50 hover:text-gray-900"
                  }`}
                >
                  {page.title}
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="flex items-center gap-2">
          {user && role !== Role.STATISTICS && <NotificationsBell />}
          {user && role ? (
            <>
              <Link href="/profile" aria-label="My profile" className="min-w-0 max-w-40 text-sm font-semibold text-gray-600 hover:text-primary">
                {fullName && <span dir="auto" className="block break-words text-sm font-bold leading-5 text-gray-800">{fullName}</span>}
                <span dir="auto" className={fullName ? "block truncate text-xs text-gray-500" : "block truncate"}>{user.username}</span>
                <span className="block text-xs text-primary">Profile</span>
              </Link>
              <button type="button" onClick={logout} className="rounded-lg px-3 py-2 text-sm font-semibold text-gray-500 hover:bg-red-50 hover:text-red-600">Sign out</button>
            </>
          ) : (
            <LinkButton href="/login" text="Sign in" size="sm" />
          )}
          <button
            type="button"
            onClick={() => setMenuOpen((v) => !v)}
            aria-label="Menu"
            aria-expanded={menuOpen}
            className="rounded-lg p-2 text-gray-600 hover:bg-gray-100 md:hidden"
          >
            <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
              {menuOpen ? (
                <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
              ) : (
                <path strokeLinecap="round" strokeLinejoin="round" d="M4 6h16M4 12h16M4 18h16" />
              )}
            </svg>
          </button>
        </div>
      </div>

      {menuOpen && (
        <nav className="border-t border-gray-100 bg-white px-4 py-3 md:hidden">
          <ul className="flex flex-col gap-1">
            {visiblePages.map((page) => (
              <li key={page.id}>
                <Link
                  href={page.path}
                  onClick={() => setMenuOpen(false)}
                  className="block rounded-lg px-4 py-3 text-[15px] font-medium text-gray-600 hover:bg-gray-50"
                >
                  {page.title}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      )}
    </header>
  );
}
