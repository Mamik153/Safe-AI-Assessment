import type { AuthUser } from "../../src/features/auth/types/auth.types"

interface StoredUser extends AuthUser {
  password: string
}

const SAMPLE_USERS: StoredUser[] = [
  {
    id: "usr_ops_maya",
    name: "Maya Chen",
    email: "maya.chen@safeai.ops",
    password: "ops-morning-2026",
    role: "ops_lead",
    roleLabel: "Operations Lead",
    initials: "MC",
  },
  {
    id: "usr_view_devon",
    name: "Devon Patel",
    email: "devon.patel@safeai.ops",
    password: "viewer-2026",
    role: "viewer",
    roleLabel: "Service Viewer",
    initials: "DP",
  },
]

function toPublicUser(user: StoredUser): AuthUser {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    roleLabel: user.roleLabel,
    initials: user.initials,
  }
}

export function verifyUserCredentials(
  email: string,
  password: string
): AuthUser | null {
  const normalized = email.trim().toLowerCase()
  const match = SAMPLE_USERS.find(
    (user) => user.email === normalized && user.password === password
  )
  return match ? toPublicUser(match) : null
}

export function findUserById(id: string): AuthUser | null {
  const match = SAMPLE_USERS.find((user) => user.id === id)
  return match ? toPublicUser(match) : null
}
