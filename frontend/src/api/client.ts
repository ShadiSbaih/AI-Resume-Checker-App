// ─────────────────────────────────────────────────────────────────────────────
// API CLIENT — Axios instance.
// Disabled in the boilerplate (no backend yet). Uncomment when the backend
// is connected, and delete the `apiClient = null` placeholder below.
// ─────────────────────────────────────────────────────────────────────────────

import axios from "axios";
import type { ApiError } from "@/types/domain";

export const apiClient = axios.create({
  baseURL: "/api",
  withCredentials: true,
  headers: { "Content-Type": "application/json" },
});

apiClient.interceptors.response.use(
  (res) => res,
  (err) => {
    const message =
      err.response?.data?.error?.message ||
      err.message ||
      "Request failed";
    const normalized = Object.assign(new Error(message), {
      status: err.response?.status,
      details: err.response?.data?.error?.details,
      original: err,
    }) as ApiError;
    return Promise.reject(normalized);
  }
);

