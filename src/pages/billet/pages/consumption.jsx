import { useState, useEffect, useCallback, useRef } from "react"
import { Link } from "react-router-dom"
import { CheckCircle2, ClipboardList } from "lucide-react"
import { useToast } from "../components/ui/toaster.jsx"
import ChargeMixTable from "../components/charge-mix-table.jsx"
import {
  Badge,
  Button,
  Card,
  Dialog,
  EmptyState,
  Field,
  Input,
  Select,
  Table,
  Tabs,
  Td,
  Th,
} from "../components/ui/index.jsx"
import {
  HEAT_CODES,
  HEAT_SECTIONS,
  MATERIALS,
  completeProductionRecord,
  extractHeatSequence,
  formatHeatNumber,
  getNextHeatNumber,
  getPendingConsumptionRecords,
  getRecordsForShift,
  getShiftInfo,
  parseMaterialValues,
} from "../lib/billet-store.js"
import { formatDateTime, formatTime } from "../lib/utils.jsx"

const EMPTY_MATERIALS = Object.fromEntries(MATERIALS.map((m) => [m.key, ""]))

const loadState = () => {
  const shift = getShiftInfo()
  return {
    shift,
    nextHeatNumber: getNextHeatNumber(),
    pendingConsumption: getPendingConsumptionRecords(),
    shiftRecords: getRecordsForShift(shift.shiftDate).sort((a, b) => extractHeatSequence(b) - extractHeatSequence(a)),
  }
}

function PrefilledFields({ record, heatNumber }) {
  return (
    <div className="grid grid-cols-3 gap-3">
      <Field label="Brand">
        <Input value={record.brand} disabled />
      </Field>
      <Field label="Grade">
        <Input value={record.size} disabled />
      </Field>
      <Field label="Heat No.">
        <Input value={heatNumber} disabled className="font-mono font-semibold text-red-700" />
      </Field>
    </div>
  )
}

export default function ConsumptionPage() {
  const { toast } = useToast()
  const saving = useRef(false)

  const [{ shift, nextHeatNumber, pendingConsumption, shiftRecords }, setState] = useState(loadState)
  const [activeTab, setActiveTab] = useState("pending")
  // dialog: null | { mode: "consumption" | "view", record }
  const [dialog, setDialog] = useState(null)
  const [heatForm, setHeatForm] = useState({ heatCode: "", heatSuffix: "" })
  const [materialForm, setMaterialForm] = useState(EMPTY_MATERIALS)

  const reload = useCallback(() => setState(loadState()), [])

  useEffect(() => {
    const timer = setInterval(reload, 30 * 1000)
    window.addEventListener("storage", reload)
    return () => {
      clearInterval(timer)
      window.removeEventListener("storage", reload)
    }
  }, [reload])

  const closeDialog = useCallback(() => setDialog(null), [])

  const openConsumption = (record) => {
    setHeatForm({ heatCode: "", heatSuffix: "" })
    setMaterialForm(EMPTY_MATERIALS)
    setDialog({ mode: "consumption", record })
  }

  const showError = (description) => toast({ title: "Please check the form", description, variant: "destructive" })

  const handleMaterialChange = (e) => {
    const { name, value } = e.target
    setMaterialForm((prev) => ({ ...prev, [name]: value }))
  }

  const submitConsumption = async (e) => {
    e.preventDefault()
    if (!HEAT_CODES.includes(heatForm.heatCode)) return showError("Please select a furnace name (A–D)")
    const trimmedSuffix = heatForm.heatSuffix.trim()
    if (!HEAT_SECTIONS.includes(trimmedSuffix)) return showError("Please select a section number (1 or 2)")
    const { parsed, invalid } = parseMaterialValues(materialForm, { activePhos: dialog.record.phos })
    if (invalid.length) return showError(`Enter a valid consumption for: ${invalid.join(", ")}`)

    if (saving.current) return
    saving.current = true
    try {
      const record = await completeProductionRecord(dialog.record.id, parsed, {
        heatCode: heatForm.heatCode,
        heatSuffix: trimmedSuffix,
      })

      toast({
        title: `Heat ${record.heatNumber} completed`,
        description: `${record.totalConsumptionMt} MT · Avg Phos ${record.avgPhos.toFixed(3)}`,
      })
      setDialog(null)
      setActiveTab("completed")
      reload()
    } catch (error) {
      showError(error.message)
    } finally {
      saving.current = false
    }
  }

  const record = dialog?.record
  const trimmedHeatSuffix = heatForm.heatSuffix.trim()
  const hasCompleteHeatInputs = Boolean(heatForm.heatCode && /^\d+$/.test(trimmedHeatSuffix))
  const nextHeatPreview = formatHeatNumber({
    shiftDate: shift.shiftDate,
    sequence: nextHeatNumber,
    code: heatForm.heatCode || "_",
    suffix: trimmedHeatSuffix || "_",
  })

  return (
    <>
      <Card>
        <Tabs
          value={activeTab}
          onChange={setActiveTab}
          tabs={[
            { value: "pending", label: "Pending Consumption", count: pendingConsumption.length },
            { value: "completed", label: "Completed This Shift", count: shiftRecords.length },
          ]}
        />

        {activeTab === "pending" ? (
          pendingConsumption.length === 0 ? (
            <EmptyState
              icon={ClipboardList}
              title="No processed phos records awaiting consumption"
              description={
                <>
                  Create a record in{" "}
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
                {pendingConsumption.map((r) => (
                  <tr key={r.id} className="hover:bg-slate-50">
                    <Td className="font-medium text-slate-900">{r.brand}</Td>
                    <Td>{r.size}</Td>
                    <Td className="hidden sm:table-cell">{formatDateTime(r.phosEnteredAt || r.createdAt)}</Td>
                    <Td>
                      <Badge variant="info">Phos Processed</Badge>
                    </Td>
                    <Td className="text-right">
                      <Button size="sm" onClick={() => openConsumption(r)}>
                        Enter Consumption
                      </Button>
                    </Td>
                  </tr>
                ))}
              </tbody>
            </Table>
          )
        ) : shiftRecords.length === 0 ? (
          <EmptyState icon={CheckCircle2} title="No completed heats this shift" />
        ) : (
          <Table>
            <thead>
              <tr>
                <Th>Heat No.</Th>
                <Th>Time</Th>
                <Th>Brand</Th>
                <Th>Grade</Th>
                <Th className="text-right">Charge (MT)</Th>
                <Th className="text-right">Avg Phos</Th>
                <Th className="text-right">Details</Th>
              </tr>
            </thead>
            <tbody>
              {shiftRecords.map((r) => (
                <tr key={r.id} className="hover:bg-slate-50">
                  <Td className="font-mono font-semibold text-red-600">{r.heatNumber}</Td>
                  <Td>{formatTime(r.timestamp)}</Td>
                  <Td>{r.brand || "—"}</Td>
                  <Td>{r.size || "—"}</Td>
                  <Td className="text-right tabular-nums">{r.totalConsumptionMt?.toFixed(2) ?? "—"}</Td>
                  <Td className="text-right font-medium tabular-nums">{r.avgPhos?.toFixed(3) ?? "—"}</Td>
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

      {/* Consumption & Heat Number assignment */}
      <Dialog
        open={dialog?.mode === "consumption"}
        onClose={closeDialog}
        size="lg"
        title={record ? `Consumption · ${record.brand} ${record.size}` : ""}
        description="Enter furnace, section number and consumption in MT (blank = 0)."
        footer={
          <>
            <Button variant="outline" onClick={closeDialog}>
              Cancel
            </Button>
            <Button type="submit" form="consumption-form">
              {hasCompleteHeatInputs ? `Save Heat ${nextHeatPreview}` : "Save Heat"}
            </Button>
          </>
        }
      >
        {record && (
          <form id="consumption-form" onSubmit={submitConsumption} className="space-y-4">
            <PrefilledFields record={record} heatNumber={nextHeatPreview} />
            <div className="grid grid-cols-2 gap-3">
              <Field label="Furnace Name" htmlFor="heat-code" required>
                <Select
                  id="heat-code"
                  value={heatForm.heatCode}
                  onChange={(e) => setHeatForm((f) => ({ ...f, heatCode: e.target.value }))}
                  required
                  autoFocus
                >
                  <option value="">Select A–D</option>
                  {HEAT_CODES.map((code) => (
                    <option key={code} value={code}>
                      {code}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="Section Number" htmlFor="heat-suffix" required>
                <Select
                  id="heat-suffix"
                  value={heatForm.heatSuffix}
                  onChange={(e) => setHeatForm((f) => ({ ...f, heatSuffix: e.target.value }))}
                  required
                >
                  <option value="">Select 1–2</option>
                  {HEAT_SECTIONS.map((sec) => (
                    <option key={sec} value={sec}>
                      {sec}
                    </option>
                  ))}
                </Select>
              </Field>
            </div>
            <ChargeMixTable
              phos={record.phos}
              consumption={materialForm}
              renderConsumption={(row) => (
                <Input
                  name={row.key}
                  aria-label={`${row.label} consumption (MT)`}
                  type="number"
                  step="any"
                  min="0"
                  inputMode="decimal"
                  placeholder={row.active ? "0.00" : "—"}
                  value={row.active ? materialForm[row.key] : ""}
                  onChange={handleMaterialChange}
                  disabled={!row.active}
                  className="h-8 w-20 text-right disabled:opacity-50 sm:w-28"
                />
              )}
            />
          </form>
        )}
      </Dialog>

      {/* View completed heat */}
      <Dialog
        open={dialog?.mode === "view"}
        onClose={closeDialog}
        size="lg"
        title={record ? `Heat ${record.heatNumber} · ${record.brand || ""} ${record.size || ""}` : ""}
        description={record ? formatDateTime(record.timestamp) : ""}
      >
        {record && <ChargeMixTable phos={record.phos} consumption={record.consumption} />}
      </Dialog>
    </>
  )
}
