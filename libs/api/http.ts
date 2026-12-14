import { clearSession, getAccessToken } from "@/libs/auth/session";
import { triggerBlobDownload } from "@/libs/utils/download";

export const API_BASE = (process.env.NEXT_PUBLIC_API_URL ?? "/api").replace(/\/$/, "");

export class ApiError extends Error {
  constructor(
    message: string,
    public readonly status: number,
    public readonly endpoint: string
  ) {
    super(message);
    this.name = "ApiError";
  }
}

export function buildQuery(params: object): string {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== "") {
      query.set(key, String(value));
    }
  }
  return query.size ? `?${query.toString()}` : "";
}

async function readError(response: Response): Promise<string> {
  const fallback = `Server error (code ${response.status})`;
  try {
    const body = await response.text();
    if (!body) return fallback;
    if (/^\s*<(?:!doctype|html)/i.test(body)) return fallback;

    try {
      const value = JSON.parse(body) as Record<string, unknown>;
      const message = value.message ?? value.detail ?? value.title;
      if (typeof message === "string" && message.trim()) return message;

      const errors = value.errors;
      if (errors && typeof errors === "object") {
        const parts = Object.values(errors as Record<string, unknown>)
          .flatMap((item) => (Array.isArray(item) ? item : [item]))
          .filter((item): item is string => typeof item === "string" && item.length > 0);
        if (parts.length) return parts.join(" / ");
      }
    } catch {
      // Non-JSON API errors are still useful as long as they are not HTML.
    }

    return body.slice(0, 1000);
  } catch {
    return fallback;
  }
}

export async function apiRequest<T>(
  endpoint: string,
  options: RequestInit = {},
  responseType: "auto" | "blob" = "auto"
): Promise<T> {
  const publicAuth = endpoint === "/auth/login" || endpoint === "/auth/verify-otp";
  const controller = new AbortController();
  const abort = () => controller.abort();
  const timer = setTimeout(abort, 120_000);

  options.signal?.addEventListener("abort", abort, { once: true });
  if (options.signal?.aborted) controller.abort();

  const headers = new Headers(options.headers);
  const token = publicAuth ? "" : getAccessToken();
  if (publicAuth) {
    headers.delete("Authorization");
  } else if (token && !headers.has("Authorization")) {
    headers.set("Authorization", `Bearer ${token}`);
  }

  const sentToken = headers.get("Authorization")?.replace(/^Bearer\s+/i, "") ?? "";
  if (options.body != null && !(options.body instanceof FormData) && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }
  if (!headers.has("Accept")) headers.set("Accept", "application/json");

  try {
    const response = await fetch(`${API_BASE}${endpoint}`, {
      ...options,
      headers,
      signal: controller.signal,
      cache: "no-store",
    });

    if (!response.ok) {
      const message = await readError(response);

      if (response.status === 401 && !publicAuth) {
        // Ignore a late 401 belonging to an older token/session.
        if (sentToken && sentToken === getAccessToken()) {
          clearSession();
          if (typeof window !== "undefined" &&
              window.location.pathname !== "/login" &&
              window.location.pathname !== "/verify-otp") {
            window.location.replace("/login");
          }
        }
        throw new ApiError("Your session has expired. Please sign in again.", 401, endpoint);
      }

      if (response.status === 403) {
        throw new ApiError(message === "Server error (code 403)" ? "You do not have permission for this action." : message, 403, endpoint);
      }

      throw new ApiError(message, response.status, endpoint);
    }

    // File endpoints always read binary data, including when a proxy changes or omits the MIME type.
    if (responseType === "blob") return (await response.blob()) as T;

    if (response.status === 204) return undefined as T;

    const type = response.headers.get("content-type") ?? "";
    if (/octet-stream|spreadsheetml|application\/pdf|^image\//i.test(type)) {
      return (await response.blob()) as T;
    }

    const body = await response.text();
    if (!body) return undefined as T;

    if (type.includes("application/json")) return JSON.parse(body) as T;
    try {
      return JSON.parse(body) as T;
    } catch {
      return body as T;
    }
  } catch (error) {
    if (error instanceof ApiError) throw error;
    if (controller.signal.aborted) {
      throw new Error("The request was cancelled or timed out.");
    }
    throw new Error("Could not connect to the server. Check that the API is running and that API_ORIGIN is set.");
  } finally {
    clearTimeout(timer);
    options.signal?.removeEventListener("abort", abort);
  }
}

export async function downloadApiFile(
  endpoint: string,
  fileName: string,
  options: RequestInit = {}
): Promise<void> {
  const headers = new Headers(options.headers);
  headers.set("Accept", "*/*");
  const blob = await apiRequest<Blob>(endpoint, { ...options, headers }, "blob");
  const invalidFile = "The server did not return a valid file. Try again.";
  if (blob.size === 0) throw new Error(invalidFile);

  // Validate before starting the download so an error response is never saved as a PDF/Excel file.
  const prefix = new Uint8Array(await blob.slice(0, 5).arrayBuffer());
  const isPdf = /\.pdf$/i.test(fileName);
  const isExcel = /\.xlsx$/i.test(fileName);
  const valid = isPdf
    ? new TextDecoder().decode(prefix) === "%PDF-"
    : isExcel
      ? prefix[0] === 0x50 && prefix[1] === 0x4b && prefix[2] === 0x03 && prefix[3] === 0x04
      : true;

  if (!valid) {
    const errorBody = await blob.slice(0, 4096).text();
    try {
      const value = JSON.parse(errorBody) as Record<string, unknown>;
      const message = value.message ?? value.detail ?? value.title;
      if (typeof message === "string" && message.trim()) throw new ApiError(message, 200, endpoint);
    } catch (cause) {
      if (cause instanceof ApiError) throw cause;
    }
    throw new Error(invalidFile);
  }

  const mime = isPdf ? "application/pdf"
    : isExcel ? "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" : blob.type;
  triggerBlobDownload(blob.slice(0, blob.size, mime), fileName);
}

