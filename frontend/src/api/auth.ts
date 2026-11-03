import { apiClient } from "./client";
import type {
  LoginRequest,
  OkResponse,
  PasswordUpdateRequest,
  ProfileUpdateRequest,
  RegistrationRequest,
  UserEnvelope,
} from "./contracts";

export const authApi = {
  register: (payload: RegistrationRequest) => apiClient.post<UserEnvelope>("/auth/register", payload).then((r) => r.data),
  login: (payload: LoginRequest) => apiClient.post<UserEnvelope>("/auth/login", payload).then((r) => r.data),
  logout: () => apiClient.post<OkResponse>("/auth/logout").then((r) => r.data),
  me: () => apiClient.get<UserEnvelope>("/auth/me").then((r) => r.data),
  updateProfile: (payload: ProfileUpdateRequest) => apiClient.patch<UserEnvelope>("/auth/profile", payload).then((r) => r.data),
  changePassword: (payload: PasswordUpdateRequest) => apiClient.patch<OkResponse>("/auth/password", payload).then((r) => r.data),
};
