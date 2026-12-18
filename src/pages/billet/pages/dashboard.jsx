import { useState, useEffect, useCallback, useMemo } from "react"
import { Link } from "react-router-dom"
import { Bar, CartesianGrid, ComposedChart, Legend, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts"
import {
  BarChart3,
  ChevronRight,
  ClipboardList,
  FlaskConical,
  Layers,
  Package,
  PackageCheck,
  Recycle,
  RefreshCw,
  Sigma,
} from "lucide-react"
import { Button, Card, CardHeader, EmptyState, PageHeader, Select, StatCard } from "../components/ui/index.jsx"
import {
  MATERIALS,
  getCompletedProductionRecords,
  getInProgressProductionRecords,
  getPendingLabTesting,
  getPendingReceiving,
  getReceivingRecords,
  getShiftInfo,
} from "../lib/billet-store.js"
import { formatShiftDateShort } from "../lib/utils.jsx"

const num = (value) => Number.parseFloat(value) || 0
const mt = (value) => `${value.toFixed(2)} MT`

// Production day ("YYYY-MM-DD") N days before the current production day
const shiftDateDaysAgo = (days) => {
  const d = new Date()
  d.setDate(d.getDate() - days)
  return getShiftInfo(d).shiftDate
}

const TIME_RANGES = [
  { value: "all", label: "All time" },
  { value: "today", label: "Current shift" },
  { value: "week", label: "Last 7 days" },
  { value: "month", label: "Last 30 days" },
]

const MATERIAL_COLORS = {
  drclo: "#2563eb",
  lumps: "#7c3aed",
  pdri: "#0d9488",
  scrap: "#f59e0b",
  pigIron: "#64748b",
  siMn: "#e11d48",
}

// Every page of the app, shown as a launcher at the top of the home dashboard
// const APP_PAGES = [
//   { name: "Phos Entry", description: "Record phos per material", href: "/billet/workflow/entry/phos", icon: ClipboardList, access: "phos" },
//   { name: "Yield & Rate", description: "Yield and rate per material", href: "/billet/workflow/entry/yield-rate", icon: BarChart3, access: "yield-rate" },
//   { name: "Consumption", description: "Consumption and heat numbers", href: "/billet/workflow/entry/consumption", icon: Factory, access: "consumption" },
//   { name: "Lab Testing", description: "Chemical analysis of heats", href: "/billet/workflow/lab-testing", icon: FlaskConical, access: "lab-testing" },
//   { name: "Billet Receiving", description: "Receive lab-passed billets", href: "/billet/workflow/receiving", icon: PackageCheck, access: "receiving" },
//   { name: "Liquid Report", description: "Liquid qty and amount, with export", href: "/billet/reports", icon: Sigma, access: "report" },
//   { name: "Database Tables", description: "Browse every Supabase table", href: "/billet/tables", icon: Database, managerOnly: true },
// ]

const loadData = () => ({
  production: getCompletedProductionRecords(),
  inProgress: getInProgressProductionRecords().length,
  receiving: getReceivingRecords(),
  pendingReceiving: getPendingReceiving().length,
  pendingLabTesting: getPendingLabTesting().length,
})

export default function DashboardPage() {
  const [timeRange, setTimeRange] = useState("all")
  const [data, setData] = useState(loadData)

  const reload = useCallback(() => setData(loadData()), [])

  // Keep in sync when another tab changes the data
  useEffect(() => {
    window.addEventListener("storage", reload)
    return () => window.removeEventListener("storage", reload)
  }, [reload])

  const stats = useMemo(() => {
    // Filter by production day so a heat always counts toward its own shift
    const fromShift =
      timeRange === "today"
        ? getShiftInfo().shiftDate
        : timeRange === "week"
          ? shiftDateDaysAgo(6)
          : timeRange === "month"
            ? shiftDateDaysAgo(29)
            : null
    const inRange = (r) => !fromShift || (r.shiftDate && r.shiftDate >= fromShift)

    const production = data.production.filter(inRange)
    const receiving = data.receiving.filter(inRange)

    const charge = (r) => num(r.totalConsumptionMt)
    const totalCharge = production.reduce((sum, r) => sum + charge(r), 0)
    const totalScrap = production.reduce((sum, r) => sum + num(r.consumption?.scrap), 0)
    const totalReceiving = receiving.reduce((sum, r) => sum + num(r.receivingQtyMt), 0)
    // Charge-weighted average phos across heats
    const avgPhos = totalCharge
      ? production.reduce((sum, r) => sum + num(r.avgPhos) * charge(r), 0) / totalCharge
      : 0

    // One stacked bar per production day (08:00 -> 08:00), last 30 days shown
    const byDay = new Map()
    for (const r of production) {
      const day =
        byDay.get(r.shiftDate) ||
        Object.assign(
          { shiftDate: r.shiftDate, heats: 0, charge: 0, phosWeighted: 0 },
          Object.fromEntries(MATERIALS.map((m) => [m.key, 0])),
        )
      for (const m of MATERIALS) day[m.key] += num(r.consumption?.[m.key])
      day.heats += 1
      day.charge += charge(r)
      day.phosWeighted += num(r.avgPhos) * charge(r)
      byDay.set(r.shiftDate, day)
    }
    const graphData = [...byDay.values()]
      .sort((a, b) => a.shiftDate.localeCompare(b.shiftDate))
      .slice(-30)
      .map((d) => ({
        ...d,
        name: formatShiftDateShort(d.shiftDate),
        avgPhos: d.charge ? d.phosWeighted / d.charge : 0,
      }))

    return {
      heats: production.length,
      totalCharge,
      totalScrap,
      totalReceiving,
      avgPhos,
      receivingCount: receiving.length,
      graphData,
    }
  }, [data, timeRange])

  const totalPending = data.inProgress + data.pendingReceiving + data.pendingLabTesting

  return (
    <>
      <PageHeader
        title="Dashboard"
        description="Charge mix, phos and workflow overview"
        actions={
          <>
            <Select
              value={timeRange}
              onChange={(e) => setTimeRange(e.target.value)}
              className="h-8 w-auto py-1 text-xs"
              aria-label="Time range"
            >
              {TIME_RANGES.map((r) => (
                <option key={r.value} value={r.value}>
                  {r.label}
                </option>
              ))}
            </Select>
            <Button variant="outline" size="sm" onClick={reload}>
              <RefreshCw className="h-4 w-4" />
              <span className="hidden sm:inline">Refresh</span>
            </Button>
          </>
        }
      />

      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
        <StatCard label="Heats" value={stats.heats} sub="Completed production" icon={Layers} tone="blue" />
        <StatCard
          label="Total Charge"
          value={mt(stats.totalCharge)}
          sub="Total consumption"
          icon={Sigma}
          tone="violet"
        />
        <StatCard
          label="Scrap Consumed"
          value={mt(stats.totalScrap)}
          sub={`${stats.totalCharge ? ((stats.totalScrap / stats.totalCharge) * 100).toFixed(1) : "0"}% of charge`}
          icon={Recycle}
          tone="amber"
        />
        <StatCard
          label="Average Phos"
          value={stats.avgPhos.toFixed(3)}
          sub="Charge-weighted"
          icon={FlaskConical}
          tone="red"
        />
        <StatCard
          label="Total Receiving Qty"
          value={mt(stats.totalReceiving)}
          sub={`${stats.receivingCount} receipts`}
          icon={Package}
          tone="teal"
        />
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader title="Charge Mix & Average Phos" description="Consumption per production day (08:00 to 08:00)" />
          {stats.graphData.length === 0 ? (
            <EmptyState icon={BarChart3} title="No completed heats for this period" />
          ) : (
            <div className="h-72 p-2 sm:h-80 sm:p-4">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={stats.graphData} margin={{ top: 8, right: 4, left: -12, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                  <XAxis dataKey="name" tick={{ fontSize: 11, fill: "#64748b" }} tickLine={false} axisLine={false} />
                  <YAxis yAxisId="mt" tick={{ fontSize: 11, fill: "#64748b" }} tickLine={false} axisLine={false} />
                  <YAxis
                    yAxisId="phos"
                    orientation="right"
                    domain={[0, "auto"]}
                    tick={{ fontSize: 11, fill: "#64748b" }}
                    tickFormatter={(v) => v.toFixed(3)}
                    tickLine={false}
                    axisLine={false}
                  />
                  <Tooltip
                    cursor={{ fill: "#f1f5f9" }}
                    contentStyle={{ fontSize: 12, borderRadius: 6, borderColor: "#e2e8f0" }}
                    formatter={(value, name, item) =>
                      item.dataKey === "avgPhos" ? [value.toFixed(3), name] : [`${value.toFixed(2)} MT`, name]
                    }
                    labelFormatter={(label, payload) =>
                      payload?.[0]
                        ? `${label} · ${payload[0].payload.heats} heat(s) · ${payload[0].payload.charge.toFixed(2)} MT`
                        : label
                    }
                  />
                  <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 11 }} />
                  {MATERIALS.map((m, i) => (
                    <Bar
                      key={m.key}
                      yAxisId="mt"
                      dataKey={m.key}
                      name={m.label}
                      stackId="charge"
                      fill={MATERIAL_COLORS[m.key]}
                      maxBarSize={36}
                      radius={i === MATERIALS.length - 1 ? [3, 3, 0, 0] : 0}
                    />
                  ))}
                  <Line
                    yAxisId="phos"
                    type="monotone"
                    dataKey="avgPhos"
                    name="Average Phos"
                    stroke="#0f172a"
                    strokeWidth={2}
                    dot={{ r: 3 }}
                  />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          )}
        </Card>

        <Card>
          <CardHeader title="Pending Tasks" description={`${totalPending} waiting across the workflow`} />
          <div className="divide-y divide-slate-100">
            {[
              {
                label: "Production in progress",
                count: data.inProgress,
                href: "/billet/workflow/entry/consumption",
                icon: ClipboardList,
              },
              {
                label: "Lab Testing",
                count: data.pendingLabTesting,
                href: "/billet/workflow/lab-testing",
                icon: FlaskConical,
              },
              {
                label: "Billet Receiving",
                count: data.pendingReceiving,
                href: "/billet/workflow/receiving",
                icon: PackageCheck,
              },
            ].map((task) => (
              <Link
                key={task.href}
                to={task.href}
                className="flex items-center gap-3 px-4 py-3 transition-colors hover:bg-slate-50"
              >
                <span className="rounded-md bg-slate-100 p-1.5 text-slate-600">
                  <task.icon className="h-4 w-4" />
                </span>
                <span className="flex-1 text-sm text-slate-700">{task.label}</span>
                <span
                  className={
                    task.count > 0
                      ? "rounded-full bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-700"
                      : "rounded-full bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-500"
                  }
                >
                  {task.count}
                </span>
                <ChevronRight className="h-4 w-4 text-slate-400" />
              </Link>
            ))}
          </div>
        </Card>
      </div>
    </>
  )
}
