import { apiClient } from "./client";
import type { DashboardResponse } from "./contracts";

export const dashboardApi = {
  get: () => apiClient.get<DashboardResponse>("/dashboard").then((r) => r.data),
};
