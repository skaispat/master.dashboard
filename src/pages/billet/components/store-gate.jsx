import { useEffect, useState } from "react"
import { AlertTriangle, Loader2 } from "lucide-react"
import { initStore } from "../lib/billet-store.js"
import { isSupabaseConfigured } from "../lib/supabase.js"

// Loads every table from Supabase before the app renders, so the pages can
// read from the in-memory cache synchronously.
export default function StoreGate({ children }) {
  const [state, setState] = useState({ status: "loading", error: "" })
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let cancelled = false
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setState({ status: "loading", error: "" })
    initStore().then(
      () => !cancelled && setState({ status: "ready", error: "" }),
      (e) => !cancelled && setState({ status: "error", error: e.message }),
    )
    return () => {
      cancelled = true
    }
  }, [attempt])

  if (state.status === "ready") return children

  if (state.status === "loading") {
    return (
      <div className="flex h-full min-h-[60vh] flex-1 items-center justify-center">
        <Loader2 className="h-5 w-5 animate-spin text-slate-400" />
      </div>
    )
  }

  return (
    <div className="flex h-full min-h-[60vh] flex-1 items-center justify-center bg-slate-50 p-4">
      <div className="max-w-md rounded-lg border border-slate-200 bg-white p-6 text-sm shadow-sm">
        <div className="flex items-center gap-2 font-semibold text-slate-900">
          <AlertTriangle className="h-4 w-4 text-amber-500" />
          Cannot reach the database
        </div>
        <p className="mt-2 text-slate-600">{state.error}</p>
        {!isSupabaseConfigured ? (
          <p className="mt-2 text-slate-600">
            Copy <code>.env.example</code> to <code>.env.local</code>, fill in <code>VITE_SUPABASE_URL</code> and{" "}
            <code>VITE_SUPABASE_ANON_KEY</code>, then restart <code>npm run dev</code>.
          </p>
        ) : (
          <p className="mt-2 text-slate-600">
            Make sure Supabase is running (<code>supabase start</code>) and the migration has been applied.
          </p>
        )}
        <button
          onClick={() => setAttempt((n) => n + 1)}
          className="mt-4 rounded-md bg-red-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-red-700"
        >
          Retry
        </button>
      </div>
    </div>
  )
}
