"use client";

import { useRouter } from "next/navigation";
import Modal from "@/components/ui/modal";
import type AppNotification from "@/types/Notification.type";

interface Props {
  open: boolean;
  onClose: () => void;
  items: AppNotification[];
  onMarkAll: () => void;
  onRead: (id: number) => void;
}

export default function NotificationsModal({ open, onClose, items, onMarkAll, onRead }: Props) {
  const router = useRouter();
  const recent = items.slice(0, 8);

  const handleClick = (n: AppNotification) => {
    onRead(n.id);
    onClose();
    router.push(n.link);
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Notifications"
      footer={
        <button
          onClick={() => {
            onClose();
            router.push("/notifications");
          }}
          className="text-sm font-bold text-primary transition-colors hover:text-secondary"
        >
          View all
        </button>
      }
    >
      <div className="mb-3 flex justify-end">
        <button onClick={onMarkAll} className="text-xs font-medium text-gray-500 transition-colors hover:text-primary">
          Mark all as read
        </button>
      </div>
      <ul className="flex max-h-96 flex-col divide-y divide-gray-100 overflow-y-auto">
        {recent.length === 0 && <li className="py-10 text-center text-sm text-gray-400">No notifications</li>}
        {recent.map((n) => (
          <li key={n.id}>
            <button onClick={() => handleClick(n)} className="flex w-full items-start gap-3 py-3 text-right transition-colors hover:bg-gray-50">
              <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${n.read ? "bg-gray-200" : "bg-primary"}`} />
              <span className="flex-1">
                <span className={`block text-sm ${n.read ? "text-gray-600" : "font-bold text-gray-900"}`}>{n.title}</span>
                <span className="mt-1 block text-xs leading-5 text-gray-500">{n.message}</span>
                <span className="mt-1 block text-[11px] text-gray-400">{n.date}</span>
              </span>
            </button>
          </li>
        ))}
      </ul>
    </Modal>
  );
}
