"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import Modal from "@/components/ui/modal";
import Icon from "@/components/ui/icon";
import EmptyState from "@/components/ui/empty-state";
import MainButton from "@/components/button";
import { fetchApi } from "@/libs/api/client";
import { unwrapPage, type PagedResult, type Ticket } from "@/libs/api/types";
import { dateFa } from "@/components/shared/resource";

export default function NotificationsBell() {
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<Ticket[]>([]);
  const [error, setError] = useState("");

  async function load() {
    try {
      const response = await fetchApi<PagedResult<Ticket>>("/Ticket?pageSize=50");
      setItems(unwrapPage(response));
      setError("");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Something went wrong");
    }
  }

  useEffect(() => {
    void load();
    // Do not request while the tab is hidden
    const timer = window.setInterval(() => {
      if (!document.hidden) void load();
    }, 60_000);
    return () => window.clearInterval(timer);
  }, []);

  const activeCount = useMemo(() => items.filter((item) => item.status !== 3).length, [items]);
  const recent = items.slice(0, 8);

  return (
    <>
      <button
        type="button"
        aria-label={activeCount > 0 ? `Support tickets (${activeCount.toLocaleString("en-GB")} open)` : "Support tickets"}
        onClick={() => {
          setOpen(true);
          void load();
        }}
        className="ui-icon-button relative grid h-10 w-10 place-items-center rounded-lg text-gray-600 transition-colors hover:bg-gray-100 hover:text-gray-900"
      >
        <Icon name="bell" className="h-[22px] w-[22px]" />
        {activeCount > 0 && (
          <span
            aria-hidden
            className="absolute end-1 top-1 grid min-h-[18px] min-w-[18px] place-items-center rounded-full bg-red-600 px-1 text-[10px] font-bold leading-none tabular-nums text-white ring-2 ring-white"
          >
            {activeCount > 99 ? "99+" : activeCount.toLocaleString("en-GB")}
          </span>
        )}
      </button>

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title="Support tickets"
        footer={
          <Link
            href="/notifications"
            onClick={() => setOpen(false)}
            className="inline-flex items-center gap-1 text-sm font-semibold text-primary hover:underline"
          >
            View all tickets
            <Icon name="chevron-left" className="h-4 w-4" />
          </Link>
        }
      >
        {error ? (
          <div role="alert" className="flex flex-col items-start gap-3">
            <p className="text-sm text-red-700">{error}</p>
            <MainButton size="sm" variant="outline" text="Try again" onClick={() => void load()} />
          </div>
        ) : (
          <ul className="-mx-2 max-h-96 divide-y divide-gray-100 overflow-auto">
            {recent.map((ticket) => (
              <li key={ticket.id}>
                <Link
                  href={`/notifications?ticket=${encodeURIComponent(ticket.id)}`}
                  onClick={() => setOpen(false)}
                  className="block rounded-lg px-3 py-3 transition-colors hover:bg-gray-50"
                >
                  <div className="flex items-center justify-between gap-3">
                    <span className="min-w-0 truncate text-sm font-semibold text-gray-900">{ticket.subject}</span>
                    <span className="shrink-0 rounded-full bg-gray-100 px-2 py-0.5 text-xs font-medium text-gray-600">
                      {ticket.statusDisplay}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-gray-500">{dateFa(ticket.createdAt)}</p>
                </Link>
              </li>
            ))}
            {!recent.length && (
              <li>
                <EmptyState icon="support" title="No tickets" description="Your support requests will appear here." />
              </li>
            )}
          </ul>
        )}
      </Modal>
    </>
  );
}
