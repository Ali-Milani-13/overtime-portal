import Link from "next/link";
import PageHeader from "@/components/page-header";
import Icon, { type IconName } from "@/components/ui/icon";

const SECTIONS: { href: string; title: string; description: string; icon: IconName }[] = [
  {
    href: "/admin/base-info/departments",
    title: "Departments",
    description: "First-level organisation structure",
    icon: "database",
  },
  {
    href: "/admin/base-info/sub-departments",
    title: "Sub-departments",
    description: "Second level, linked to departments",
    icon: "database",
  },
  {
    href: "/admin/base-info/third-departments",
    title: "Units",
    description: "Where overtime is recorded, and where unit managers are linked",
    icon: "building",
  },
  {
    href: "/admin/base-info/positions",
    title: "Posts",
    description: "Source of assigned and official posts, and of the import dropdowns",
    icon: "briefcase",
  },
];

export default function AdminBaseInfoPage() {
  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        title="Reference data"
        subtitle="Organisation structure and posts. Only the system administrator can open this section (R1.1)"
      />
      <div className="grid gap-4 sm:grid-cols-2">
        {SECTIONS.map((section) => (
          <Link
            key={section.href}
            href={section.href}
            className="flex items-center gap-4 rounded-2xl border border-gray-200 bg-white p-6 shadow-sm transition-colors hover:border-primary/40 hover:bg-primary/5"
          >
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-primary/10 text-primary">
              <Icon name={section.icon} className="h-6 w-6" />
            </span>
            <div>
              <p className="text-base font-black text-gray-900">{section.title}</p>
              <p className="mt-1 text-xs text-gray-500">{section.description}</p>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
