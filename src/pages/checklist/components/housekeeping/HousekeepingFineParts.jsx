import { useEffect, useRef, useState } from "react"
import {
    AlertCircle,
    AlertTriangle,
    BadgeCheck,
    Building2,
    CalendarRange,
    Camera,
    ChevronRight,
    FileDown,
    Gavel,
    IndianRupee,
    ImageIcon,
    ImagePlus,
    Loader2,
    Phone,
    Search,
    UserCog,
    X,
} from "lucide-react"
import {
    HousekeepingFineService,
    FINE_LIMITS,
    FINE_IMAGE_ACCEPT,
    isHeicFile,
    isInactiveEmployee,
    monthStartIST,
    normalizeFineImage,
    sanitizeSearchTerm,
    todayIST,
    validateFineAmount,
    validateFineImage,
} from "../../utils/housekeepingFines"
import { formatISTDate } from "../../utils/observations"

export const inr = (n) => `₹${Number(n || 0).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`
export const fmtAmount = (v) => (v != null && v !== "" && Number.isFinite(Number(v)) ? inr(Number(v)) : v || "—")

const inputCls =
    "w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm text-gray-800 placeholder-gray-400 focus:border-red-400 focus:outline-none focus:ring-2 focus:ring-red-100 disabled:bg-gray-50"
const btnPrimary =
    "inline-flex items-center justify-center gap-2 rounded-lg bg-red-600 px-4 py-2 text-xs font-bold uppercase tracking-wider text-white shadow-sm transition hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-50"
const btnOutline =
    "inline-flex items-center justify-center gap-2 rounded-lg border border-gray-200 bg-white px-4 py-2 text-xs font-bold uppercase tracking-wider text-gray-700 transition hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50"

export const Avatar = ({ name }) => (
    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-red-100 font-extrabold text-red-700">
        {(name || "?").trim().charAt(0).toUpperCase()}
    </div>
)

export const MonthCountBadge = ({ count }) =>
    count > 1 ? (
        <span className="whitespace-nowrap rounded-full bg-red-600 px-2 py-0.5 text-[11px] font-extrabold text-white" title={`${count} fines this month`}>
            {count}× this month
        </span>
    ) : null

function Modal({ title, subtitle, onClose, footer, wide, children }) {
    useEffect(() => {
        const onKey = (e) => e.key === "Escape" && onClose()
        window.addEventListener("keydown", onKey)
        return () => window.removeEventListener("keydown", onKey)
    }, [onClose])
    return (
        <div className="fixed inset-0 z-[60] flex items-end justify-center bg-black/50 p-0 sm:items-center sm:p-4" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
            <div className={`flex max-h-[94dvh] w-full flex-col rounded-t-2xl bg-white shadow-xl sm:rounded-2xl ${wide ? "sm:max-w-2xl" : "sm:max-w-lg"}`}>
                <div className="flex items-start justify-between gap-3 border-b border-gray-100 px-5 py-4">
                    <div className="min-w-0">
                        <h3 className="truncate text-base font-extrabold text-gray-900">{title}</h3>
                        {subtitle && <p className="mt-0.5 truncate text-xs text-gray-500">{subtitle}</p>}
                    </div>
                    <button type="button" onClick={onClose} className="rounded-full p-1.5 text-gray-500 hover:bg-gray-100" aria-label="Close">
                        <X size={18} />
                    </button>
                </div>
                <div className="flex-1 overflow-y-auto px-5 py-4">{children}</div>
                {footer && <div className="flex flex-wrap justify-end gap-2 border-t border-gray-100 px-5 py-3">{footer}</div>}
            </div>
        </div>
    )
}

/* ------------------------------------------------------------------ */
/* Evidence image picker (camera / gallery, HEIC -> JPEG)             */
/* ------------------------------------------------------------------ */
export function EvidenceImageField({ image, onChange, error, onError, disabled, onBusyChange }) {
    const cameraRef = useRef(null)
    const galleryRef = useRef(null)
    const [preview, setPreview] = useState(null)
    const [converting, setConverting] = useState(false)
    const pickSeq = useRef(0)

    useEffect(() => {
        if (!image) {
            setPreview(null)
            return
        }
        const url = URL.createObjectURL(image)
        setPreview(url)
        return () => URL.revokeObjectURL(url)
    }, [image])

    const setBusy = (busy) => {
        setConverting(busy)
        onBusyChange?.(busy)
    }

    const handleFile = async (e) => {
        const file = e.target.files?.[0] || null
        e.target.value = ""
        if (!file) return
        const err = validateFineImage(file)
        if (err) return onError(err)
        onError(undefined)
        if (!isHeicFile(file)) return onChange(file)

        const seq = ++pickSeq.current
        setBusy(true)
        try {
            const jpeg = await normalizeFineImage(file)
            if (seq === pickSeq.current) onChange(jpeg)
        } catch (convErr) {
            if (seq === pickSeq.current) onError(convErr?.message || "Could not read this HEIC photo.")
        } finally {
            if (seq === pickSeq.current) setBusy(false)
        }
    }

    const busy = disabled || converting
    return (
        <div>
            <span className="mb-1 block text-xs font-bold text-gray-700">
                Evidence Image <span className="text-red-600">*</span>
            </span>
            {converting ? (
                <div className="flex min-h-[120px] items-center justify-center gap-2 rounded-lg border border-dashed border-gray-300 bg-gray-50 text-sm font-semibold text-gray-600" role="status">
                    <Loader2 size={18} className="animate-spin" /> Converting HEIC photo...
                </div>
            ) : preview ? (
                <div className="relative overflow-hidden rounded-lg border border-gray-200 bg-gray-50">
                    <img src={preview} alt="Fine evidence preview" className="block max-h-64 w-full object-contain" />
                    {!disabled && (
                        <button type="button" onClick={() => onChange(null)} aria-label="Remove image" className="absolute right-2 top-2 flex h-8 w-8 items-center justify-center rounded-full bg-slate-900/70 text-white">
                            <X size={16} />
                        </button>
                    )}
                </div>
            ) : (
                <div className="grid grid-cols-2 gap-2">
                    <button type="button" className={btnOutline} onClick={() => cameraRef.current?.click()} disabled={busy}>
                        <Camera size={16} /> Take Photo
                    </button>
                    <button type="button" className={btnOutline} onClick={() => galleryRef.current?.click()} disabled={busy}>
                        <ImagePlus size={16} /> Choose Image
                    </button>
                </div>
            )}
            <input ref={cameraRef} type="file" accept="image/*" capture="environment" hidden onChange={handleFile} />
            <input ref={galleryRef} type="file" accept={FINE_IMAGE_ACCEPT} hidden onChange={handleFile} />
            {error ? <span className="mt-1 block text-xs text-red-600">{error}</span> : <span className="mt-1 block text-xs text-gray-400">JPG, PNG, WebP or HEIC · max 10 MB</span>}
        </div>
    )
}

/* ------------------------------------------------------------------ */
/* From / To date filter + This Month + Export                         */
/* ------------------------------------------------------------------ */
export function FineDateFilterBar({ range, onChange, onExport, loading, exporting }) {
    const today = todayIST()
    const [from, setFrom] = useState(range.from || "")
    const [to, setTo] = useState(range.to || "")
    const [error, setError] = useState(null)

    useEffect(() => {
        setFrom(range.from || "")
        setTo(range.to || "")
    }, [range.from, range.to])

    const apply = (next) => {
        if (next.from && next.to && next.from > next.to) return setError('"From" date cannot be after "To" date.')
        if ((next.from && next.from > today) || (next.to && next.to > today)) return setError("Dates cannot be in the future.")
        setError(null)
        onChange({ from: next.from || undefined, to: next.to || undefined })
    }

    const handleDate = (which, value) => {
        const nextFrom = which === "from" ? value : from
        const nextTo = which === "to" ? value : to
        if (which === "from") setFrom(value)
        else setTo(value)
        if (value && !/^\d{4}-\d{2}-\d{2}$/.test(value)) return
        if (nextFrom === (range.from || "") && nextTo === (range.to || "")) return
        apply({ from: nextFrom, to: nextTo })
    }

    const active = Boolean(range.from || range.to)
    return (
        <div className="mb-3 flex flex-wrap items-end gap-3 rounded-xl border border-gray-100 bg-white p-3 shadow-sm">
            <div className="flex min-w-[260px] flex-1 gap-3">
                <label className="flex min-w-0 flex-1 flex-col gap-1">
                    <span className="text-xs font-bold text-gray-600">From</span>
                    <input type="date" className={inputCls} value={from} max={to || today} onChange={(e) => handleDate("from", e.target.value)} />
                </label>
                <label className="flex min-w-0 flex-1 flex-col gap-1">
                    <span className="text-xs font-bold text-gray-600">To</span>
                    <input type="date" className={inputCls} value={to} min={from || undefined} max={today} onChange={(e) => handleDate("to", e.target.value)} />
                </label>
            </div>
            <div className="flex flex-wrap items-center gap-2">
                <button type="button" className={btnOutline} onClick={() => apply({ from: monthStartIST(), to: today })} disabled={loading}>
                    <CalendarRange size={15} /> This Month
                </button>
                {active && (
                    <button type="button" className={btnOutline} onClick={() => apply({})} disabled={loading}>
                        <X size={15} /> Clear
                    </button>
                )}
                <button type="button" className={btnPrimary} onClick={onExport} disabled={exporting || loading}>
                    {exporting ? <Loader2 size={15} className="animate-spin" /> : <FileDown size={15} />}
                    {exporting ? "Exporting..." : "Export PDF"}
                </button>
            </div>
            {error && <span className="w-full text-xs text-red-600">{error}</span>}
        </div>
    )
}

/* ------------------------------------------------------------------ */
/* Mark Fine modal (step 1: pick employee, step 2: details)           */
/* ------------------------------------------------------------------ */
export function MarkFineModal({ employee: preselected, onClose, onSuccess, notify }) {
    const [employee, setEmployee] = useState(preselected)

    const [pickQuery, setPickQuery] = useState("")
    const [pickResults, setPickResults] = useState([])
    const [picking, setPicking] = useState(false)
    const [pickError, setPickError] = useState(null)
    const pickSeq = useRef(0)
    const pickTerm = sanitizeSearchTerm(pickQuery)

    const [amount, setAmount] = useState("")
    const [area, setArea] = useState("")
    const [reason, setReason] = useState("")
    const [image, setImage] = useState(null)
    const [errors, setErrors] = useState({})
    const [submitting, setSubmitting] = useState(false)
    const submittingRef = useRef(false)
    const [imageBusy, setImageBusy] = useState(false)

    useEffect(() => {
        setAmount("")
        setArea("")
        setReason("")
        setImage(null)
        setErrors({})
        setSubmitting(false)
        submittingRef.current = false
    }, [employee?.emp_id])

    useEffect(() => {
        if (employee) return
        if (pickTerm.length < FINE_LIMITS.SEARCH_MIN_CHARS) {
            pickSeq.current++
            setPickResults([])
            setPicking(false)
            setPickError(null)
            return
        }
        const seq = ++pickSeq.current
        setPicking(true)
        setPickError(null)
        const t = window.setTimeout(async () => {
            try {
                const rows = await HousekeepingFineService.searchEmployees(pickTerm)
                if (seq === pickSeq.current) setPickResults(rows)
            } catch (err) {
                if (seq === pickSeq.current) {
                    setPickResults([])
                    setPickError(err?.message || "Search failed.")
                }
            } finally {
                if (seq === pickSeq.current) setPicking(false)
            }
        }, 350)
        return () => window.clearTimeout(t)
    }, [pickTerm, employee])

    const handleClose = () => {
        if (submittingRef.current) return
        onClose()
    }

    const handleSubmit = async (e) => {
        e?.preventDefault()
        if (!employee || submittingRef.current || imageBusy) return

        const amt = validateFineAmount(amount)
        const cleanArea = area.trim()
        const cleanReason = reason.trim()
        const next = {}
        if (amt.error) next.amount = amt.error
        if (cleanArea.length < FINE_LIMITS.MIN_AREA_LENGTH) next.area = "Please enter the area (e.g. Canteen, Main Gate)."
        if (cleanReason.length < FINE_LIMITS.MIN_REASON_LENGTH) next.reason = "Please describe the reason (min 3 characters)."
        const imgErr = validateFineImage(image)
        if (imgErr) next.image = imgErr
        setErrors(next)
        if (Object.keys(next).length > 0) return

        submittingRef.current = true
        setSubmitting(true)
        try {
            const fine = await HousekeepingFineService.createFine({
                emp_id: employee.emp_id,
                amount: amt.value,
                area: cleanArea,
                reason: cleanReason,
                image,
            })
            notify("success", `₹${fine.fine_amount} housekeeping fine marked for ${employee.full_name}.`)
            submittingRef.current = false
            setSubmitting(false)
            onSuccess(fine)

            // WhatsApp runs in the background; the fine is already saved.
            const name = employee.full_name
            HousekeepingFineService.sendFineWhatsApp(fine.id).then((res) =>
                notify(res.sent ? "success" : "error", res.sent ? `Fine notice sent to ${name} on WhatsApp.` : `Fine saved, but the WhatsApp notice failed: ${res.error}`)
            )
        } catch (err) {
            const msg = err?.message || "Failed to record fine. Please try again."
            setErrors({ form: msg })
            notify("error", msg)
            submittingRef.current = false
            setSubmitting(false)
        }
    }

    /* ---------- Step 1: pick an employee ---------- */
    if (!employee) {
        return (
            <Modal title="Mark Housekeeping Fine" subtitle="Select the employee to fine" onClose={handleClose} footer={<button type="button" className={btnOutline} onClick={handleClose}>Cancel</button>}>
                <div className="relative mb-3">
                    <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                    <input
                        type="search"
                        className={`${inputCls} pl-9`}
                        placeholder="Employee ID, name or phone number"
                        value={pickQuery}
                        maxLength={FINE_LIMITS.SEARCH_MAX_CHARS}
                        onChange={(e) => setPickQuery(e.target.value)}
                        autoComplete="off"
                        autoFocus
                    />
                </div>
                {pickTerm.length < FINE_LIMITS.SEARCH_MIN_CHARS ? (
                    <p className="py-6 text-center text-sm text-gray-500">Type an Employee ID, name or phone number to search.</p>
                ) : picking && pickResults.length === 0 ? (
                    <p className="flex items-center justify-center gap-2 py-6 text-sm text-gray-500"><Loader2 size={18} className="animate-spin" /> Searching...</p>
                ) : pickError ? (
                    <p className="py-6 text-center text-sm text-red-600">{pickError}</p>
                ) : pickResults.length === 0 ? (
                    <p className="py-6 text-center text-sm text-gray-500">No employees match “{pickTerm}”.</p>
                ) : (
                    <div className="flex max-h-[50vh] flex-col gap-2 overflow-y-auto">
                        {pickResults.map((emp) => {
                            const inactive = isInactiveEmployee(emp)
                            return (
                                <button
                                    key={emp.emp_id}
                                    type="button"
                                    disabled={inactive}
                                    onClick={() => setEmployee(emp)}
                                    title={inactive ? "Inactive employees cannot be fined" : undefined}
                                    className={`flex w-full items-center gap-3 rounded-xl border border-gray-200 bg-white px-3 py-2.5 text-left transition hover:border-red-400 hover:bg-red-50 ${inactive ? "cursor-not-allowed opacity-50" : ""}`}
                                >
                                    <Avatar name={emp.full_name} />
                                    <div className="min-w-0 flex-1">
                                        <div className="truncate text-sm font-bold text-gray-900">{emp.full_name}</div>
                                        <div className="truncate text-xs text-gray-500">
                                            {emp.emp_id}
                                            {emp.department ? ` · ${emp.department}` : ""}
                                            {emp.designation ? ` · ${emp.designation}` : ""}
                                        </div>
                                    </div>
                                    {inactive && <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-bold text-amber-800">Inactive</span>}
                                    <ChevronRight size={16} className="shrink-0 text-gray-400" />
                                </button>
                            )
                        })}
                    </div>
                )}
            </Modal>
        )
    }

    /* ---------- Step 2: fine details ---------- */
    return (
        <Modal
            title="Mark Housekeeping Fine"
            subtitle={`${employee.full_name} · ${employee.emp_id}`}
            onClose={handleClose}
            footer={
                <>
                    <button type="button" className={btnOutline} onClick={handleClose} disabled={submitting}>Cancel</button>
                    <button type="submit" form="hk-fine-form" className={btnPrimary} disabled={submitting || imageBusy}>
                        {submitting ? <><Loader2 size={16} className="animate-spin" /> Saving...</> : "Submit Fine"}
                    </button>
                </>
            }
        >
            <form id="hk-fine-form" onSubmit={handleSubmit} noValidate className="space-y-4">
                <div className="flex items-center gap-3 rounded-xl border border-gray-100 bg-gray-50 px-3 py-2.5">
                    <Avatar name={employee.full_name} />
                    <div className="min-w-0 flex-1">
                        <div className="truncate text-sm font-bold text-gray-900">{employee.full_name}</div>
                        <div className="truncate text-xs text-gray-500">
                            {employee.emp_id}
                            {employee.department ? ` · ${employee.department}` : ""}
                        </div>
                    </div>
                    {!preselected && !submitting && (
                        <button type="button" className={btnOutline} onClick={() => setEmployee(null)}>Change</button>
                    )}
                </div>

                {errors.form && (
                    <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-sm text-red-700" role="alert">
                        <AlertCircle size={16} className="mt-0.5 shrink-0" />
                        <span>{errors.form}</span>
                    </div>
                )}

                <div>
                    <label className="mb-1 block text-xs font-bold text-gray-700" htmlFor="hk-fine-amount">
                        Fine Amount (₹) <span className="text-red-600">*</span>
                    </label>
                    <div className="relative">
                        <IndianRupee size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                        <input
                            id="hk-fine-amount"
                            className={`${inputCls} pl-8`}
                            type="text"
                            inputMode="decimal"
                            autoComplete="off"
                            placeholder="e.g. 500"
                            value={amount}
                            maxLength={10}
                            disabled={submitting}
                            onChange={(e) => setAmount(e.target.value.replace(/[^\d.]/g, ""))}
                        />
                    </div>
                    {errors.amount && <span className="mt-1 block text-xs text-red-600">{errors.amount}</span>}
                </div>

                <div>
                    <label className="mb-1 block text-xs font-bold text-gray-700" htmlFor="hk-fine-area">
                        Area <span className="text-red-600">*</span>
                    </label>
                    <input
                        id="hk-fine-area"
                        className={inputCls}
                        type="text"
                        autoComplete="off"
                        placeholder="e.g. Canteen, Main Gate, Workshop"
                        value={area}
                        maxLength={FINE_LIMITS.MAX_AREA_LENGTH}
                        disabled={submitting}
                        onChange={(e) => setArea(e.target.value)}
                    />
                    {errors.area && <span className="mt-1 block text-xs text-red-600">{errors.area}</span>}
                </div>

                <div>
                    <label className="mb-1 block text-xs font-bold text-gray-700" htmlFor="hk-fine-reason">
                        Reason <span className="text-red-600">*</span>
                    </label>
                    <textarea
                        id="hk-fine-reason"
                        className={`${inputCls} min-h-[84px] resize-y`}
                        placeholder="Describe the housekeeping lapse (e.g. waste left uncleared near the work area)"
                        value={reason}
                        maxLength={FINE_LIMITS.MAX_REASON_LENGTH}
                        disabled={submitting}
                        onChange={(e) => setReason(e.target.value)}
                    />
                    <div className="flex justify-between gap-2">
                        <span className="text-xs text-red-600">{errors.reason || ""}</span>
                        <span className="text-xs text-gray-400">{reason.length}/{FINE_LIMITS.MAX_REASON_LENGTH}</span>
                    </div>
                </div>

                <EvidenceImageField
                    image={image}
                    onChange={setImage}
                    error={errors.image}
                    onError={(msg) => setErrors((p) => ({ ...p, image: msg }))}
                    disabled={submitting}
                    onBusyChange={setImageBusy}
                />
            </form>
        </Modal>
    )
}

/* ------------------------------------------------------------------ */
/* Employee fine history modal                                        */
/* ------------------------------------------------------------------ */
const DetailRow = ({ icon, label, value }) => (
    <div className="flex justify-between gap-3 text-sm">
        <span className="inline-flex shrink-0 items-center gap-1.5 text-gray-500">{icon}{label}</span>
        <span className="break-words text-right font-semibold text-gray-900">{value || "—"}</span>
    </div>
)
export { DetailRow }

export function EmployeeFineHistoryModal({ empId, refreshKey = 0, onClose, onMarkFine, onPreviewImage }) {
    const [loading, setLoading] = useState(false)
    const [error, setError] = useState(null)
    const [employee, setEmployee] = useState(null)
    const [fines, setFines] = useState([])
    const [totalCount, setTotalCount] = useState(0)
    const [totalAmount, setTotalAmount] = useState(0)

    useEffect(() => {
        let cancelled = false
        setLoading(true)
        setError(null)
        HousekeepingFineService.getEmployeeFineHistory(empId)
            .then((res) => {
                if (cancelled) return
                setEmployee(res.employee)
                setFines(res.fines)
                setTotalCount(res.totalCount)
                setTotalAmount(res.totalAmount)
            })
            .catch((err) => !cancelled && setError(err?.message || "Could not load fine history."))
            .finally(() => !cancelled && setLoading(false))
        return () => {
            cancelled = true
        }
    }, [empId, refreshKey])

    const monthStart = monthStartIST()
    const thisMonth = fines.filter((f) => (f.date || "") >= monthStart).length

    return (
        <Modal
            wide
            title={employee?.full_name || "Employee Fines"}
            subtitle={`Employee ID: ${empId} · Housekeeping fines`}
            onClose={onClose}
            footer={
                <>
                    <button type="button" className={btnOutline} onClick={onClose}>Close</button>
                    <button type="button" className={btnPrimary} disabled={!employee || loading || isInactiveEmployee(employee)} onClick={() => employee && onMarkFine(employee)}>
                        <Gavel size={16} /> Mark Fine Again
                    </button>
                </>
            }
        >
            {loading && !employee ? (
                <p className="flex items-center justify-center gap-2 py-8 text-sm text-gray-500"><Loader2 size={18} className="animate-spin" /> Loading...</p>
            ) : error ? (
                <p className="py-8 text-center text-sm text-red-600">{error}</p>
            ) : !employee ? (
                <p className="py-8 text-center text-sm text-red-600">Employee record not found.</p>
            ) : (
                <>
                    {isInactiveEmployee(employee) && (
                        <div className="mb-3 flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2.5 text-sm text-amber-800" role="status">
                            <AlertTriangle size={16} className="mt-0.5 shrink-0" />
                            <span>This employee is <strong>inactive</strong>. New fines cannot be marked; past fines are shown for reference.</span>
                        </div>
                    )}
                    {thisMonth > 1 && (
                        <div className="mb-3 flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-sm text-red-700" role="status">
                            <AlertTriangle size={16} />
                            <span>Repeat offender: <strong>{thisMonth} fines</strong> this month.</span>
                        </div>
                    )}

                    <div className="mb-3 grid grid-cols-3 gap-2">
                        {[
                            ["Total Fines", totalCount, false],
                            ["This Month", thisMonth, thisMonth > 1],
                            ["Total Amount", inr(totalAmount), true],
                        ].map(([label, value, red]) => (
                            <div key={label} className="min-w-0 rounded-lg border border-gray-100 bg-gray-50 px-3 py-2">
                                <span className="block text-[11px] text-gray-500">{label}</span>
                                <strong className={`block truncate text-base ${red ? "text-red-700" : "text-gray-900"}`}>{value}</strong>
                            </div>
                        ))}
                    </div>

                    <div className="mb-4 space-y-1.5 rounded-lg bg-gray-50 p-3">
                        <DetailRow icon={<Building2 size={13} />} label="Department" value={employee.department} />
                        <DetailRow icon={<BadgeCheck size={13} />} label="Designation" value={employee.designation} />
                        <DetailRow icon={<UserCog size={13} />} label="HOD" value={employee.hod_name ? `${employee.hod_name} (${employee.hod_id})` : employee.hod_id} />
                        <DetailRow icon={<Phone size={13} />} label="Phone" value={employee.phone_number} />
                    </div>

                    <div className="mb-2 flex items-center gap-2 text-sm font-bold text-gray-900">
                        Fine History {loading && <Loader2 size={14} className="animate-spin" />}
                    </div>
                    {fines.length === 0 ? (
                        <p className="py-6 text-center text-sm text-gray-500">No housekeeping fines recorded.</p>
                    ) : (
                        <div className="flex flex-col gap-2">
                            {fines.map((f) => (
                                <div key={f.id} className="flex items-start gap-3 rounded-lg border border-gray-100 p-2.5">
                                    {f.picture ? (
                                        <button type="button" onClick={() => onPreviewImage(f)} aria-label="View image" className="h-10 w-10 shrink-0 overflow-hidden rounded-md border border-gray-200 bg-gray-100">
                                            <img src={f.picture} alt="" loading="lazy" className="h-full w-full object-cover" />
                                        </button>
                                    ) : (
                                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md border border-gray-200 bg-gray-100 text-gray-400"><ImageIcon size={16} /></div>
                                    )}
                                    <div className="min-w-0 flex-1">
                                        <div className="flex justify-between gap-2">
                                            <span className="text-xs text-gray-500">{formatISTDate(f.date || f.created_at)}{f.area ? ` · ${f.area}` : ""}</span>
                                            <span className="whitespace-nowrap text-sm font-extrabold text-red-700">{fmtAmount(f.fine_amount)}</span>
                                        </div>
                                        <div className="mt-0.5 break-words text-sm text-gray-700">{f.reason || "—"}</div>
                                    </div>
                                </div>
                            ))}
                            {totalCount > fines.length && (
                                <p className="text-center text-xs text-gray-400">Showing latest {fines.length} of {totalCount} fines</p>
                            )}
                        </div>
                    )}
                </>
            )}
        </Modal>
    )
}

export function ImageLightbox({ fine, onClose }) {
    if (!fine) return null
    return (
        <Modal
            wide
            title={fine.employee?.full_name || "Fine Evidence"}
            subtitle={`${fmtAmount(fine.fine_amount)} · ${formatISTDate(fine.date || fine.created_at)}${fine.area ? ` · ${fine.area}` : ""}`}
            onClose={onClose}
        >
            <img src={fine.picture} alt="Fine evidence" className="mx-auto max-h-[70vh] w-auto max-w-full rounded-lg object-contain" />
        </Modal>
    )
}
