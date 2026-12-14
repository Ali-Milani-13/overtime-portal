import Link from "next/link";

interface HrSidebarProps {
  onClose: () => void;
}

export default function HrSidebar({ onClose }: HrSidebarProps) {
  return (
    <div className="bg-gray-700 h-full w-full flex flex-col gap-5 items-center pt-10 relative">
      <button
        onClick={onClose}
        className="absolute top-2 right-2 text-white text-xl hover:text-primary cursor-pointer"
      >
        ✕
      </button>

      <Link href="/hr/admin" className="text-white text-xl hover:text-primary">
        Data entry
      </Link>
      <Link href="/hr/overtime" className="text-white text-xl hover:text-primary">
        Overtime
      </Link>
      <Link href="/hr/statistics" className="text-white text-xl hover:text-primary">
        Statistics
      </Link>
    </div>
  );
}
