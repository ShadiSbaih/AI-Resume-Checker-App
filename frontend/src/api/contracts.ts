import type { components, paths } from './generated';

type JsonContent<Response> = Response extends {
  content: { 'application/json': infer Body };
} ? Body : never;

export type ResponseBody<Operation> = Operation extends { responses: infer Responses }
  ? JsonContent<Responses[keyof Responses]>
  : never;

export type RequestBody<Operation> = Operation extends {
  requestBody: { content: { 'application/json': infer Body } };
} ? Body : never;

export type User = components['schemas']['UserResponseDto'];
export type ResumeLink = components['schemas']['ResumeLinkResponseDto'];
export type ParsedSections = components['schemas']['ParsedSectionsResponseDto'];
export type Resume = components['schemas']['ResumeResponseDto'];
export type ResumeVersion = components['schemas']['VersionResponseDto'];
export type ResumeIssue = components['schemas']['ResumeIssueResponseDto'];
export type ResumeStrength = components['schemas']['ResumeStrengthResponseDto'];
export type BulletRewrite = components['schemas']['BulletRewriteResponseDto'];
export type Analysis = components['schemas']['AnalysisRecordResponseDto'];

export type RegistrationRequest = RequestBody<paths['/api/auth/register']['post']>;
export type LoginRequest = RequestBody<paths['/api/auth/login']['post']>;
export type ProfileUpdateRequest = RequestBody<paths['/api/auth/profile']['patch']>;
export type PasswordUpdateRequest = RequestBody<paths['/api/auth/password']['patch']>;
export type AnalyzeRequest = RequestBody<paths['/api/resumes/{id}/analyze']['post']>;
export type RewriteRequest = RequestBody<paths['/api/resumes/{id}/rewrite']['post']>;
export type ExportRequest = RequestBody<paths['/api/resumes/{id}/export']['post']>;

export type UserEnvelope = ResponseBody<paths['/api/auth/login']['post']>;
export type OkResponse = ResponseBody<paths['/api/auth/logout']['post']>;
export type ResumeListResponse = ResponseBody<paths['/api/resumes']['get']>;
export type ResumeDetailResponse = ResponseBody<paths['/api/resumes/{id}']['get']>;
export type UploadResumeResponse = ResponseBody<paths['/api/resumes']['post']>;
export type VersionEnvelope = ResponseBody<paths['/api/resumes/{id}/versions/{versionId}']['get']>;
export type ExportResumeResponse = ResponseBody<paths['/api/resumes/{id}/export']['post']>;
export type AnalysisResponse = ResponseBody<paths['/api/resumes/{id}/analyze']['post']>;
export type AnalysesResponse = ResponseBody<paths['/api/resumes/{id}/analyses']['get']>;
export type VersionAnalysisResponse = ResponseBody<paths['/api/resumes/{id}/versions/{versionId}/analysis']['get']>;
export type RewriteResponse = ResponseBody<paths['/api/resumes/{id}/rewrite']['post']>;
export type DiffResponse = ResponseBody<paths['/api/resumes/{id}/diff']['get']>;
export type DashboardResponse = ResponseBody<paths['/api/dashboard']['get']>;
export type InsightsResponse = ResponseBody<paths['/api/insights']['get']>;
export type AllVersionsResponse = ResponseBody<paths['/api/versions']['get']>;
export type HistoryResponse = ResponseBody<paths['/api/history']['get']>;
