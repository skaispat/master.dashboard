import { useCallback, useEffect, useMemo, useState } from "react"
import { Download, FileSpreadsheet, RefreshCw } from "lucide-react"
import { Badge, Button, Card, CardHeader, EmptyState, Field, Input, PageHeader, Select, Table, Td, Th } from "../components/ui/index.jsx"
import { computeLiquid, downloadJson, getCompletedProductionRecords } from "../lib/billet-store.js"
import { formatShiftDate } from "../lib/utils.jsx"

// Plant rules (see computeLiquid in billet-store.js):
//   Liquid Qty (MT) = Yield (%) x Consumption (MT) / 100
//   Liquid Amount   = Consumption (MT) x Rate

const fmt = (v, d = 2) =>
  v === null || v === undefined ? "—" : Number(v).toLocaleString("en-IN", { minimumFractionDigits: d, maximumFractionDigits: d })

const VIEWS = [
  { value: "heat", label: "Heat summary" },
  { value: "material", label: "Material detail" },
]

const loadRecords = () => getCompletedProductionRecords().map((r) => ({ record: r, liquid: computeLiquid(r) }))

function downloadCsv(filename, header, rows) {
  const cell = (v) => {
    const s = v === null || v === undefined ? "" : String(v)
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
  }
  const csv = [header, ...rows].map((r) => r.map(cell).join(",")).join("\r\n")
  // BOM so Excel opens it as UTF-8
  const blob = new Blob(["﻿" + csv], { type: "text/csv;charset=utf-8" })
  const url = URL.createObjectURL(blob)
  const a = document.createElement("a")
  a.href = url
  a.download = filename
  a.click()
  URL.revokeObjectURL(url)
}

export default function ReportPage() {
  const [items, setItems] = useState(loadRecords)
  const [view, setView] = useState("heat")
  const [from, setFrom] = useState("")
  const [to, setTo] = useState("")
  const [query, setQuery] = useState("")

  const reload = useCallback(() => setItems(loadRecords()), [])
  useEffect(() => {
    window.addEventListener("storage", reload)
    return () => window.removeEventListener("storage", reload)
  }, [reload])

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase()
    return items
      .filter(({ record: r }) => (!from || r.shiftDate >= from) && (!to || r.shiftDate <= to))
      .filter(({ record: r }) => !needle || [r.heatNumber, r.brand, r.size].some((v) => String(v ?? "").toLowerCase().includes(needle)))
      .sort((a, b) => (b.record.shiftDate || "").localeCompare(a.record.shiftDate || "") || String(b.record.heatNumber).localeCompare(String(a.record.heatNumber)))
  }, [items, from, to, query])

  const heatRows = filtered.map(({ record: r, liquid: l }) => ({ r, l }))
  const materialRows = filtered.flatMap(({ record: r, liquid: l }) => l.rows.map((m) => ({ r, m })))

  const totals = useMemo(() => {
    const consumption = heatRows.reduce((t, { l }) => t + l.totalConsumption, 0)
    const liquidQty = heatRows.reduce((t, { l }) => t + l.liquidQty, 0)
    const liquidAmount = heatRows.reduce((t, { l }) => t + l.liquidAmount, 0)
    return { consumption, liquidQty, liquidAmount, yieldPct: consumption ? (liquidQty / consumption) * 100 : 0 }
  }, [heatRows])

  const exportCsv = () => {
    const stamp = new Date().toISOString().slice(0, 10)
    if (view === "heat") {
      downloadCsv(
        `liquid-report-heats-${stamp}.csv`,
        ["Heat Number", "Shift Date", "Brand", "Size", "Consumption (MT)", "Liquid Qty (MT)", "Yield (%)", "Liquid Amount"],
        [
          ...heatRows.map(({ r, l }) => [r.heatNumber, r.shiftDate, r.brand, r.size, l.totalConsumption.toFixed(3), l.liquidQty.toFixed(3), l.yieldPct.toFixed(2), l.liquidAmount.toFixed(2)]),
          ["TOTAL", "", "", "", totals.consumption.toFixed(3), totals.liquidQty.toFixed(3), totals.yieldPct.toFixed(2), totals.liquidAmount.toFixed(2)],
        ],
      )
    } else {
      downloadCsv(
        `liquid-report-materials-${stamp}.csv`,
        ["Heat Number", "Shift Date", "Brand", "Size", "Material", "Consumption (MT)", "Yield (%)", "Rate", "Liquid Qty (MT)", "Liquid Amount"],
        materialRows.map(({ r, m }) => [
          r.heatNumber, r.shiftDate, r.brand, r.size, m.label,
          m.consumption.toFixed(3), m.yieldPct ?? "", m.rate ?? "",
          m.liquidQty === null ? "" : m.liquidQty.toFixed(3),
          m.liquidAmount === null ? "" : m.liquidAmount.toFixed(2),
        ]),
      )
    }
  }

  const exportJson = () =>
    downloadJson(
      `liquid-report-${new Date().toISOString().slice(0, 10)}.json`,
      JSON.stringify(
        heatRows.map(({ r, l }) => ({
          heatNumber: r.heatNumber, shiftDate: r.shiftDate, brand: r.brand, size: r.size,
          consumptionMt: l.totalConsumption, liquidQtyMt: l.liquidQty, yieldPct: l.yieldPct, liquidAmount: l.liquidAmount,
          materials: l.rows.map((m) => ({ material: m.label, consumption: m.consumption, yieldPct: m.yieldPct, rate: m.rate, liquidQty: m.liquidQty, liquidAmount: m.liquidAmount })),
        })),
        null,
        2,
      ),
    )

  const count = view === "heat" ? heatRows.length : materialRows.length

  return (
    <>
      <PageHeader
        title="Liquid Report"
        description="Liquid Qty = Yield % × Consumption · Liquid Amount = Consumption × Rate"
        actions={
          <>
            <Button variant="outline" size="sm" onClick={reload}>
              <RefreshCw className="h-4 w-4" />
              <span className="hidden sm:inline">Refresh</span>
            </Button>
            <Button variant="outline" size="sm" onClick={exportJson} disabled={count === 0}>
              <Download className="h-4 w-4" />
              <span className="hidden sm:inline">JSON</span>
            </Button>
            <Button size="sm" onClick={exportCsv} disabled={count === 0}>
              <FileSpreadsheet className="h-4 w-4" />
              Export CSV
            </Button>
          </>
        }
      />

      <Card className="mb-4 p-3">
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          <Field label="View" htmlFor="view">
            <Select id="view" value={view} onChange={(e) => setView(e.target.value)}>
              {VIEWS.map((v) => (
                <option key={v.value} value={v.value}>{v.label}</option>
              ))}
            </Select>
          </Field>
          <Field label="From (production day)" htmlFor="from">
            <Input id="from" type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
          </Field>
          <Field label="To (production day)" htmlFor="to">
            <Input id="to" type="date" value={to} onChange={(e) => setTo(e.target.value)} />
          </Field>
          <Field label="Search" htmlFor="q">
            <Input id="q" placeholder="Heat, brand, size" value={query} onChange={(e) => setQuery(e.target.value)} />
          </Field>
        </div>
      </Card>

      <Card>
        <CardHeader
          title={view === "heat" ? "Per heat" : "Per heat and material"}
          description={`${heatRows.length} heat(s) · Consumption ${fmt(totals.consumption)} MT · Liquid ${fmt(totals.liquidQty)} MT (${fmt(totals.yieldPct)}%) · Amount ${fmt(totals.liquidAmount)}`}
        />
        {count === 0 ? (
          <EmptyState icon={FileSpreadsheet} title="No completed heats for this filter" />
        ) : view === "heat" ? (
          <Table>
            <thead>
              <tr>
                <Th>Heat</Th><Th>Production day</Th><Th>Brand</Th><Th>Size</Th>
                <Th className="text-right">Consumption (MT)</Th><Th className="text-right">Liquid Qty (MT)</Th>
                <Th className="text-right">Yield %</Th><Th className="text-right">Liquid Amount</Th><Th />
              </tr>
            </thead>
            <tbody>
              {heatRows.map(({ r, l }) => (
                <tr key={r.id}>
                  <Td className="font-medium text-slate-900">{r.heatNumber}</Td>
                  <Td>{formatShiftDate(r.shiftDate)}</Td>
                  <Td>{r.brand}</Td>
                  <Td>{r.size}</Td>
                  <Td className="text-right">{fmt(l.totalConsumption, 3)}</Td>
                  <Td className="text-right">{fmt(l.liquidQty, 3)}</Td>
                  <Td className="text-right">{fmt(l.yieldPct)}</Td>
                  <Td className="text-right">{fmt(l.liquidAmount)}</Td>
                  <Td>{!l.complete && <Badge variant="warning">Yield / rate missing</Badge>}</Td>
                </tr>
              ))}
              <tr className="bg-slate-50 font-semibold">
                <Td colSpan={4}>Total</Td>
                <Td className="text-right">{fmt(totals.consumption, 3)}</Td>
                <Td className="text-right">{fmt(totals.liquidQty, 3)}</Td>
                <Td className="text-right">{fmt(totals.yieldPct)}</Td>
                <Td className="text-right">{fmt(totals.liquidAmount)}</Td>
                <Td />
              </tr>
            </tbody>
          </Table>
        ) : (
          <Table>
            <thead>
              <tr>
                <Th>Heat</Th><Th>Production day</Th><Th>Material</Th>
                <Th className="text-right">Consumption (MT)</Th><Th className="text-right">Yield %</Th><Th className="text-right">Rate</Th>
                <Th className="text-right">Liquid Qty (MT)</Th><Th className="text-right">Liquid Amount</Th>
              </tr>
            </thead>
            <tbody>
              {materialRows.map(({ r, m }) => (
                <tr key={`${r.id}-${m.key}`}>
                  <Td className="font-medium text-slate-900">{r.heatNumber}</Td>
                  <Td>{formatShiftDate(r.shiftDate)}</Td>
                  <Td>{m.label}</Td>
                  <Td className="text-right">{fmt(m.consumption, 3)}</Td>
                  <Td className="text-right">{fmt(m.yieldPct)}</Td>
                  <Td className="text-right">{fmt(m.rate)}</Td>
                  <Td className="text-right">{fmt(m.liquidQty, 3)}</Td>
                  <Td className="text-right">{fmt(m.liquidAmount)}</Td>
                </tr>
              ))}
            </tbody>
          </Table>
        )}
      </Card>
    </>
  )
}
