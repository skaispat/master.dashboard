// Billet Tracker access, driven by the MasterDashboard single login.
// There is no separate Billet login / session: `useAuth()` returns the master user
// (the `users` row, which includes `billet_page_access`), plus the master logout / refresh.
//
// Column names of the users table are kept in USER_COLUMNS.
import { useAuth as useMasterAuth } from "../../../Auth/AuthContext"
import { PAGE_ACCESS, PAGE_KEYS } from "./pages.js"

export const USERS_TABLE = "users"
export const USER_COLUMNS = {
  id: "emp_id", // the users table has no `id`; emp_id identifies a user
  username: "username",
  password: "password",
  role: "role",
  position: "position",
  status: "status",
  access: "billet_page_access",
}

// Everything except the password
export const USER_SELECT = [
  USER_COLUMNS.id,
  USER_COLUMNS.username,
  USER_COLUMNS.role,
  USER_COLUMNS.position,
  USER_COLUMNS.status,
  USER_COLUMNS.access,
].join(", ")

export const isInactive = (u) => String(u?.[USER_COLUMNS.status] ?? "active").toLowerCase() === "inactive"

const normalize = (v) => String(v ?? "").toLowerCase().replace(/[^a-z]/g, "")

// Only a super admin (position) or an admin (role) manages access and sees everything
export const isManager = (user) =>
  Boolean(user) &&
  (normalize(user[USER_COLUMNS.role]) === "admin" || normalize(user[USER_COLUMNS.position]) === "superadmin")

export const accessList = (user) => {
  const raw = user?.[USER_COLUMNS.access]
  return Array.isArray(raw) ? raw.filter((k) => PAGE_KEYS.includes(k)) : []
}

export const canOpen = (user, key) => isManager(user) || accessList(user).includes(key)

// First page the user may open (used for redirects), or null
export const firstAllowedHref = (user) => PAGE_ACCESS.find((p) => canOpen(user, p.key))?.href ?? null

export function useAuth() {
  const { user, logout, refreshUser } = useMasterAuth()
  return { user, logout, refresh: refreshUser }
}
