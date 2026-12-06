export type UserRole = "ops_lead" | "viewer"

export interface AuthUser {
  id: string
  name: string
  email: string
  role: UserRole
  roleLabel: string
  initials: string
}

export interface SessionState {
  authenticated: boolean
  user: AuthUser | null
}

export interface LoginCredentials {
  email: string
  password: string
}
