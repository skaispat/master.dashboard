import { useState, useEffect, useCallback } from "react"
import { History, PackageCheck, RefreshCw } from "lucide-react"
import { useToast } from "../components/ui/toaster.jsx"
import ChargeMixTable from "../components/charge-mix-table.jsx"
import {
  Button,
  Card,
  DetailGrid,
  Dialog,
  EmptyState,
  Field,
  Input,
  PageHeader,
  Table,
  Tabs,
  Td,
  Textarea,
  Th,
} from "../components/ui/index.jsx"
import {
  RECEIVING_FIELDS,
  addReceivingRecord,
  getPendingReceiving,
  getReceivingRecords,
} from "../lib/billet-store.js"
import { formatDateTime, formatShiftDateShort } from "../lib/utils.jsx"

const EMPTY_FORM = {
  ...Object.fromEntries(RECEIVING_FIELDS.map((f) => [f.key, ""])),
  remark: "",
}

const loadPending = () => getPendingReceiving()
const loadHistory = () => getReceivingRecords().reverse() // newest first

export default function ReceivingPage() {
  const { toast } = useToast()

  const [pending, setPending] = useState(loadPending)
  const [history, setHistory] = useState(loadHistory)
  const [activeTab, setActiveTab] = useState("pending")
  const [selected, setSelected] = useState(null)
  const [formData, setFormData] = useState(EMPTY_FORM)
  const [isSubmitting, setIsSubmitting] = useState(false)

  const reload = useCallback(() => {
    setPending(loadPending())
    setHistory(loadHistory())
  }, [])

  // Keep in sync when another tab changes the data
  useEffect(() => {
    window.addEventListener("storage", reload)
    return () => window.removeEventListener("storage", reload)
  }, [reload])

  const openDialog = (record) => {
    setSelected(record)
    setFormData(EMPTY_FORM)
  }

  const closeDialog = useCallback(() => {
    if (!isSubmitting) setSelected(null)
  }, [isSubmitting])

  const handleInputChange = (e) => {
    const { name, value } = e.target
    setFormData((prev) => ({ ...prev, [name]: value }))
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!selected) return

    const missing = RECEIVING_FIELDS.filter((f) => f.required && !String(formData[f.key]).trim())
    if (missing.length) {
      toast({
        title: "Validation Error",
        description: `Please fill in: ${missing.map((f) => f.label).join(", ")}`,
        variant: "destructive",
      })
      return
    }

    setIsSubmitting(true)
    try {
      const fields = Object.fromEntries(
        Object.entries(formData).map(([k, v]) => [k, String(v).replace(/\r\n?/g, "\n").trim()]),
      )
      const saved = await addReceivingRecord(selected.id, fields)


      toast({
        title: `Heat ${saved.heatNumber} received`,
        description: [selected.brand, selected.size].filter(Boolean).join(" · ") || "Receiving saved",
      })
      setSelected(null)
      reload()
    } catch (error) {
      toast({ title: "Error", description: `Failed to save data: ${error.message}`, variant: "destructive" })
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <>
      <PageHeader
        title="Billet Receiving"
        description="Receive lab-passed heats and record CCM / mill details"
        actions={
          <Button variant="outline" size="sm" onClick={reload}>
            <RefreshCw className="h-4 w-4" />
            Refresh
          </Button>
        }
      />

      <Card>
        <Tabs
          value={activeTab}
          onChange={setActiveTab}
          tabs={[
            { value: "pending", label: "Pending", count: pending.length },
            { value: "history", label: "History", count: history.length },
          ]}
        />

        {activeTab === "pending" ? (
          pending.length === 0 ? (
            <EmptyState
              icon={PackageCheck}
              title="Nothing to receive"
              description="Heats that pass lab testing appear here."
            />
          ) : (
            <Table>
              <thead>
                <tr>
                  <Th>Heat</Th>
                  <Th>Prod. Date</Th>
                  <Th className="hidden sm:table-cell">Produced At</Th>
                  <Th className="hidden md:table-cell">Brand / Grade</Th>
                  <Th className="text-right">Charge (MT)</Th>
                  <Th className="text-right">Action</Th>
                </tr>
              </thead>
              <tbody>
                {pending.map((r) => (
                  <tr key={r.id} className="hover:bg-slate-50">
                    <Td className="font-mono font-semibold text-slate-900">{r.heatNumber}</Td>
                    <Td>{formatShiftDateShort(r.shiftDate)}</Td>
                    <Td className="hidden sm:table-cell">{formatDateTime(r.timestamp)}</Td>
                    <Td className="hidden md:table-cell">
                      {r.brand || "—"} / {r.size || "—"}
                    </Td>
                    <Td className="text-right font-medium tabular-nums">{r.totalConsumptionMt?.toFixed(2) ?? "—"}</Td>
                    <Td className="text-right">
                      <Button size="sm" onClick={() => openDialog(r)}>
                        Receive
                      </Button>
                    </Td>
                  </tr>
                ))}
              </tbody>
            </Table>
          )
        ) : history.length === 0 ? (
          <EmptyState icon={History} title="No receiving history yet" />
        ) : (
          <Table>
            <thead>
              <tr>
                <Th>Received</Th>
                <Th>Heat</Th>
                <Th>Prod. Date</Th>
                {RECEIVING_FIELDS.map((f) => (
                  <Th key={f.key}>{f.label}</Th>
                ))}
                <Th>Remark</Th>
              </tr>
            </thead>
            <tbody>
              {history.map((r) => (
                <tr key={r.id} className="hover:bg-slate-50">
                  <Td>{formatDateTime(r.timestamp)}</Td>
                  <Td className="font-mono font-semibold text-slate-900">{r.heatNumber}</Td>
                  <Td>{formatShiftDateShort(r.shiftDate)}</Td>
                  {RECEIVING_FIELDS.map((f) => (
                    <Td key={f.key} className="tabular-nums">
                      {r[f.key] || "—"}
                    </Td>
                  ))}
                  <Td className="max-w-xs truncate" title={r.remark}>
                    {r.remark || "—"}
                  </Td>
                </tr>
              ))}
            </tbody>
          </Table>
        )}
      </Card>

      <Dialog
        open={!!selected}
        onClose={closeDialog}
        size="lg"
        title={selected ? `Receive Heat ${selected.heatNumber}` : ""}
        description={selected ? [selected.brand, selected.size].filter(Boolean).join(" · ") : ""}
        footer={
          <>
            <Button variant="outline" onClick={closeDialog} disabled={isSubmitting}>
              Cancel
            </Button>
            <Button type="submit" form="receiving-form" loading={isSubmitting}>
              Save Receiving
            </Button>
          </>
        }
      >
        {selected && (
          <>
            <div className="mb-4 rounded-md border border-slate-200 bg-slate-50 p-3">
              <p className="mb-2 text-xs font-medium uppercase tracking-wide text-slate-500">Production details</p>
              <DetailGrid
                items={[
                  { label: "Brand / Grade", value: [selected.brand, selected.size].filter(Boolean).join(" · ") },
                  { label: "Prod. Date", value: formatShiftDateShort(selected.shiftDate) },
                  { label: "Produced At", value: formatDateTime(selected.timestamp) },
                  { label: "Lab Tested At", value: formatDateTime(selected.labTestedAt) },
                  { label: "Charge (MT)", value: selected.totalConsumptionMt?.toFixed(3) },
                  { label: "Avg Phos", value: selected.avgPhos?.toFixed(3) },
                ]}
              />
              {selected.consumption && (
                <ChargeMixTable className="mt-3"phos={selected.phos} consumption={selected.consumption} />
              )}
            </div>

            <form id="receiving-form" onSubmit={handleSubmit} className="grid grid-cols-2 gap-3">
              {RECEIVING_FIELDS.map((f) => (
                <Field key={f.key} label={f.label} htmlFor={f.key} required={f.required}>
                  <Input
                    id={f.key}
                    name={f.key}
                    type={f.type || "text"}
                    inputMode={f.inputMode}
                    value={formData[f.key]}
                    onChange={handleInputChange}
                    required={f.required}
                    disabled={isSubmitting}
                  />
                </Field>
              ))}
              <Field label="Remark" htmlFor="remark" className="col-span-2">
                <Textarea
                  id="remark"
                  name="remark"
                  value={formData.remark}
                  onChange={handleInputChange}
                  placeholder="Optional"
                  disabled={isSubmitting}
                />
              </Field>
            </form>
          </>
        )}
      </Dialog>
    </>
  )
}
