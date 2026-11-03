import { apiClient } from "./client";
import type {
  AnalysesResponse,
  AnalyzeRequest,
  AnalysisResponse,
  DiffResponse,
  ExportRequest,
  ExportResumeResponse,
  OkResponse,
  ResumeDetailResponse,
  ResumeListResponse,
  RewriteRequest,
  RewriteResponse,
  UploadResumeResponse,
  VersionAnalysisResponse,
  VersionEnvelope,
} from "./contracts";

export const resumesApi = {
  list: () => apiClient.get<ResumeListResponse>("/resumes").then((r) => r.data),
  get: (id: string) => apiClient.get<ResumeDetailResponse>(`/resumes/${id}`).then((r) => r.data),
  getVersion: (id: string, versionId: string) =>
    apiClient.get<VersionEnvelope>(`/resumes/${id}/versions/${versionId}`).then((r) => r.data),
  recordExport: (id: string, versionId: ExportRequest["versionId"]) =>
    apiClient
      .post<ExportResumeResponse>(`/resumes/${id}/export`, { versionId })
      .then((r) => r.data),
  upload: (file: File, title?: string) => {
    const fd = new FormData();
    fd.append("file", file);
    if (title) fd.append("title", title);
    return apiClient
      .post<UploadResumeResponse>("/resumes", fd, {
        headers: { "Content-Type": "multipart/form-data" },
      })
      .then((r) => r.data);
  },
  remove: (id: string) => apiClient.delete<OkResponse>(`/resumes/${id}`).then((r) => r.data),
  analyze: (id: string, body: AnalyzeRequest = {}) =>
    apiClient.post<AnalysisResponse>(`/resumes/${id}/analyze`, body).then((r) => r.data),
  analyses: (id: string) =>
    apiClient.get<AnalysesResponse>(`/resumes/${id}/analyses`).then((r) => r.data),
  analysisForVersion: (id: string, versionId: string) =>
    apiClient
      .get<VersionAnalysisResponse>(`/resumes/${id}/versions/${versionId}/analysis`)
      .then((r) => r.data),
  rewrite: (id: string, body: RewriteRequest) =>
    apiClient.post<RewriteResponse>(`/resumes/${id}/rewrite`, body).then((r) => r.data),
  diff: (id: string, from: string, to: string, mode: "words" | "lines" = "words") =>
    apiClient
      .get<DiffResponse>(`/resumes/${id}/diff`, { params: { from, to, mode } })
      .then((r) => r.data),
};
