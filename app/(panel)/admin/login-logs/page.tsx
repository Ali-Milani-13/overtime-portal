"use client";

import {
  useEffect,
  useState,
} from "react";

import DataTable, {
  type Column,
} from "@/components/data-table";

import PageHeader from "@/components/page-header";

import {
  useToast,
} from "@/components/ui/toast";

import {
  api,
} from "@/libs/api/services";

import type {
  LoginLog,
} from "@/libs/api/types";

function dateTimeCell(
  value:
    | string
    | null
    | undefined
): string {
  if (!value) return "-";

  const date =
    new Date(value);

  if (
    Number.isNaN(
      date.getTime()
    )
  ) {
    return "-";
  }

  return date.toLocaleString(
    "en-GB"
  );
}

export default function AdminLoginLogsPage() {
  const toast =
    useToast();

  const [logs, setLogs] =
    useState<LoginLog[]>([]);

  const [loading, setLoading] =
    useState(true);

  useEffect(() => {
    let cancelled = false;

    api.loginLogs
      .getAll()
      .then((result) => {
        if (cancelled) {
          return;
        }

        setLogs(
          [...result].sort(
            (a, b) =>
              new Date(
                b.loginDateTime
              ).getTime() -
              new Date(
                a.loginDateTime
              ).getTime()
          )
        );

        setLoading(false);
      })
      .catch(
        (cause: Error) => {
          if (!cancelled) {
            toast.error(
              cause.message ||
                "Could not load the sign-in log"
            );
          }

          setLoading(false);
        }
      );

    return () => {
      cancelled = true;
    };

    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const columns:
    Column<LoginLog>[] = [
    {
      key: "userName",
      label: "User",
      render: (value) =>
        value
          ? String(value)
          : "-",
    },

    {
      key:
        "loginDateTime",

      label:
        "Signed in",

      align:
        "center",

      render: (value) => (
        <span dir="ltr">
          {dateTimeCell(
            String(
              value ?? ""
            )
          )}
        </span>
      ),
    },

    {
      key:
        "ip",

      label:
        "IP",

      align:
        "center",

      render: (value) => (
        <span dir="ltr">
          {String(
            value ?? "-"
          )}
        </span>
      ),
    },

    {
      key:
        "userAgent",

      label:
        "Browser / client",

      render: (value) =>
        String(
          value ?? "-"
        ),
    },
  ];

  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        title="Sign-in log"
        subtitle="Sign-in history, IP address and client details"
      />

      {loading ? (
        <div className="flex items-center justify-center rounded-2xl border border-gray-200 bg-white py-24 text-sm text-gray-500">
          Loading...
        </div>
      ) : (
        <DataTable
          columns={columns}
          data={logs}
          getRowId={(
            row
          ) => row.id}
          searchKeys={[
            "userName",
            "ip",
            "userAgent",
          ]}
          searchPlaceholder="Search the sign-in log..."
          emptyText="No sign-ins recorded yet"
          pageSize={20}
        />
      )}
    </div>
  );
}
