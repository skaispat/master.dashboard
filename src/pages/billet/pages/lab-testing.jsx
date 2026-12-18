import { useState, useEffect, useCallback } from "react"
import { FlaskConical, History, RefreshCw } from "lucide-react"
import { useToast } from "../components/ui/toaster.jsx"
import {
  Badge,
  Button,
  Card,
  DetailGrid,
  Dialog,
  EmptyState,
  Field,
  Input,
  PageHeader,
  Select,
  Table,
  Tabs,
  Td,
  Textarea,
  Th,
} from "../components/ui/index.jsx"
import {
  addLabTestingRecord,
  getLabTestingRecords,
  getLatestLabTest,
  getPendingLabTesting,
} from "../lib/billet-store.js"
import { formatDateTime, formatShiftDateShort } from "../lib/utils.jsx"

const ELEMENTS = [
  { key: "carbon", label: "Carbon %" },
  { key: "sulfur", label: "Sulfur %" },
  { key: "magnesium", label: "Magnesium %" },
  { key: "phosphorus", label: "Phosphorus %" },
]

const EMPTY_FORM = {
  carbon: "",
  sulfur: "",
  magnesium: "",
  phosphorus: "",
  status: "Pass",
  needTestingAgain: "No",
  remarks: "",
}

const StatusBadge = ({ status }) =>
  status ? <Badge variant={status === "Pass" ? "success" : "danger"}>{status}</Badge> : null

const loadPending = () => getPendingLabTesting().map((p) => ({ ...p, latestTest: getLatestLabTest(p.id) }))
const loadHistory = () => getLabTestingRecords().reverse() // newest first

export default function LabTestingPage() {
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

    const missing = ELEMENTS.filter((f) => !String(formData[f.key]).trim())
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
      const fields = Object.fromEntries(Object.entries(formData).map(([k, v]) => [k, String(v).trim()]))
      const saved = await addLabTestingRecord(selected.id, fields)


      toast({
        title: `Heat ${saved.heatNumber}: ${saved.status}`,
        description:
          saved.needTestingAgain === "Yes" ? "Kept in pending for re-testing." : "Lab testing completed.",
        variant: saved.status === "Pass" ? "default" : "destructive",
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
        title="Lab Testing"
        description="Record chemical analysis for produced heats"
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
            { value: "pending", label: "Pending Tests", count: pending.length },
            { value: "history", label: "Test History", count: history.length },
          ]}
        />

        {activeTab === "pending" ? (
          pending.length === 0 ? (
            <EmptyState
              icon={FlaskConical}
              title="No pending tests"
              description="Heats appear here after consumption is completed."
            />
          ) : (
            <Table>
              <thead>
                <tr>
                  <Th>Heat</Th>
                  <Th>Prod. Date</Th>
                  <Th className="hidden sm:table-cell">Produced At</Th>
                  <Th className="hidden text-right md:table-cell">Calc. Phos</Th>
                  <Th>Last Result</Th>
                  <Th className="text-right">Action</Th>
                </tr>
              </thead>
              <tbody>
                {pending.map((r) => (
                  <tr key={r.id} className="hover:bg-slate-50">
                    <Td className="font-mono font-semibold text-slate-900">{r.heatNumber}</Td>
                    <Td>{formatShiftDateShort(r.shiftDate)}</Td>
                    <Td className="hidden sm:table-cell">{formatDateTime(r.timestamp)}</Td>
                    <Td className="hidden text-right tabular-nums md:table-cell">{r.avgPhos?.toFixed(3) ?? "—"}</Td>
                    <Td>
                      {r.latestTest ? (
                        <StatusBadge status={r.latestTest.status} />
                      ) : (
                        <span className="text-xs text-slate-400">Not tested</span>
                      )}
                    </Td>
                    <Td className="text-right">
                      <Button size="sm" onClick={() => openDialog(r)}>
                        {r.latestTest ? "Re-test" : "Test"}
                      </Button>
                    </Td>
                  </tr>
                ))}
              </tbody>
            </Table>
          )
        ) : history.length === 0 ? (
          <EmptyState icon={History} title="No lab tests yet" />
        ) : (
          <Table>
            <thead>
              <tr>
                <Th>Tested</Th>
                <Th>Heat</Th>
                <Th>Prod. Date</Th>
                {ELEMENTS.map((f) => (
                  <Th key={f.key} className="text-right">
                    {f.label}
                  </Th>
                ))}
                <Th>Status</Th>
                <Th>Re-test</Th>
                <Th>Remarks</Th>
              </tr>
            </thead>
            <tbody>
              {history.map((r) => (
                <tr key={r.id} className="hover:bg-slate-50">
                  <Td>{formatDateTime(r.timestamp)}</Td>
                  <Td className="font-mono font-semibold text-slate-900">{r.heatNumber}</Td>
                  <Td>{formatShiftDateShort(r.shiftDate)}</Td>
                  {ELEMENTS.map((f) => (
                    <Td key={f.key} className="text-right tabular-nums">
                      {r[f.key]}
                    </Td>
                  ))}
                  <Td>
                    <StatusBadge status={r.status} />
                  </Td>
                  <Td>
                    <Badge variant={r.needTestingAgain === "Yes" ? "warning" : "neutral"}>{r.needTestingAgain}</Badge>
                  </Td>
                  <Td className="max-w-xs truncate" title={r.remarks}>
                    {r.remarks || "—"}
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
        title={selected ? `Test Heat ${selected.heatNumber}` : ""}
        description={selected ? [selected.brand, selected.size].filter(Boolean).join(" · ") : ""}
        footer={
          <>
            <Button variant="outline" onClick={closeDialog} disabled={isSubmitting}>
              Cancel
            </Button>
            <Button type="submit" form="lab-form" loading={isSubmitting}>
              Save Result
            </Button>
          </>
        }
      >
        {selected && (
          <>
            <div className="mb-4 rounded-md border border-slate-200 bg-slate-50 p-3">
              <DetailGrid
                items={[
                  { label: "Prod. Date", value: formatShiftDateShort(selected.shiftDate) },
                  { label: "Brand / Grade", value: [selected.brand, selected.size].filter(Boolean).join(" · ") },
                  { label: "Charge (MT)", value: selected.totalConsumptionMt?.toFixed(3) },
                  { label: "Calc. Avg Phos", value: selected.avgPhos?.toFixed(3) },
                  { label: "Produced At", value: formatDateTime(selected.timestamp) },
                ]}
              />
              {selected.latestTest && (
                <p className="mt-2 border-t border-slate-200 pt-2 text-xs text-slate-600">
                  Previous result: <StatusBadge status={selected.latestTest.status} /> on{" "}
                  {formatDateTime(selected.latestTest.timestamp)}
                </p>
              )}
            </div>

            <form id="lab-form" onSubmit={handleSubmit} className="grid grid-cols-2 gap-3">
              {ELEMENTS.map((f) => (
                <Field key={f.key} label={f.label} htmlFor={f.key} required>
                  <Input
                    id={f.key}
                    name={f.key}
                    inputMode="decimal"
                    placeholder="0.000"
                    value={formData[f.key]}
                    onChange={handleInputChange}
                    required
                    disabled={isSubmitting}
                  />
                </Field>
              ))}
              <Field label="Status" htmlFor="status" required>
                <Select
                  id="status"
                  name="status"
                  value={formData.status}
                  onChange={handleInputChange}
                  disabled={isSubmitting}
                >
                  <option value="Pass">Pass</option>
                  <option value="Fail">Fail</option>
                </Select>
              </Field>
              <Field label="Need testing again?" htmlFor="needTestingAgain" required>
                <Select
                  id="needTestingAgain"
                  name="needTestingAgain"
                  value={formData.needTestingAgain}
                  onChange={handleInputChange}
                  disabled={isSubmitting}
                >
                  <option value="No">No</option>
                  <option value="Yes">Yes</option>
                </Select>
              </Field>
              <Field label="Remarks" htmlFor="remarks" className="col-span-2">
                <Textarea
                  id="remarks"
                  name="remarks"
                  value={formData.remarks}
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
