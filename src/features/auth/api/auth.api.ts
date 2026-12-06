import { apiRequest } from "@/lib/api-client"
import type { LoginCredentials, SessionState } from "../types/auth.types"

export const authApi = {
  getSession: () => apiRequest<SessionState>("/auth/session"),
  login: (credentials: LoginCredentials) =>
    apiRequest<SessionState>("/auth/login", {
      method: "POST",
      body: JSON.stringify(credentials),
    }),
  logout: () =>
    apiRequest<SessionState>("/auth/logout", {
      method: "POST",
    }),
}
