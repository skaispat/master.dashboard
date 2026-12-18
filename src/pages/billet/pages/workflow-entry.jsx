import { useState, useEffect, useCallback } from "react"
import { Outlet, useLocation } from "react-router-dom"
import { Download } from "lucide-react"
import { Button, PageHeader } from "../components/ui/index.jsx"
import { downloadJson, exportAllRecordsJson, getShiftInfo } from "../lib/billet-store.js"
import { formatDateTime, formatShiftDate } from "../lib/utils.jsx"

export default function WorkflowEntryPage() {
  const { pathname } = useLocation()
  const [shift, setShift] = useState(() => getShiftInfo())

  const reload = useCallback(() => setShift(getShiftInfo()), [])

  useEffect(() => {
    const timer = setInterval(reload, 30 * 1000)
    window.addEventListener("storage", reload)
    return () => {
      clearInterval(timer)
      window.removeEventListener("storage", reload)
    }
  }, [reload])

  const handleExport = () => downloadJson(`billet-tracker-${shift.shiftDate}.json`, exportAllRecordsJson())
  const subpageTitle = pathname.endsWith("/consumption")
    ? "Consumption"
    : pathname.endsWith("/yield-rate")
      ? "Yield & Rate"
      : "Phos Entry"

  return (
    <>
      <PageHeader
        title={subpageTitle}
        description={`Production day ${formatShiftDate(shift.shiftDate)} · ${formatDateTime(shift.shiftStart)} → ${formatDateTime(shift.shiftEnd)}`}
        actions={
          <Button variant="outline" size="sm" onClick={handleExport}>
            <Download className="h-4 w-4" />
            <span className="hidden sm:inline">Export JSON</span>
          </Button>
        }
      />
      <Outlet />
    </>
  )
}
