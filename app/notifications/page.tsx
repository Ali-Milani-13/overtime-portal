"use client";

import {
  useEffect,
  useState,
} from "react";

import MainButton from "@/components/button";
import PageHeader from "@/components/page-header";
import DataTable from "@/components/data-table";
import Modal from "@/components/ui/modal";
import TextField from "@/components/ui/text-field";
import { useToast } from "@/components/ui/toast";

import { useAuth } from "@/context/auth-context";

import {
  Role,
} from "@/libs/enums/role.enum";

import {
  TICKET_STATUS_OPTIONS,
} from "@/libs/api/backend";

import {
  fetchApi,
} from "@/libs/api/client";

import {
  unwrapPage,
  type PagedResult,
  type Ticket,
  type TicketDetail,
  type TicketMessage,
  type TicketStatus,
} from "@/libs/api/types";

import {
  dateFa,
} from "@/components/shared/resource";

export default function TicketsPage() {
  const { role } =
    useAuth();

  const toast =
    useToast();

  const [tickets, setTickets] =
    useState<Ticket[]>([]);

  const [loading, setLoading] =
    useState(true);

  const [detail, setDetail] =
    useState<TicketDetail | null>(
      null
    );

  const [
    creating,
    setCreating,
  ] = useState(false);

  const [subject, setSubject] =
    useState("");

  const [
    description,
    setDescription,
  ] = useState("");

  const [reply, setReply] =
    useState("");

  const [busy, setBusy] =
    useState(false);

  async function load() {
    setLoading(true);

    try {
      const result =
        await fetchApi<
          PagedResult<Ticket>
        >(
          "/Ticket?pageSize=10000"
        );

      setTickets(
        unwrapPage(result)
      );
    } catch (cause) {
      toast.error(
        cause instanceof Error
          ? cause.message
          : "Could not load tickets."
      );
    } finally {
      setLoading(false);
    }
  }

  async function open(
    id: string
  ) {
    try {
      const result =
        await fetchApi<TicketDetail>(
          `/Ticket/${id}`
        );

      setDetail(result);

      setReply("");
    } catch (cause) {
      toast.error(
        cause instanceof Error
          ? cause.message
          : "Could not load the ticket."
      );
    }
  }

  useEffect(() => {
    void load();

    const id =
      new URLSearchParams(
        window.location.search
      ).get("ticket");

    if (id) {
      void open(id);
    }

    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function create() {
    if (busy) return;

    if (
      !subject.trim() ||
      !description.trim()
    ) {
      toast.error(
        "Enter a subject and a description."
      );

      return;
    }

    setBusy(true);

    try {
      const ticket =
        await fetchApi<Ticket>(
          "/Ticket",
          {
            method: "POST",

            body:
              JSON.stringify({
                subject:
                  subject.trim(),

                description:
                  description.trim(),
              }),
          }
        );

      setCreating(false);

      setSubject("");

      setDescription("");

      await load();

      await open(ticket.id);

      toast.success(
        "Ticket submitted."
      );
    } catch (cause) {
      toast.error(
        cause instanceof Error
          ? cause.message
          : "Something went wrong."
      );
    } finally {
      setBusy(false);
    }
  }

  async function send() {
    if (
      !detail ||
      busy ||
      !reply.trim()
    ) {
      return;
    }

    setBusy(true);

    try {
      await fetchApi<TicketMessage>(
        `/Ticket/${detail.id}/messages`,
        {
          method: "POST",

          body:
            JSON.stringify({
              message:
                reply.trim(),
            }),
        }
      );

      setReply("");

      await open(
        detail.id
      );

      await load();
    } catch (cause) {
      toast.error(
        cause instanceof Error
          ? cause.message
          : "Something went wrong."
      );
    } finally {
      setBusy(false);
    }
  }

  async function updateStatus(
    value: TicketStatus
  ) {
    if (!detail || busy) {
      return;
    }

    setBusy(true);

    try {
      await fetchApi<Ticket>(
        `/Ticket/${detail.id}/status`,
        {
          method: "PUT",

          body:
            JSON.stringify({
              status: value,
            }),
        }
      );

      await open(
        detail.id
      );

      await load();
    } catch (cause) {
      toast.error(
        cause instanceof Error
          ? cause.message
          : "Something went wrong."
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Support tickets"
        subtitle="Submit a request, follow the reply, and continue the conversation"
      >
        <MainButton
          text="New ticket"
          onClick={() =>
            setCreating(true)
          }
        />

        <MainButton
          text="Refresh"
          variant="outline"
          onClick={() =>
            void load()
          }
          disabled={loading}
        />
      </PageHeader>

      {loading ? (
        <div className="rounded-2xl border border-gray-200 bg-white p-16 text-center text-sm text-gray-500">
          Loading...
        </div>
      ) : (
        <DataTable
          data={tickets}
          getRowId={(
            ticket
          ) => ticket.id}
          searchKeys={[
            "subject",
            "createdByDisplayName",
          ]}
          filters={[
            {
              key:
                "status",

              label:
                "Status",

              options:
                TICKET_STATUS_OPTIONS.map(
                  (item) => ({
                    value:
                      String(
                        item.value
                      ),

                    label:
                      item.label,
                  })
                ),
            },
          ]}
          columns={[
            {
              key:
                "subject",

              label:
                "Subject",
            },

            {
              key:
                "createdByDisplayName",

              label:
                "Sender",
            },

            {
              key:
                "statusDisplay",

              label:
                "Status",
            },

            {
              key:
                "messagesCount",

              label:
                "Messages",
            },

            {
              key:
                "createdAt",

              label:
                "Date",

              render:
                (value) =>
                  dateFa(
                    String(
                      value
                    )
                  ),
            },
          ]}
          rowActions={(
            ticket
          ) => (
            <MainButton
              size="sm"
              text="Open"
              onClick={() =>
                void open(
                  ticket.id
                )
              }
            />
          )}
          emptyText="No tickets yet."
        />
      )}

      <Modal
        open={creating}
        onClose={() => {
          if (!busy) {
            setCreating(false);
          }
        }}
        title="New ticket"
        footer={
          <MainButton
            text="Send"
            onClick={() =>
              void create()
            }
            disabled={busy}
          />
        }
      >
        <div className="space-y-4">
          <TextField
            label="Subject"
            value={subject}
            maxLength={200}
            onChange={(
              event
            ) =>
              setSubject(
                event.target.value
              )
            }
          />

          <label className="block">
            Description

            <textarea
              className="mt-2 min-h-32 w-full rounded-xl border p-3"
              value={
                description
              }
              onChange={(
                event
              ) =>
                setDescription(
                  event.target.value
                )
              }
              maxLength={
                4000
              }
            />
          </label>
        </div>
      </Modal>

      <Modal
        open={!!detail}
        onClose={() => {
          if (!busy) {
            setDetail(null);
          }
        }}
        title={
          detail?.subject ||
          "Conversation"
        }
      >
        {detail && (
          <div className="space-y-4">
            <p className="whitespace-pre-wrap rounded-xl bg-gray-100 p-4">
              {detail.description}
            </p>

            {role ===
            Role.ADMIN ? (
              <label className="flex items-center gap-3">
                Status

                <select
                  aria-label="Ticket status"
                  value={
                    detail.status
                  }
                  disabled={
                    busy
                  }
                  onChange={(
                    event
                  ) =>
                    void updateStatus(
                      Number(
                        event
                          .target
                          .value
                      ) as TicketStatus
                    )
                  }
                  className="rounded-lg border p-2"
                >
                  {TICKET_STATUS_OPTIONS.map(
                    (item) => (
                      <option
                        key={
                          item.value
                        }
                        value={
                          item.value
                        }
                      >
                        {
                          item.label
                        }
                      </option>
                    )
                  )}
                </select>
              </label>
            ) : (
              <p>
                {
                  detail.statusDisplay
                }
              </p>
            )}

            <div className="max-h-72 space-y-3 overflow-y-auto">
              {detail.messages.map(
                (message) => (
                  <div
                    key={
                      message.id
                    }
                    className={`rounded-xl p-4 ${
                      message.isFromSupport
                        ? "bg-blue-50"
                        : "bg-gray-50"
                    }`}
                  >
                    <p className="mb-2 text-xs text-gray-500">
                      {
                        message.senderDisplayName
                      }{" "}
                      ·{" "}
                      {dateFa(
                        message.createdAt
                      )}
                    </p>

                    <p className="whitespace-pre-wrap text-sm">
                      {
                        message.message
                      }
                    </p>
                  </div>
                )
              )}
            </div>

            {detail.status !==
            3 ? (
              <form
                onSubmit={(
                  event
                ) => {
                  event.preventDefault();

                  void send();
                }}
                className="space-y-3"
              >
                <textarea
                  aria-label="Reply"
                  className="min-h-24 w-full rounded-xl border p-3"
                  value={reply}
                  onChange={(
                    event
                  ) =>
                    setReply(
                      event
                        .target
                        .value
                    )
                  }
                  maxLength={
                    4000
                  }
                />

                <MainButton
                  type="submit"
                  text="Send reply"
                  disabled={
                    busy ||
                    !reply.trim()
                  }
                />
              </form>
            ) : (
              <p className="text-sm text-gray-500">
                This ticket is closed.
              </p>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}
