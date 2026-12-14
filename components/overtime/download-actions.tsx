"use client";

// Endpoints are implemented by OvertimeRequestsController.

import { useRef, useState } from "react";
import MainButton from "@/components/button";
import Icon from "@/components/ui/icon";
import LoadingSpinner from "@/components/ui/loading-spinner";
import { useToast } from "@/components/ui/toast";
import { api } from "@/libs/api/services";

interface DownloadActionsProps {
  requestId: string;
  variant?: "buttons" | "icons";
}

export default function DownloadActions({ requestId, variant = "buttons" }: DownloadActionsProps) {
  const toast = useToast();
  const [busy, setBusy] = useState<"excel" | "pdf" | null>(null);
  const inFlight = useRef(false);
  const loadingText = busy === "excel" ? "Preparing Excel..." : "Preparing PDF...";

  const handle = async (kind: "excel" | "pdf") => {
    if (inFlight.current) return;
    inFlight.current = true;
    setBusy(kind);
    try {
      if (kind === "excel") await api.overtime.downloadExcel(requestId);
      else await api.overtime.downloadPdf(requestId);
      toast.success(kind === "excel" ? "Excel file downloaded" : "PDF downloaded");
    } catch (cause) {
      toast.error(cause instanceof Error ? cause.message : "Could not download the file");
    } finally {
      inFlight.current = false;
      setBusy(null);
    }
  };

  if (variant === "icons") {
    return (
      <div role="group" aria-label="File export" className="inline-flex flex-wrap items-center gap-2">
        <button
          type="button"
          title="Download raw Excel"
          aria-label="Download raw Excel"
          aria-busy={busy === "excel"}
          disabled={busy !== null}
          onClick={() => handle("excel")}
          className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-emerald-200 px-2.5 py-2 text-xs font-bold text-emerald-700 transition-colors hover:bg-emerald-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 disabled:cursor-wait disabled:opacity-60"
        >
          {busy === "excel" ? <LoadingSpinner /> : <svg aria-hidden="true" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M3 5h18v14H3zM3 10h18M9 5v14M15 5v14" />
          </svg>}
          Excel
        </button>
        <button
          type="button"
          title="Download signed PDF"
          aria-label="Download signed PDF"
          aria-busy={busy === "pdf"}
          disabled={busy !== null}
          onClick={() => handle("pdf")}
          className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-red-200 px-2.5 py-2 text-xs font-bold text-red-700 transition-colors hover:bg-red-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-400 disabled:cursor-wait disabled:opacity-60"
        >
          {busy === "pdf" ? <LoadingSpinner /> : <svg aria-hidden="true" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M7 3h7l5 5v13H7zM14 3v5h5M10 13h6M10 17h6" />
          </svg>}
          PDF
        </button>
        {busy && <span role="status" className="text-xs font-medium text-gray-500">{loadingText}</span>}
      </div>
    );
  }

  const excelText = (
    <>
      {busy === "excel" ? <LoadingSpinner /> : <Icon name="download" className="h-4 w-4" />}
      {busy === "excel" ? loadingText : "Raw Excel"}
    </>
  );
  const pdfText = (
    <>
      {busy === "pdf" ? <LoadingSpinner /> : <Icon name="download" className="h-4 w-4" />}
      {busy === "pdf" ? loadingText : "Signed PDF"}
    </>
  );

  return (
    <div className="flex flex-wrap items-center gap-2">
      <MainButton
        size="sm"
        variant="outline"
        text={excelText}
        onClick={() => handle("excel")}
        disabled={busy !== null}
        aria-busy={busy === "excel"}
        aria-label="Download raw Excel"
      />
      <MainButton
        size="sm"
        variant="outline"
        text={pdfText}
        onClick={() => handle("pdf")}
        disabled={busy !== null}
        aria-busy={busy === "pdf"}
        aria-label="Download signed PDF"
      />
      {busy && <span role="status" className="sr-only">{loadingText}</span>}
    </div>
  );
}
