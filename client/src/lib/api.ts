export const API_BASE = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000/api").replace(/\/$/, "");
export const TOKEN_KEY = "dermasense_token";

export class ApiClientError extends Error {
  status: number;
  details?: unknown;

  constructor(message: string, status: number, details?: unknown) {
    super(message);
    this.name = "ApiClientError";
    this.status = status;
    this.details = details;
  }
}

export function getStoredToken(): string | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setStoredToken(token: string | null): void {
  if (typeof window === "undefined") return;
  try {
    if (token) window.localStorage.setItem(TOKEN_KEY, token);
    else window.localStorage.removeItem(TOKEN_KEY);
  } catch {
    /* storage may be unavailable in private mode */
  }
}

type RequestOptions = {
  method?: "GET" | "POST" | "PATCH" | "PUT" | "DELETE";
  body?: unknown;
  formData?: FormData;
  token?: string | null;
  signal?: AbortSignal;
};

export async function apiFetch<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { method = "GET", body, formData, signal } = options;
  const token = options.token !== undefined ? options.token : getStoredToken();

  const headers: Record<string, string> = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body !== undefined) headers["Content-Type"] = "application/json";

  let res: Response;
  try {
    res = await fetch(`${API_BASE}${path}`, {
      method,
      headers,
      body: formData ?? (body !== undefined ? JSON.stringify(body) : undefined),
      signal,
    });
  } catch {
    throw new ApiClientError(
      "Cannot reach the DermaSense server. Check your connection and try again in a moment.",
      0
    );
  }

  const text = await res.text();
  let data: unknown = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = null;
    }
  }

  if (!res.ok) {
    const payload = (data ?? {}) as { error?: string; details?: unknown };
    throw new ApiClientError(payload.error || `Request failed with status ${res.status}`, res.status, payload.details);
  }
  return data as T;
}

/** Resolve an image URL returned by the API (handles relative demo assets and absolute Cloudinary URLs). */
export function resolveImageUrl(url: string | undefined | null): string {
  if (!url) return "";
  const apiOrigin = API_BASE.replace(/\/api$/, "");
  // Backend-served fallback uploads (when Cloudinary is not configured)
  if (url.startsWith("/uploads/")) return `${apiOrigin}${url}`;
  // Absolute URLs (Cloudinary) and client-hosted demo assets (/demo-scan.svg)
  if (/^(https?:|data:|blob:|\/)/.test(url)) return url;
  return `${apiOrigin}/${url}`;
}
