import { useCallback, useEffect, useRef, useState } from "react"
import { BadgeCheck, Building2, ChevronRight, Eye, Gavel, ImageIcon, IndianRupee, Loader2, Phone, RefreshCw, Search, UserCog, Users, X } from "lucide-react"
import AdminLayout from "../../components/layout/AdminLayout"
import Toast from "../../components/Toast"
import {
    Avatar,
    DetailRow,
    EmployeeFineHistoryModal,
    FineDateFilterBar,
    ImageLightbox,
    MarkFineModal,
    MonthCountBadge,
    fmtAmount,
} from "../../components/housekeeping/HousekeepingFineParts"
import { HousekeepingFineService, FINE_LIMITS, isInactiveEmployee, sanitizeSearchTerm } from "../../utils/housekeepingFines"
import { exportHousekeepingFinesPDF } from "../../utils/housekeepingFineExport"
import { formatISTDate, formatISTDateTime } from "../../utils/observations"

const btnPrimary =
    "inline-flex items-center justify-center gap-2 rounded-lg bg-red-600 px-4 py-2 text-xs font-bold uppercase tracking-wider text-white shadow-sm transition hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-50"
const btnOutline =
    "inline-flex items-center justify-center gap-2 rounded-lg border border-gray-200 bg-white px-4 py-2 text-xs font-bold uppercase tracking-wider text-gray-700 transition hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50"

const CountPill = ({ count }) => (
    <span className={`inline-flex min-w-[24px] items-center justify-center rounded-full px-2 py-0.5 text-xs font-bold ${count > 1 ? "bg-red-100 text-red-700" : "bg-gray-100 text-gray-600"}`}>
        {count}
    </span>
)

export default function HousekeepingFine() {
    const [toast, setToast] = useState(null)
    const notify = useCallback((type, message) => setToast({ type, message }), [])

    // Employee search
    const [query, setQuery] = useState("")
    const [results, setResults] = useState([])
    const [searching, setSearching] = useState(false)
    const [searchError, setSearchError] = useState(null)
    const searchSeq = useRef(0)

    // Recent fines: one row per employee
    const [groups, setGroups] = useState([])
    const [groupsTruncated, setGroupsTruncated] = useState(false)
    const [visibleCount, setVisibleCount] = useState(FINE_LIMITS.PAGE_SIZE)
    const [loadingFines, setLoadingFines] = useState(true)
    const [finesError, setFinesError] = useState(null)
    const [range, setRange] = useState({})
    const [exporting, setExporting] = useState(false)
    const [monthCounts, setMonthCounts] = useState(new Map())

    // Modals
    const [fineModal, setFineModal] = useState({ open: false, employee: null })
    const [previewFine, setPreviewFine] = useState(null)
    const [historyEmpId, setHistoryEmpId] = useState(null)
    const [historyRefresh, setHistoryRefresh] = useState(0)

    const term = sanitizeSearchTerm(query)
    const isSearchMode = term.length >= FINE_LIMITS.SEARCH_MIN_CHARS

    const finesReq = useRef(0)
    const loadFines = useCallback(async () => {
        const req = ++finesReq.current
        setLoadingFines(true)
        setFinesError(null)
        try {
            const res = await HousekeepingFineService.getGroupedFines(range)
            if (req !== finesReq.current) return
            setGroups(res.groups)
            setGroupsTruncated(res.truncated)
            setVisibleCount(FINE_LIMITS.PAGE_SIZE)
        } catch (err) {
            if (req === finesReq.current) setFinesError(err?.message || "Could not load recent fines.")
        } finally {
            if (req === finesReq.current) setLoadingFines(false)
        }
    }, [range])

    const loadMonthCounts = useCallback(async () => {
        try {
            setMonthCounts(await HousekeepingFineService.getCurrentMonthCounts())
        } catch {
            /* non-critical */
        }
    }, [])

    useEffect(() => {
        loadFines()
    }, [loadFines])
    useEffect(() => {
        loadMonthCounts()
    }, [loadMonthCounts])

    // Debounced employee search with stale-response protection
    useEffect(() => {
        if (!isSearchMode) {
            searchSeq.current++
            setResults([])
            setSearching(false)
            setSearchError(null)
            return
        }
        const seq = ++searchSeq.current
        setSearching(true)
        setSearchError(null)
        const t = window.setTimeout(async () => {
            try {
                const rows = await HousekeepingFineService.searchEmployees(term)
                if (seq === searchSeq.current) setResults(rows)
            } catch (err) {
                if (seq === searchSeq.current) {
                    setResults([])
                    setSearchError(err?.message || "Search failed.")
                }
            } finally {
                if (seq === searchSeq.current) setSearching(false)
            }
        }, 350)
        return () => window.clearTimeout(t)
    }, [term, isSearchMode])

    const handleExport = async () => {
        if (exporting) return
        setExporting(true)
        try {
            const { fines, truncated } = await HousekeepingFineService.getFinesForExport(range)
            if (fines.length === 0) return notify("error", "No fines found for the selected period.")
            exportHousekeepingFinesPDF(fines, range, { truncated })
            notify("success", `${fines.length} fine(s) exported.`)
        } catch (err) {
            notify("error", err?.message || "Could not export PDF.")
        } finally {
            setExporting(false)
        }
    }

    const handleFineSuccess = (fine) => {
        setFineModal({ open: false, employee: null })
        const d = fine.date || ""
        const inRange = (!range.from || d >= range.from) && (!range.to || d <= range.to)
        if (inRange) {
            const amt = Number(fine.fine_amount)
            setGroups((prev) => {
                const key = fine.emp_id ? String(fine.emp_id) : null
                const existing = key ? prev.find((g) => String(g.emp_id) === key) : undefined
                const updated = {
                    emp_id: fine.emp_id,
                    employee: fine.employee || existing?.employee || null,
                    latest: fine,
                    count: (existing?.count || 0) + 1,
                    totalAmount: (existing?.totalAmount || 0) + (Number.isFinite(amt) ? amt : 0),
                }
                return [updated, ...prev.filter((g) => g !== existing)]
            })
        }
        if (fine.emp_id) {
            const id = String(fine.emp_id)
            setMonthCounts((prev) => new Map(prev).set(id, (prev.get(id) || 0) + 1))
        }
        setHistoryRefresh((k) => k + 1)
    }

    const openMarkFine = (employee = null) => setFineModal({ open: true, employee })
    const rangeActive = Boolean(range.from || range.to)
    const visibleGroups = groups.slice(0, visibleCount)
    const hasMore = groups.length > visibleCount

    return (
        <AdminLayout>
            {toast && <Toast message={toast.message} type={toast.type} onClose={() => setToast(null)} />}

            <div className="mx-auto max-w-6xl pb-8">
                {/* Header + search */}
                <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-2.5">
                        <Gavel size={24} className="shrink-0 text-red-600" />
                        <div className="min-w-0">
                            <h2 className="text-xl font-extrabold text-gray-900">Housekeeping Fine</h2>
                            <p className="text-xs text-gray-500">Search an employee to record a housekeeping &amp; cleanliness fine</p>
                        </div>
                    </div>
                    <div className="flex w-full flex-col-reverse gap-2 sm:w-auto sm:flex-row sm:items-start">
                        <div className="w-full sm:w-[380px]">
                            <div className="relative">
                                <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                                <input
                                    type="search"
                                    className="w-full rounded-lg border border-gray-200 bg-white py-2.5 pl-9 pr-9 text-sm focus:border-red-400 focus:outline-none focus:ring-2 focus:ring-red-100"
                                    placeholder="Search by Employee ID, name or phone number"
                                    value={query}
                                    maxLength={FINE_LIMITS.SEARCH_MAX_CHARS}
                                    onChange={(e) => setQuery(e.target.value)}
                                    aria-label="Search employees"
                                    autoComplete="off"
                                />
                                {query && (
                                    <button type="button" onClick={() => setQuery("")} aria-label="Clear search" className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-gray-400 hover:text-gray-600">
                                        <X size={16} />
                                    </button>
                                )}
                            </div>
                        </div>
                        <button type="button" className={`${btnPrimary} h-[42px] whitespace-nowrap`} onClick={() => openMarkFine()}>
                            Mark Fine
                        </button>
                    </div>
                </div>

                {isSearchMode ? (
                    /* ================= SEARCH RESULTS ================= */
                    <section>
                        <div className="mb-2.5 flex items-center gap-2 text-sm font-bold text-gray-900">
                            <Users size={16} /> <span>Employees</span>
                            {!searching && <span className="rounded-full bg-gray-100 px-2 py-0.5 text-xs text-gray-600">{results.length}</span>}
                            {searching && <Loader2 size={15} className="animate-spin" />}
                        </div>
                        {searchError ? (
                            <div className="rounded-xl border border-gray-100 bg-white p-7 text-center text-sm text-red-600">{searchError}</div>
                        ) : !searching && results.length === 0 ? (
                            <div className="rounded-xl border border-gray-100 bg-white p-7 text-center text-sm text-gray-500">No employees match “{term}”.</div>
                        ) : (
                            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3" aria-busy={searching}>
                                {results.map((emp) => {
                                    const inactive = isInactiveEmployee(emp)
                                    return (
                                        <div key={emp.emp_id} className={`flex flex-col gap-3 rounded-xl border border-gray-100 bg-white p-3.5 shadow-sm ${inactive ? "opacity-60" : ""}`}>
                                            <div className="flex items-center gap-2.5">
                                                <Avatar name={emp.full_name} />
                                                <div className="min-w-0 flex-1">
                                                    <div className="truncate text-sm font-bold text-gray-900">{emp.full_name}</div>
                                                    <div className="text-xs text-gray-500">ID: {emp.emp_id}</div>
                                                </div>
                                                <MonthCountBadge count={monthCounts.get(emp.emp_id)} />
                                                {inactive && <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-bold text-amber-800">Inactive</span>}
                                            </div>
                                            <div className="space-y-1.5 rounded-lg bg-gray-50 p-2.5">
                                                <DetailRow icon={<Building2 size={13} />} label="Department" value={emp.department} />
                                                <DetailRow icon={<BadgeCheck size={13} />} label="Designation" value={emp.designation} />
                                                <DetailRow icon={<UserCog size={13} />} label="HOD" value={emp.hod_name ? `${emp.hod_name} (${emp.hod_id})` : emp.hod_id} />
                                                <DetailRow icon={<Phone size={13} />} label="Phone" value={emp.phone_number} />
                                            </div>
                                            <div className="grid grid-cols-[1fr_1.4fr] gap-2">
                                                <button type="button" className={btnOutline} onClick={() => setHistoryEmpId(String(emp.emp_id))}>
                                                    <Eye size={16} /> History
                                                </button>
                                                <button type="button" className={btnPrimary} disabled={inactive} title={inactive ? "Inactive employees cannot be fined" : undefined} onClick={() => openMarkFine(emp)}>
                                                    <Gavel size={16} /> Mark Fine
                                                </button>
                                            </div>
                                        </div>
                                    )
                                })}
                            </div>
                        )}
                    </section>
                ) : (
                    /* ================= RECENT FINES ================= */
                    <section>
                        <div className="mb-2.5 flex items-center gap-2 text-sm font-bold text-gray-900">
                            <IndianRupee size={16} /> <span>Recent Fines</span>
                            <button
                                type="button"
                                onClick={() => {
                                    loadFines()
                                    loadMonthCounts()
                                }}
                                disabled={loadingFines}
                                aria-label="Refresh fines"
                                className="ml-auto rounded p-1.5 text-gray-500 hover:bg-gray-100"
                            >
                                <RefreshCw size={15} className={loadingFines ? "animate-spin" : ""} />
                            </button>
                        </div>

                        <FineDateFilterBar range={range} onChange={setRange} onExport={handleExport} loading={loadingFines} exporting={exporting} />

                        {loadingFines ? (
                            <div className="flex items-center justify-center gap-2 rounded-xl border border-gray-100 bg-white p-7 text-sm text-gray-500">
                                <Loader2 size={18} className="animate-spin" /> Loading fines...
                            </div>
                        ) : finesError ? (
                            <div className="rounded-xl border border-gray-100 bg-white p-7 text-center text-sm text-red-600">
                                {finesError}
                                <div className="mt-3"><button className={btnOutline} onClick={loadFines}>Retry</button></div>
                            </div>
                        ) : groups.length === 0 ? (
                            <div className="rounded-xl border border-gray-100 bg-white p-7 text-center text-sm text-gray-500">
                                {rangeActive ? "No housekeeping fines found for the selected dates." : "No housekeeping fines recorded yet."}
                            </div>
                        ) : (
                            <>
                                {groupsTruncated && (
                                    <p className="mb-2 text-xs text-gray-500">
                                        Showing employees from the latest {FINE_LIMITS.EXPORT_MAX.toLocaleString("en-IN")} fines. Narrow the date range to include older records.
                                    </p>
                                )}

                                {/* Desktop table */}
                                <div className="hidden overflow-hidden rounded-xl border border-gray-100 bg-white shadow-sm md:block">
                                    <table className="w-full text-left text-sm">
                                        <thead className="bg-gray-50 text-xs font-bold uppercase tracking-wider text-gray-500">
                                            <tr>
                                                <th className="px-3 py-2.5">Last Fine</th>
                                                <th className="px-3 py-2.5">Employee</th>
                                                <th className="px-3 py-2.5">Department</th>
                                                <th className="px-3 py-2.5">Area</th>
                                                <th className="px-3 py-2.5 text-center">Fines</th>
                                                <th className="px-3 py-2.5">Total Amount</th>
                                                <th className="px-3 py-2.5">Last Reason</th>
                                                <th className="px-3 py-2.5">Image</th>
                                                <th className="w-8" />
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-gray-50">
                                            {visibleGroups.map((g) => {
                                                const f = g.latest
                                                return (
                                                    <tr key={g.emp_id ?? `fine-${f.id}`} className="cursor-pointer hover:bg-red-50/50" onClick={() => g.emp_id && setHistoryEmpId(String(g.emp_id))}>
                                                        <td className="whitespace-nowrap px-3 py-2.5">{formatISTDate(f.date || f.created_at)}</td>
                                                        <td className="px-3 py-2.5">
                                                            <div className="flex flex-wrap items-center gap-1.5">
                                                                <span className="font-bold text-gray-900">{g.employee?.full_name || "Unknown"}</span>
                                                                <MonthCountBadge count={g.emp_id ? monthCounts.get(String(g.emp_id)) : undefined} />
                                                            </div>
                                                            <div className="text-xs text-gray-500">{g.emp_id}</div>
                                                        </td>
                                                        <td className="px-3 py-2.5">{g.employee?.department || "—"}</td>
                                                        <td className="px-3 py-2.5">{f.area || "—"}</td>
                                                        <td className="px-3 py-2.5 text-center"><CountPill count={g.count} /></td>
                                                        <td className="whitespace-nowrap px-3 py-2.5 font-extrabold text-red-700">{fmtAmount(String(g.totalAmount))}</td>
                                                        <td className="min-w-[200px] max-w-[360px] break-words px-3 py-2.5 text-gray-700">{f.reason || "—"}</td>
                                                        <td className="px-3 py-2.5">
                                                            {f.picture ? (
                                                                <button
                                                                    type="button"
                                                                    className="h-10 w-10 overflow-hidden rounded-md border border-gray-200 bg-gray-100"
                                                                    onClick={(e) => {
                                                                        e.stopPropagation()
                                                                        setPreviewFine(f)
                                                                    }}
                                                                    aria-label="View latest image"
                                                                >
                                                                    <img src={f.picture} alt="" loading="lazy" className="h-full w-full object-cover" />
                                                                </button>
                                                            ) : (
                                                                "—"
                                                            )}
                                                        </td>
                                                        <td className="px-2"><ChevronRight size={16} className="text-gray-400" /></td>
                                                    </tr>
                                                )
                                            })}
                                        </tbody>
                                    </table>
                                </div>

                                {/* Mobile cards */}
                                <div className="flex flex-col gap-2.5 md:hidden">
                                    {visibleGroups.map((g) => {
                                        const f = g.latest
                                        return (
                                            <div
                                                key={g.emp_id ?? `fine-${f.id}`}
                                                role="button"
                                                tabIndex={0}
                                                className="cursor-pointer rounded-xl border border-gray-100 bg-white p-3 shadow-sm active:bg-gray-50"
                                                onClick={() => g.emp_id && setHistoryEmpId(String(g.emp_id))}
                                                onKeyDown={(e) => {
                                                    if ((e.key === "Enter" || e.key === " ") && g.emp_id) {
                                                        e.preventDefault()
                                                        setHistoryEmpId(String(g.emp_id))
                                                    }
                                                }}
                                            >
                                                <div className="flex gap-3">
                                                    {f.picture ? (
                                                        <button
                                                            type="button"
                                                            className="h-14 w-14 shrink-0 overflow-hidden rounded-md border border-gray-200 bg-gray-100"
                                                            onClick={(e) => {
                                                                e.stopPropagation()
                                                                setPreviewFine(f)
                                                            }}
                                                            aria-label="View latest image"
                                                        >
                                                            <img src={f.picture} alt="" loading="lazy" className="h-full w-full object-cover" />
                                                        </button>
                                                    ) : (
                                                        <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-md border border-gray-200 bg-gray-100 text-gray-400"><ImageIcon size={18} /></div>
                                                    )}
                                                    <div className="min-w-0 flex-1">
                                                        <div className="flex justify-between gap-2">
                                                            <div className="truncate text-sm font-bold text-gray-900">{g.employee?.full_name || "Unknown"}</div>
                                                            <div className="whitespace-nowrap text-sm font-extrabold text-red-700">{fmtAmount(String(g.totalAmount))}</div>
                                                        </div>
                                                        <div className="text-xs text-gray-500">
                                                            {g.emp_id}
                                                            {g.employee?.department ? ` · ${g.employee.department}` : ""}
                                                            {f.area ? ` · ${f.area}` : ""}
                                                        </div>
                                                        <div className="mt-1 flex flex-wrap gap-1.5">
                                                            <span className={`rounded-full px-2 py-0.5 text-xs font-bold ${g.count > 1 ? "bg-red-100 text-red-700" : "bg-gray-100 text-gray-600"}`}>
                                                                {g.count} {g.count === 1 ? "fine" : "fines"}
                                                            </span>
                                                            <MonthCountBadge count={g.emp_id ? monthCounts.get(String(g.emp_id)) : undefined} />
                                                        </div>
                                                        <div className="mt-1 break-words text-sm text-gray-700">Reason: {f.reason || "—"}</div>
                                                        <div className="mt-1 text-[11px] text-gray-400">{formatISTDateTime(f.created_at)}</div>
                                                    </div>
                                                </div>
                                            </div>
                                        )
                                    })}
                                </div>

                                {hasMore && (
                                    <div className="mt-3.5 text-center">
                                        <button className={btnOutline} onClick={() => setVisibleCount((n) => n + FINE_LIMITS.PAGE_SIZE)}>
                                            Load More ({groups.length - visibleCount} more)
                                        </button>
                                    </div>
                                )}
                            </>
                        )}
                    </section>
                )}
            </div>

            {historyEmpId && (
                <EmployeeFineHistoryModal
                    empId={historyEmpId}
                    refreshKey={historyRefresh}
                    onClose={() => setHistoryEmpId(null)}
                    onMarkFine={(emp) => {
                        setHistoryEmpId(null)
                        openMarkFine(emp)
                    }}
                    onPreviewImage={setPreviewFine}
                />
            )}

            {fineModal.open && (
                <MarkFineModal
                    key={fineModal.employee?.emp_id || "picker"}
                    employee={fineModal.employee}
                    onClose={() => setFineModal({ open: false, employee: null })}
                    onSuccess={handleFineSuccess}
                    notify={notify}
                />
            )}

            <ImageLightbox fine={previewFine} onClose={() => setPreviewFine(null)} />
        </AdminLayout>
    )
}
