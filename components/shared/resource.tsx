"use client";
import { useCallback, useEffect, useState, type ReactNode } from "react";
import { fetchApi } from "@/libs/api/client";
import MainButton from "@/components/button";
import Icon from "@/components/ui/icon";
import Skeleton from "@/components/ui/skeleton";

export function useResource<T>(endpoint: string) {
  const [data, setData] = useState<T | null>(null); const [error, setError] = useState(""); const [loading, setLoading] = useState(true);
  const refresh = useCallback(async () => {
    setLoading(true); setError("");
    try { setData(await fetchApi<T>(endpoint)); }
    catch (e) { setError(e instanceof Error ? e.message : "Could not load the data."); }
    finally { setLoading(false); }
  }, [endpoint]);
  useEffect(() => { void refresh(); }, [refresh]);
  return { data, error, loading, refresh };
}

export function Resource({ loading, error, retry, children }: { loading: boolean; error: string; retry: () => void; children: ReactNode }) {
  if (loading) {
    return (
      <div role="status" aria-busy="true" className="space-y-3 rounded-2xl border border-gray-200 bg-white p-6 shadow-xs">
        <span className="sr-only">Loading...</span>
        <Skeleton className="h-5 w-1/3" />
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-4 w-5/6" />
        <Skeleton className="h-4 w-2/3" />
      </div>
    );
  }
  if (error) {
    return (
      <div role="alert" className="flex items-start gap-4 rounded-2xl border border-red-200 bg-red-50 p-5">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-white text-red-600">
          <Icon name="alert" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-red-900">The data could not be loaded</p>
          <p className="mt-1 text-sm leading-6 text-red-800">{error}</p>
          <MainButton size="sm" variant="outline" className="mt-3" onClick={retry}>
            <Icon name="refresh" className="h-4 w-4" />
            Try again
          </MainButton>
        </div>
      </div>
    );
  }
  return <>{children}</>;
}
export const dateFa = (value: string) => new Date(value).toLocaleDateString("en-GB");
export const num = (value: number) => value.toLocaleString("en-GB");
export async function exportRows(rows: Record<string, unknown>[], file: string) {
  const XLSX = await import("xlsx"); const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, XLSX.utils.json_to_sheet(rows), "Report"); XLSX.writeFile(workbook, file);
}
