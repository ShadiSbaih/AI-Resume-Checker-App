export type {
  Analysis,
  AnalysesResponse,
  AllVersionsResponse,
  AnalysisResponse,
  BulletRewrite,
  DashboardResponse,
  DiffResponse,
  ExportResumeResponse,
  HistoryResponse,
  InsightsResponse,
  ParsedSections,
  Resume,
  ResumeDetailResponse,
  ResumeIssue,
  ResumeLink,
  ResumeListResponse,
  ResumeStrength,
  ResumeVersion,
  RewriteResponse,
  UploadResumeResponse,
  User,
} from '@/api/contracts';

export type Id = string;

export interface ApiError extends Error {
  status?: number;
  details?: unknown;
  original?: unknown;
}
