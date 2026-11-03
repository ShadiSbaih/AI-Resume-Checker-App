import { apiClient } from "./client";
import type { AllVersionsResponse, HistoryResponse, InsightsResponse } from "./contracts";

export const analyticsApi = {
  insights: () => apiClient.get<InsightsResponse>("/insights").then((r) => r.data),
  versions: () => apiClient.get<AllVersionsResponse>("/versions").then((r) => r.data),
  history: () => apiClient.get<HistoryResponse>("/history").then((r) => r.data),
};
