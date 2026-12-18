import { useState, useEffect, useCallback, useRef } from "react"
import { ClipboardList, Plus, Save, Trash2 } from "lucide-react"
import { useToast } from "../components/ui/toaster.jsx"
import {
  Badge,
  Button,
  Card,
  CardHeader,
  DetailGrid,
  Dialog,
  EmptyState,
  Field,
  Input,
  Select,
  Table,
  Td,
  Th,
} from "../components/ui/index.jsx"
import {
  BRANDS,
  GRADES,
  MATERIALS,
  createProductionEntriesWithPhos,
  getPendingConsumptionRecords,
  getPendingPhosRecords,
  isMaterialActive,
  parseMaterialValues,
  saveProductionPhos,
} from "../lib/billet-store.js"
import { formatDateTime } from "../lib/utils.jsx"

const EMPTY_MATERIALS = Object.fromEntries(MATERIALS.map((m) => [m.key, ""]))
const EMPTY_FORM = { brand: "", size: "" }

const loadRecords = () => ({
  processedPhos: getPendingConsumptionRecords().reverse(),
  legacyPendingPhos: getPendingPhosRecords(),
})

export default function PhosEntryPage() {
  const { toast } = useToast()
  const saving = useRef(false)

  const [{ processedPhos, legacyPendingPhos }, setRecords] = useState(loadRecords)
  const [draftRecords, setDraftRecords] = useState([])
  const [form, setForm] = useState(EMPTY_FORM)
  const [phosValues, setPhosValues] = useState(EMPTY_MATERIALS)
  const [legacyRecord, setLegacyRecord] = useState(null)
  const [legacyPhosValues, setLegacyPhosValues] = useState(EMPTY_MATERIALS)
  const [viewRecord, setViewRecord] = useState(null)

  const reload = useCallback(() => {
    setRecords(loadRecords())
  }, [])

  useEffect(() => {
    window.addEventListener("storage", reload)
    return () => window.removeEventListener("storage", reload)
  }, [reload])

  const showError = (description) => toast({ title: "Please check the form", description, variant: "destructive" })

  const handleMaterialChange = (e) => {
    const { name, value } = e.target
    setPhosValues((prev) => ({ ...prev, [name]: value }))
  }

  const handleClear = () => {
    setForm(EMPTY_FORM)
    setPhosValues(EMPTY_MATERIALS)
  }

  const parseCurrentEntry = () => {
    if (!form.brand) {
      showError("Please select a brand")
      return null
    }
    if (!form.size) {
      showError("Please select a grade")
      return null
    }
    const { parsed, invalid } = parseMaterialValues(phosValues, { emptyAsNull: true })
    if (invalid.length) {
      showError(`Enter a valid phos for: ${invalid.join(", ")}`)
      return null
    }
    if (!MATERIALS.some((m) => isMaterialActive(parsed, m.key))) {
      showError("Please enter phos (> 0) for at least one material")
      return null
    }
    return {
      draftId: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      brand: form.brand,
      size: form.size,
      phos: parsed,
    }
  }

  const isCurrentFormEmpty =
    !form.brand && !form.size && MATERIALS.every((m) => String(phosValues[m.key] ?? "").trim() === "")

  const handleAddNew = () => {
    const entry = parseCurrentEntry()
    if (!entry) return

    setDraftRecords((prev) => [...prev, entry])
    handleClear()
    toast({
      title: "Record added",
      description: `${entry.brand} · ${entry.size}. Add another or click Save.`,
    })
  }

  const removeDraftRecord = (draftId) => {
    setDraftRecords((prev) => prev.filter((item) => item.draftId !== draftId))
  }

  const handleSaveAll = async (e) => {
    e.preventDefault()

    let entriesToSave = [...draftRecords]
    if (entriesToSave.length === 0 || !isCurrentFormEmpty) {
      const currentEntry = parseCurrentEntry()
      if (!currentEntry) return
      entriesToSave.push(currentEntry)
    }

    if (saving.current) return
    saving.current = true
    try {
      const created = await createProductionEntriesWithPhos(entriesToSave)
      toast({
        title: created.length === 1 ? "Phos entry saved" : `${created.length} phos entries saved`,
        description: `${created.map((r) => `${r.brand} (${r.size})`).join(", ")} · Ready for Consumption`,
      })
      setDraftRecords([])
      handleClear()
      reload()
    } catch (error) {
      showError(error.message)
    } finally {
      saving.current = false
    }
  }

  const openLegacyPhos = (record) => {
    setLegacyPhosValues(EMPTY_MATERIALS)
    setLegacyRecord(record)
  }

  const submitLegacyPhos = async (e) => {
    e.preventDefault()
    if (!legacyRecord) return
    const { parsed, invalid } = parseMaterialValues(legacyPhosValues, { emptyAsNull: true })
    if (invalid.length) return showError(`Enter a valid phos for: ${invalid.join(", ")}`)
    if (!MATERIALS.some((m) => isMaterialActive(parsed, m.key))) {
      return showError("Please enter phos (> 0) for at least one material")
    }

    try {
      const record = await saveProductionPhos(legacyRecord.id, parsed)
      toast({ title: `Phos saved for ${record.brand} ${record.size}`, description: "Ready for Consumption" })
      setLegacyRecord(null)
      reload()
    } catch (error) {
      showError(error.message)
    }
  }

  const totalToSave = draftRecords.length + (isCurrentFormEmpty ? 0 : 1)

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader
          title="Phos Entry"
          description="Select brand and grade, enter phos (%) for active materials (leave unused blank), click Add New or Save"
        />
        <form onSubmit={handleSaveAll} className="space-y-4 p-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Field label="Brand" htmlFor="phos-brand" required={draftRecords.length === 0 || !isCurrentFormEmpty}>
              <Select
                id="phos-brand"
                value={form.brand}
                onChange={(e) => setForm((f) => ({ ...f, brand: e.target.value }))}
              >
                <option value="">Select brand</option>
                {BRANDS.map((b) => (
                  <option key={b} value={b}>
                    {b}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Grade" htmlFor="phos-size" required={draftRecords.length === 0 || !isCurrentFormEmpty}>
              <Select
                id="phos-size"
                value={form.size}
                onChange={(e) => setForm((f) => ({ ...f, size: e.target.value }))}
              >
                <option value="">Select grade</option>
                {GRADES.map((g) => (
                  <option key={g} value={g}>
                    {g}
                  </option>
                ))}
              </Select>
            </Field>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {MATERIALS.map((m) => (
              <Field key={m.key} label={`${m.label} Phos`} htmlFor={`phos-${m.key}`}>
                <Input
                  id={`phos-${m.key}`}
                  name={m.key}
                  type="number"
                  step="any"
                  min="0"
                  inputMode="decimal"
                  placeholder="Optional"
                  value={phosValues[m.key]}
                  onChange={handleMaterialChange}
                />
              </Field>
            ))}
          </div>

          {draftRecords.length > 0 && (
            <div className="rounded-md border border-slate-200 bg-slate-50">
              <div className="flex items-center justify-between border-b border-slate-200 px-3 py-2">
                <span className="text-xs font-medium uppercase tracking-wide text-slate-500">
                  Added Records ({draftRecords.length})
                </span>
                <button
                  type="button"
                  onClick={() => setDraftRecords([])}
                  className="text-xs font-medium text-slate-500 hover:text-red-600"
                >
                  Clear List
                </button>
              </div>
              <Table>
                <thead>
                  <tr>
                    <Th>#</Th>
                    <Th>Brand</Th>
                    <Th>Grade</Th>
                    {MATERIALS.map((m) => (
                      <Th key={m.key} className="text-right">
                        {m.label}
                      </Th>
                    ))}
                    <Th className="text-right">Remove</Th>
                  </tr>
                </thead>
                <tbody>
                  {draftRecords.map((item, idx) => (
                    <tr key={item.draftId} className="bg-white hover:bg-slate-50">
                      <Td className="tabular-nums text-slate-500">{idx + 1}</Td>
                      <Td className="font-medium text-slate-900">{item.brand}</Td>
                      <Td>{item.size}</Td>
                      {MATERIALS.map((m) => (
                        <Td key={m.key} className="text-right tabular-nums">
                          {isMaterialActive(item.phos, m.key) ? item.phos[m.key] : "—"}
                        </Td>
                      ))}
                      <Td className="text-right">
                        <Button
                          size="icon"
                          variant="ghost"
                          onClick={() => removeDraftRecord(item.draftId)}
                          aria-label={`Remove ${item.brand} ${item.size}`}
                        >
                          <Trash2 className="h-4 w-4 text-slate-500 hover:text-red-600" />
                        </Button>
                      </Td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-end gap-2 border-t border-slate-100 pt-3">
            <Button type="button" variant="outline" onClick={handleClear}>
              Clear
            </Button>
            <Button type="button" variant="outline" onClick={handleAddNew}>
              <Plus className="h-4 w-4" />
              Add New
            </Button>
            <Button type="submit">
              <Save className="h-4 w-4" />
              {totalToSave > 1 ? `Save (${totalToSave})` : "Save"}
            </Button>
          </div>
        </form>
      </Card>

      {legacyPendingPhos.length > 0 && (
        <Card>
          <CardHeader
            title="Legacy Pending Phos"
            description="Previously started heats awaiting phos values"
          />
          <Table>
            <thead>
              <tr>
                <Th>Brand</Th>
                <Th>Grade</Th>
                <Th className="hidden sm:table-cell">Started</Th>
                <Th className="text-right">Action</Th>
              </tr>
            </thead>
            <tbody>
              {legacyPendingPhos.map((r) => (
                <tr key={r.id} className="hover:bg-slate-50">
                  <Td className="font-medium text-slate-900">{r.brand}</Td>
                  <Td>{r.size}</Td>
                  <Td className="hidden sm:table-cell">{formatDateTime(r.createdAt)}</Td>
                  <Td className="text-right">
                    <Button size="sm" onClick={() => openLegacyPhos(r)}>
                      Enter Phos
                    </Button>
                  </Td>
                </tr>
              ))}
            </tbody>
          </Table>
        </Card>
      )}

      <Card>
        <CardHeader
          title="Processed Phos Records"
          description={`${processedPhos.length} record(s) ready for consumption entry`}
        />
        {processedPhos.length === 0 ? (
          <EmptyState
            icon={ClipboardList}
            title="No processed phos records awaiting consumption"
            description="Submit the Phos Entry form above to queue a heat for consumption."
          />
        ) : (
          <Table>
            <thead>
              <tr>
                <Th>Brand</Th>
                <Th>Grade</Th>
                <Th className="hidden sm:table-cell">Phos Entered</Th>
                <Th>Status</Th>
                <Th className="text-right">Details</Th>
              </tr>
            </thead>
            <tbody>
              {processedPhos.map((r) => (
                <tr key={r.id} className="hover:bg-slate-50">
                  <Td className="font-medium text-slate-900">{r.brand}</Td>
                  <Td>{r.size}</Td>
                  <Td className="hidden sm:table-cell">{formatDateTime(r.phosEnteredAt || r.createdAt)}</Td>
                  <Td>
                    <Badge variant="info">Ready for Consumption</Badge>
                  </Td>
                  <Td className="text-right">
                    <Button size="sm" variant="outline" onClick={() => setViewRecord(r)}>
                      View Phos
                    </Button>
                  </Td>
                </tr>
              ))}
            </tbody>
          </Table>
        )}
      </Card>

      {/* Legacy Phos dialog */}
      <Dialog
        open={!!legacyRecord}
        onClose={() => setLegacyRecord(null)}
        title={legacyRecord ? `Phos · ${legacyRecord.brand} ${legacyRecord.size}` : ""}
        description="Enter phos for each material"
        footer={
          <>
            <Button variant="outline" onClick={() => setLegacyRecord(null)}>
              Cancel
            </Button>
            <Button type="submit" form="legacy-phos-form">
              Save Phos
            </Button>
          </>
        }
      >
        {legacyRecord && (
          <form id="legacy-phos-form" onSubmit={submitLegacyPhos} className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {MATERIALS.map((m, i) => (
              <Field key={m.key} label={`${m.label} Phos`} htmlFor={`legacy-phos-${m.key}`}>
                <Input
                  id={`legacy-phos-${m.key}`}
                  name={m.key}
                  type="number"
                  step="any"
                  min="0"
                  inputMode="decimal"
                  placeholder="Optional"
                  value={legacyPhosValues[m.key]}
                  onChange={(e) => setLegacyPhosValues((prev) => ({ ...prev, [m.key]: e.target.value }))}
                  autoFocus={i === 0}
                />
              </Field>
            ))}
          </form>
        )}
      </Dialog>

      {/* View Phos details */}
      <Dialog
        open={!!viewRecord}
        onClose={() => setViewRecord(null)}
        title={viewRecord ? `Phos Values · ${viewRecord.brand} ${viewRecord.size}` : ""}
        description={viewRecord ? formatDateTime(viewRecord.phosEnteredAt) : ""}
      >
        {viewRecord && (
          <DetailGrid
            items={MATERIALS.map((m) => ({
              label: `${m.label} Phos`,
              value: isMaterialActive(viewRecord.phos, m.key) ? viewRecord.phos[m.key] : "—",
            }))}
          />
        )}
      </Dialog>
    </div>
  )
}
