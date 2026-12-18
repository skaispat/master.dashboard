import { useState, useEffect, useCallback, useRef } from "react"
import { Link } from "react-router-dom"
import { CheckCircle2, ClipboardList } from "lucide-react"
import { useToast } from "../components/ui/toaster.jsx"
import {
  Badge,
  Button,
  Card,
  Dialog,
  EmptyState,
  Field,
  Input,
  Table,
  Tabs,
  Td,
  Th,
} from "../components/ui/index.jsx"
import {
  MATERIALS,
  getCompletedYieldRateRecords,
  getPendingYieldRateRecords,
  isMaterialActive,
  parseMaterialValues,
  saveProductionYieldRate,
} from "../lib/billet-store.js"
import { formatDateTime } from "../lib/utils.jsx"

const EMPTY_MATERIALS = Object.fromEntries(MATERIALS.map((m) => [m.key, ""]))

const loadState = () => ({
  pending: getPendingYieldRateRecords(),
  completed: getCompletedYieldRateRecords().reverse(),
})

export default function YieldRatePage() {
  const { toast } = useToast()
  const saving = useRef(false)

  const [{ pending, completed }, setState] = useState(loadState)
  const [activeTab, setActiveTab] = useState("pending")
  // dialog: null | { mode: "edit" | "view", record }
  const [dialog, setDialog] = useState(null)
  const [yieldValues, setYieldValues] = useState(EMPTY_MATERIALS)
  const [rateValues, setRateValues] = useState(EMPTY_MATERIALS)

  const reload = useCallback(() => setState(loadState()), [])

  useEffect(() => {
    window.addEventListener("storage", reload)
    return () => window.removeEventListener("storage", reload)
  }, [reload])

  const closeDialog = useCallback(() => setDialog(null), [])

  const openEntry = (record) => {
    setYieldValues(EMPTY_MATERIALS)
    setRateValues(EMPTY_MATERIALS)
    setDialog({ mode: "edit", record })
  }

  const showError = (description) => toast({ title: "Please check the form", description, variant: "destructive" })

  const handleSubmit = async (e) => {
    e.preventDefault()
    const record = dialog?.record
    if (!record) return

    const { parsed: parsedYield, invalid: invalidYield } = parseMaterialValues(yieldValues, {
      required: true,
      emptyAsNull: true,
      activePhos: record.phos,
      max: 100,
    })
    if (invalidYield.length) return showError(`Enter a valid yield (0–100%) for: ${invalidYield.join(", ")}`)

    const { parsed: parsedRate, invalid: invalidRate } = parseMaterialValues(rateValues, {
      required: true,
      emptyAsNull: true,
      activePhos: record.phos,
    })
    if (invalidRate.length) return showError(`Enter a valid rate for: ${invalidRate.join(", ")}`)

    if (saving.current) return
    saving.current = true
    try {
      const updated = await saveProductionYieldRate(record.id, {
        yield: parsedYield,
        rate: parsedRate,
      })
      toast({
        title: "Yield & Rate saved",
        description: `${updated.brand} · ${updated.size} updated`,
      })
      setDialog(null)
      reload()
    } catch (error) {
      showError(error.message)
    } finally {
      saving.current = false
    }
  }

  const record = dialog?.record

  return (
    <>
      <Card>
        <Tabs
          value={activeTab}
          onChange={setActiveTab}
          tabs={[
            { value: "pending", label: "Pending Yield & Rate", count: pending.length },
            { value: "completed", label: "Entered Yield & Rate", count: completed.length },
          ]}
        />

        {activeTab === "pending" ? (
          pending.length === 0 ? (
            <EmptyState
              icon={ClipboardList}
              title="No phos records awaiting Yield & Rate"
              description={
                <>
                  Create records in{" "}
                  <Link to="/billet/workflow/entry/phos" className="font-medium text-red-600 hover:underline">
                    Phos Entry
                  </Link>{" "}
                  first.
                </>
              }
            />
          ) : (
            <Table>
              <thead>
                <tr>
                  <Th>Brand</Th>
                  <Th>Grade</Th>
                  <Th className="hidden sm:table-cell">Phos Entered</Th>
                  <Th>Status</Th>
                  <Th className="text-right">Action</Th>
                </tr>
              </thead>
              <tbody>
                {pending.map((r) => (
                  <tr key={r.id} className="hover:bg-slate-50">
                    <Td className="font-medium text-slate-900">{r.brand}</Td>
                    <Td>{r.size}</Td>
                    <Td className="hidden sm:table-cell">{formatDateTime(r.phosEnteredAt || r.createdAt)}</Td>
                    <Td>
                      <Badge variant="warning">Pending Yield & Rate</Badge>
                    </Td>
                    <Td className="text-right">
                      <Button size="sm" onClick={() => openEntry(r)}>
                        Enter Yield & Rate
                      </Button>
                    </Td>
                  </tr>
                ))}
              </tbody>
            </Table>
          )
        ) : completed.length === 0 ? (
          <EmptyState icon={CheckCircle2} title="No Yield & Rate entries yet" />
        ) : (
          <Table>
            <thead>
              <tr>
                <Th>Brand</Th>
                <Th>Grade</Th>
                <Th className="hidden sm:table-cell">Entered At</Th>
                <Th>Status</Th>
                <Th className="text-right">Details</Th>
              </tr>
            </thead>
            <tbody>
              {completed.map((r) => (
                <tr key={r.id} className="hover:bg-slate-50">
                  <Td className="font-medium text-slate-900">{r.brand}</Td>
                  <Td>{r.size}</Td>
                  <Td className="hidden sm:table-cell">{formatDateTime(r.yieldRateEnteredAt)}</Td>
                  <Td>
                    <Badge variant="success">Yield & Rate Saved</Badge>
                  </Td>
                  <Td className="text-right">
                    <Button size="sm" variant="outline" onClick={() => setDialog({ mode: "view", record: r })}>
                      View
                    </Button>
                  </Td>
                </tr>
              ))}
            </tbody>
          </Table>
        )}
      </Card>

      {/* Enter Yield & Rate dialog */}
      <Dialog
        open={dialog?.mode === "edit"}
        onClose={closeDialog}
        size="lg"
        title={record ? `Yield & Rate · ${record.brand} ${record.size}` : ""}
        description="Enter yield (%) and rate for active materials. Materials with empty phos are disabled."
        footer={
          <>
            <Button variant="outline" onClick={closeDialog}>
              Cancel
            </Button>
            <Button type="submit" form="yield-rate-form">
              Save Yield & Rate
            </Button>
          </>
        }
      >
        {record && (
          <form id="yield-rate-form" onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <Field label="Brand">
                <Input value={record.brand} disabled />
              </Field>
              <Field label="Grade">
                <Input value={record.size} disabled />
              </Field>
            </div>

            <div className="overflow-x-auto rounded-md border border-slate-200 bg-white">
              <table className="w-full text-sm">
                <thead>
                  <tr>
                    <Th>Material</Th>
                    <Th className="text-right">Phos</Th>
                    <Th>Yield %</Th>
                    <Th>Rate</Th>
                  </tr>
                </thead>
                <tbody>
                  {MATERIALS.map((m) => {
                    const active = isMaterialActive(record.phos, m.key)
                    return (
                      <tr key={m.key} className={active ? "hover:bg-slate-50" : "bg-slate-50/70 text-slate-400"}>
                        <Td className={active ? "font-medium text-slate-800" : "font-medium text-slate-400"}>
                          {m.label}
                        </Td>
                        <Td className={active ? "text-right tabular-nums text-slate-600" : "text-right tabular-nums text-slate-400"}>
                          {active ? record.phos[m.key] : "—"}
                        </Td>
                        <Td className="py-1">
                          <div className="flex items-center gap-1">
                            <Input
                              id={`yield-${m.key}`}
                              name={m.key}
                              aria-label={`${m.label} yield (%)`}
                              type="number"
                              step="any"
                              min="0"
                              max="100"
                              inputMode="decimal"
                              placeholder={active ? "0.00" : "—"}
                              value={active ? yieldValues[m.key] : ""}
                              onChange={(e) => setYieldValues((prev) => ({ ...prev, [m.key]: e.target.value }))}
                              required={active}
                              disabled={!active}
                              className="h-8 w-20 text-right disabled:opacity-50 sm:w-24"
                            />
                            <span className="text-xs text-slate-400">%</span>
                          </div>
                        </Td>
                        <Td className="py-1">
                          <Input
                            id={`rate-${m.key}`}
                            name={m.key}
                            aria-label={`${m.label} rate`}
                            type="number"
                            step="any"
                            min="0"
                            inputMode="decimal"
                            placeholder={active ? "0.00" : "—"}
                            value={active ? rateValues[m.key] : ""}
                            onChange={(e) => setRateValues((prev) => ({ ...prev, [m.key]: e.target.value }))}
                            required={active}
                            disabled={!active}
                            className="h-8 w-24 text-right disabled:opacity-50 sm:w-28"
                          />
                        </Td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </form>
        )}
      </Dialog>

      {/* View Yield & Rate details */}
      <Dialog
        open={dialog?.mode === "view"}
        onClose={closeDialog}
        title={record ? `Yield & Rate · ${record.brand} ${record.size}` : ""}
        description={record ? formatDateTime(record.yieldRateEnteredAt) : ""}
      >
        {record && (
          <Table>
            <thead>
              <tr>
                <Th>Material</Th>
                <Th className="text-right">Phos</Th>
                <Th className="text-right">Yield %</Th>
                <Th className="text-right">Rate</Th>
              </tr>
            </thead>
            <tbody>
              {MATERIALS.map((m) => {
                const active = isMaterialActive(record.phos, m.key)
                return (
                  <tr key={m.key}>
                    <Td className="font-medium text-slate-800">{m.label}</Td>
                    <Td className="text-right tabular-nums text-slate-500">
                      {active ? record.phos[m.key] : "—"}
                    </Td>
                    <Td className="text-right tabular-nums">
                      {active && record.yield?.[m.key] !== null && record.yield?.[m.key] !== undefined
                        ? `${record.yield[m.key]}%`
                        : "—"}
                    </Td>
                    <Td className="text-right tabular-nums">
                      {active ? (record.rate?.[m.key] ?? "—") : "—"}
                    </Td>
                  </tr>
                )
              })}
            </tbody>
          </Table>
        )}
      </Dialog>
    </>
  )
}
