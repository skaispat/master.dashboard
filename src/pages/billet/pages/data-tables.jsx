import { useCallback, useEffect, useMemo, useState } from "react"
import { Link, useParams } from "react-router-dom"
import { ChevronRight, Database, Download, RefreshCw, Search, Trash2 } from "lucide-react"
import { Button, Card, EmptyState, Input, PageHeader, Table, Td, Th } from "../components/ui/index.jsx"
import { useToast } from "../components/ui/toaster.jsx"
import { refreshStore } from "../lib/billet-store.js"
import { supabase } from "../lib/supabase.js"
import { DB_TABLES } from "../lib/db-tables.js"
import { formatDateTime } from "../lib/utils.jsx"

const ROW_LIMIT = 1000

const ISO_TS = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

function Cell({ value }) {
  if (value === null || value === undefined || value === "") return <span className="text-slate-300">—</span>
  if (typeof value === "boolean") return value ? "Yes" : "No"
  if (typeof value === "string" && ISO_TS.test(value)) return formatDateTime(value)
  if (typeof value === "string" && UUID.test(value)) return <span title={value} className="font-mono text-xs">{value.slice(0, 8)}…</span>
  if (typeof value === "object") return <span className="font-mono text-xs">{JSON.stringify(value)}</span>
  return String(value)
}

const csvEscape = (v) => {
  const s = v === null || v === undefined ? "" : String(v)
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}

function TablesIndex() {
  const [counts, setCounts] = useState({})

  useEffect(() => {
    let cancelled = false
    Promise.all(
      DB_TABLES.map(async (t) => {
        const { count } = await supabase.from(t.name).select("*", { count: "exact", head: true })
        return [t.name, count]
      }),
    ).then((entries) => !cancelled && setCounts(Object.fromEntries(entries)))
    return () => {
      cancelled = true
    }
  }, [])

  return (
    <>
      <PageHeader title="Database Tables" description="Browse the data stored in Supabase" />
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {DB_TABLES.map((t) => (
          <Link key={t.name} to={`/billet/tables/${t.name}`} className="group">
            <Card className="h-full p-4 transition-colors group-hover:border-red-300">
              <div className="flex items-center justify-between">
                <span className="flex h-8 w-8 items-center justify-center rounded-md bg-red-50 text-red-600">
                  <Database className="h-4 w-4" />
                </span>
                <span className="text-xs font-medium text-slate-400">{counts[t.name] ?? "…"} rows</span>
              </div>
              <h2 className="mt-3 text-sm font-semibold text-slate-900">{t.label}</h2>
              <p className="mt-0.5 font-mono text-[11px] text-slate-400">{t.name}</p>
              <div className="mt-2 flex items-center justify-between text-xs">
                <span className="text-slate-500">{t.description}</span>
                <ChevronRight className="h-4 w-4 shrink-0 text-slate-400 transition-transform group-hover:translate-x-0.5" />
              </div>
            </Card>
          </Link>
        ))}
      </div>
    </>
  )
}

function TableView({ config }) {
  const { toast } = useToast()
  const [rows, setRows] = useState(null)
  const [error, setError] = useState("")
  const [query, setQuery] = useState("")
  const [busy, setBusy] = useState(false)

  const load = useCallback(async () => {
    setError("")
    let q = supabase.from(config.name).select("*").limit(ROW_LIMIT)
    if (config.orderBy) q = q.order(config.orderBy, { ascending: false })
    const { data, error: err } = await q
    if (err) setError(err.message)
    else setRows(data)
  }, [config])

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setRows(null)
    setQuery("")
    load()
    window.addEventListener("storage", load) // realtime refreshes fire this
    return () => window.removeEventListener("storage", load)
  }, [load])

  const columns = useMemo(() => (rows?.length ? Object.keys(rows[0]) : []), [rows])
  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase()
    if (!rows || !needle) return rows
    return rows.filter((r) => Object.values(r).some((v) => String(v ?? "").toLowerCase().includes(needle)))
  }, [rows, query])

  const handleDelete = async (row) => {
    const what = row.heat_number || row.id || config.name
    const cascade = config.name === "production_records" ? "\n\nThis also deletes its lab tests and receiving record." : ""
    if (!window.confirm(`Delete this row (${what})?${cascade}\n\nThis cannot be undone.`)) return
    setBusy(true)
    try {
      let q = supabase.from(config.name).delete()
      for (const k of config.key) q = q.eq(k, row[k])
      const { error: err } = await q
      if (err) throw new Error(err.message)
      await refreshStore()
      toast({ title: "Row deleted", description: config.label })
    } catch (e) {
      toast({ title: "Delete failed", description: e.message, variant: "destructive" })
    } finally {
      setBusy(false)
    }
  }

  const exportCsv = () => {
    const lines = [columns.join(","), ...filtered.map((r) => columns.map((c) => csvEscape(r[c])).join(","))]
    const blob = new Blob([lines.join("\n")], { type: "text/csv" })
    const a = document.createElement("a")
    a.href = URL.createObjectURL(blob)
    a.download = `${config.name}.csv`
    a.click()
    URL.revokeObjectURL(a.href)
  }

  return (
    <>
      <PageHeader
        title={config.label}
        description={`${config.name} · ${config.description}`}
        actions={
          <>
            <Link to="/billet/tables" className="inline-flex h-8 items-center rounded-md px-2 text-xs text-slate-600 hover:bg-slate-100">
              All tables
            </Link>
            <Button variant="outline" size="sm" onClick={load}>
              <RefreshCw className="h-4 w-4" />
              <span className="hidden sm:inline">Refresh</span>
            </Button>
            <Button variant="outline" size="sm" onClick={exportCsv} disabled={!filtered?.length}>
              <Download className="h-4 w-4" />
              <span className="hidden sm:inline">CSV</span>
            </Button>
          </>
        }
      />

      <Card>
        <div className="flex items-center gap-2 border-b border-slate-200 p-3">
          <Search className="h-4 w-4 text-slate-400" />
          <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search rows…" className="max-w-xs" />
          <span className="ml-auto text-xs text-slate-500">
            {filtered ? `${filtered.length} of ${rows.length}` : ""}
            {rows?.length === ROW_LIMIT ? ` (first ${ROW_LIMIT})` : ""}
          </span>
        </div>

        {error ? (
          <EmptyState icon={Database} title="Could not load table" description={error} />
        ) : rows === null ? (
          <p className="p-6 text-sm text-slate-500">Loading…</p>
        ) : rows.length === 0 ? (
          <EmptyState icon={Database} title="No rows yet" description="Data will appear here once it is entered." />
        ) : (
          <Table>
            <thead>
              <tr>
                {columns.map((c) => (
                  <Th key={c} className="whitespace-nowrap font-mono text-[11px]">
                    {c}
                  </Th>
                ))}
                {config.key && <Th className="text-right">Action</Th>}
              </tr>
            </thead>
            <tbody>
              {filtered.map((row, i) => (
                <tr key={config.key ? config.key.map((k) => row[k]).join("|") : i} className="hover:bg-slate-50">
                  {columns.map((c) => (
                    <Td key={c} className="whitespace-nowrap">
                      <Cell value={row[c]} />
                    </Td>
                  ))}
                  {config.key && (
                    <Td className="text-right">
                      <Button size="sm" variant="ghost" disabled={busy} onClick={() => handleDelete(row)} aria-label="Delete row">
                        <Trash2 className="h-4 w-4 text-red-500" />
                      </Button>
                    </Td>
                  )}
                </tr>
              ))}
            </tbody>
          </Table>
        )}
      </Card>
    </>
  )
}

export default function DataTablesPage() {
  const { table } = useParams()
  if (!table) return <TablesIndex />
  const config = DB_TABLES.find((t) => t.name === table)
  if (!config) {
    return (
      <EmptyState icon={Database} title="Unknown table" description={<Link to="/billet/tables" className="text-red-600 hover:underline">Back to all tables</Link>} />
    )
  }
  return <TableView key={config.name} config={config} />
}
