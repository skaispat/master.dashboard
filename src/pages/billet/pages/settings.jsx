import { useCallback, useEffect, useMemo, useState } from "react"
import { RefreshCw, Save } from "lucide-react"
import { Badge, Button, Card, CardHeader, EmptyState, PageHeader, Table, Td, Th } from "../components/ui/index.jsx"
import { toast } from "../components/ui/toaster.jsx"
import { supabase } from "../lib/supabase.js"
import { USERS_TABLE, USER_COLUMNS, USER_SELECT, accessList, isInactive, isManager, useAuth } from "../lib/auth.jsx"
import { PAGE_ACCESS, PAGE_GROUPS } from "../lib/pages.js"

const C = USER_COLUMNS
// Table columns in display order: single pages, plus each group as a parent
// column followed by its subpage columns.
const COLUMNS = (() => {
  const cols = []
  const doneGroups = new Set()
  for (const p of PAGE_ACCESS) {
    if (!p.group) cols.push({ type: "page", ...p })
    else if (!doneGroups.has(p.group)) {
      doneGroups.add(p.group)
      const group = PAGE_GROUPS.find((g) => g.key === p.group)
      const children = PAGE_ACCESS.filter((c) => c.group === p.group)
      cols.push({ type: "group", ...group, children: children.map((c) => c.key) })
      children.forEach((c) => cols.push({ type: "sub", ...c }))
    }
  }
  return cols
})()

const sameSet = (a, b) => a.length === b.length && a.every((k) => b.includes(k))

// Settings: super admin / admin give page access to every other user.
// The choice is stored in users.billet_page_access (jsonb array of page keys).
export default function SettingsPage() {
  const { user: me, refresh } = useAuth()
  const [users, setUsers] = useState(null)
  const [draft, setDraft] = useState({}) // user id -> unsaved list of page keys
  const [savingId, setSavingId] = useState(null)
  const [error, setError] = useState("")

  const load = useCallback(async () => {
    setError("")
    const { data, error: err } = await supabase.from(USERS_TABLE).select(USER_SELECT).order(C.username)
    if (err) setError(err.message)
    else {
      setUsers(data.filter((u) => !isInactive(u)))
      setDraft({})
    }
  }, [])

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load()
  }, [load])

  const current = (u) => draft[u[C.id]] ?? accessList(u)
  const dirty = (u) => draft[u[C.id]] && !sameSet(draft[u[C.id]], accessList(u))

  const toggle = (u, key) => {
    const list = current(u)
    setDraft((d) => ({ ...d, [u[C.id]]: list.includes(key) ? list.filter((k) => k !== key) : [...list, key] }))
  }

  // Group checkbox: give / remove every subpage of the group at once
  const toggleGroup = (u, childKeys) => {
    const list = current(u)
    const all = childKeys.every((k) => list.includes(k))
    setDraft((d) => ({
      ...d,
      [u[C.id]]: all ? list.filter((k) => !childKeys.includes(k)) : [...new Set([...list, ...childKeys])],
    }))
  }

  const setAll = (u, on) => setDraft((d) => ({ ...d, [u[C.id]]: on ? PAGE_ACCESS.map((p) => p.key) : [] }))

  const save = async (u) => {
    setSavingId(u[C.id])
    try {
      const { error: err } = await supabase
        .from(USERS_TABLE)
        .update({ [C.access]: current(u) })
        .eq(C.id, u[C.id])
      if (err) throw new Error(err.message)
      toast({ title: "Access saved", description: u[C.username] })
      await load()
      if (u[C.id] === me[C.id]) await refresh()
    } catch (e) {
      toast({ title: "Save failed", description: e.message, variant: "destructive" })
    } finally {
      setSavingId(null)
    }
  }

  const rows = useMemo(() => users || [], [users])

  return (
    <>
      <PageHeader
        title="Settings"
        description="Choose which pages each user can open"
        actions={
          <Button variant="outline" size="sm" onClick={load}>
            <RefreshCw className="h-4 w-4" />
            <span className="hidden sm:inline">Refresh</span>
          </Button>
        }
      />

      <Card>
        <CardHeader title="User page access" description="Admins and super admins always have access to every page" />
        {error ? (
          <p className="p-4 text-sm text-red-600">{error}</p>
        ) : users === null ? (
          <p className="p-4 text-sm text-slate-500">Loading users…</p>
        ) : rows.length === 0 ? (
          <EmptyState title="No users found" />
        ) : (
          <Table>
            <thead>
              <tr>
                <Th>User</Th>
                <Th>Role</Th>
                <Th>Position</Th>
                {COLUMNS.map((c) => (
                  <Th key={c.key} className={c.type === "sub" ? "text-center normal-case" : "text-center"}>
                    {c.type === "sub" ? `↳ ${c.label}` : c.label}
                  </Th>
                ))}
                <Th />
              </tr>
            </thead>
            <tbody>
              {rows.map((u) => {
                const manager = isManager(u)
                const list = current(u)
                return (
                  <tr key={u[C.id]}>
                    <Td className="font-medium text-slate-900">{u[C.username]}</Td>
                    <Td>{u[C.role] || "—"}</Td>
                    <Td>{u[C.position] || "—"}</Td>
                    {manager ? (
                      <Td colSpan={COLUMNS.length} className="text-center">
                        <Badge variant="info">Full access</Badge>
                      </Td>
                    ) : (
                      COLUMNS.map((c) => {
                        const selected = c.type === "group" ? c.children.filter((k) => list.includes(k)).length : 0
                        return (
                          <Td key={c.key} className={c.type === "sub" ? "bg-slate-50/60 text-center" : "text-center"}>
                            <input
                              type="checkbox"
                              className="h-4 w-4 accent-red-600"
                              checked={c.type === "group" ? selected === c.children.length : list.includes(c.key)}
                              ref={
                                c.type === "group"
                                  ? (el) => el && (el.indeterminate = selected > 0 && selected < c.children.length)
                                  : undefined
                              }
                              onChange={() => (c.type === "group" ? toggleGroup(u, c.children) : toggle(u, c.key))}
                              aria-label={`${c.label} for ${u[C.username]}`}
                            />
                          </Td>
                        )
                      })
                    )}
                    <Td className="text-right">
                      {!manager && (
                        <div className="flex justify-end gap-1.5">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => setAll(u, list.length !== PAGE_ACCESS.length)}
                          >
                            {list.length === PAGE_ACCESS.length ? "Clear" : "All"}
                          </Button>
                          <Button size="sm" disabled={!dirty(u)} loading={savingId === u[C.id]} onClick={() => save(u)}>
                            <Save className="h-3.5 w-3.5" />
                            Save
                          </Button>
                        </div>
                      )}
                    </Td>
                  </tr>
                )
              })}
            </tbody>
          </Table>
        )}
      </Card>
    </>
  )
}
