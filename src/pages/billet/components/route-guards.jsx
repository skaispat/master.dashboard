import { Navigate, Outlet } from "react-router-dom"
import { ShieldOff } from "lucide-react"
import { canOpen, firstAllowedHref, isManager, useAuth } from "../lib/auth.jsx"
import StoreGate from "./store-gate.jsx"

// The master route already guarantees a signed-in user with Billet access;
// data loads only after that.
export function RequireAuth() {
  return (
    <StoreGate>
      <Outlet />
    </StoreGate>
  )
}

function NoAccess({ message }) {
  return (
    <div className="mx-auto mt-16 max-w-sm rounded-lg border border-slate-200 bg-white p-6 text-center shadow-sm">
      <ShieldOff className="mx-auto h-6 w-6 text-slate-400" />
      <p className="mt-3 text-sm font-semibold text-slate-900">No access</p>
      <p className="mt-1 text-sm text-slate-500">{message}</p>
    </div>
  )
}

// Page-level access: `pageKey` is one of PAGE_ACCESS, `managerOnly` is for Settings etc.
export function RequirePage({ pageKey, managerOnly = false, children }) {
  const { user } = useAuth()
  const allowed = managerOnly ? isManager(user) : canOpen(user, pageKey)
  if (allowed) return children

  const fallback = firstAllowedHref(user)
  if (fallback) return <Navigate to={fallback} replace />
  return <NoAccess message="Your account has no Billet Tracker pages assigned yet. Ask an admin to give you access." />
}
