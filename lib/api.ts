import axios from "axios";

// Browser -> Next.js API routes
export const api = axios.create({
  baseURL: "/api",
  headers: { "Content-Type": "application/json" },
});

export function apiError(err: unknown, fallback = "Something went wrong."): string {
  const e = err as { response?: { data?: { error?: string } }; message?: string };
  return e?.response?.data?.error || e?.message || fallback;
}
