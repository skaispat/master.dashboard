import { useState, useEffect, useMemo, useCallback } from "react"
import { useSearchParams } from "react-router-dom"
import {
    AlertTriangle,
    CheckCircle2,
    Search,
    PlusCircle,
    ShieldCheck,
    Loader2,
} from "lucide-react"
import AdminLayout from "../../components/layout/AdminLayout"
import Toast from "../../components/Toast"
import { PriorityBadge, StatusBadge } from "../../components/observations/ObservationBadges"
import CreateObservationModal from "../../components/observations/CreateObservationModal"
import ObservationDetailModal from "../../components/observations/ObservationDetailModal"
import ImagePreviewModal from "../../components/observations/ImagePreviewModal"
import {
    fetchObservations,
    fetchDepartments,
    fetchAssignableUsers,
    fetchCurrentChecklistUser,
    isOverdue,
    formatISTDate,
    getObservationPhotosInfo,
} from "../../utils/observations"

export default function Observations() {
    const [searchParams, setSearchParams] = useSearchParams()

    const [loading, setLoading] = useState(true)
    const [observations, setObservations] = useState([])
    const [departments, setDepartments] = useState([])
    const [users, setUsers] = useState([])
    const [currentUser, setCurrentUser] = useState(null)

    const [previewImage, setPreviewImage] = useState(null)
    const [showCreateModal, setShowCreateModal] = useState(false)
    const [selectedObs, setSelectedObs] = useState(null)
    const [toast, setToast] = useState(null)

    const currentFilter = searchParams.get("filter") || "ALL"
    const [deptFilter, setDeptFilter] = useState("ALL")
    const [searchQuery, setSearchQuery] = useState("")

    const deptNameOf = useCallback(
        (deptId) => departments.find((d) => Number(d.dept_id) === Number(deptId))?.dept_name || "Plant",
        [departments]
    )

    const userNameOf = useCallback(
        (empId) => users.find((u) => Number(u.emp_id) === Number(empId))?.full_name || `#${empId}`,
        [users]
    )

    const applyLoadedData = useCallback(
        ([obs, depts, assignable, me]) => {
            setObservations(obs)
            setDepartments(depts)
            setUsers(assignable)
            setCurrentUser(me)

            const paramId = searchParams.get("obsId") || searchParams.get("taskId")
            if (paramId) {
                const match = obs.find(
                    (o) => String(o.id) === paramId || o.observation_number === paramId
                )
                if (match) setSelectedObs(match)
            }
        },
        [searchParams]
    )

    const handleRefresh = useCallback(async () => {
        setLoading(true)
        try {
            const results = await Promise.all([
                fetchObservations(),
                fetchDepartments(),
                fetchAssignableUsers(),
                fetchCurrentChecklistUser(sessionStorage.getItem("username")),
            ])
            applyLoadedData(results)
        } catch (err) {
            console.error("Failed to load observations:", err)
            setToast({ message: "Failed to load observations.", type: "error" })
        } finally {
            setLoading(false)
        }
    }, [applyLoadedData])

    useEffect(() => {
        let cancelled = false
        Promise.all([
            fetchObservations(),
            fetchDepartments(),
            fetchAssignableUsers(),
            fetchCurrentChecklistUser(sessionStorage.getItem("username")),
        ])
            .then((results) => {
                if (!cancelled) applyLoadedData(results)
            })
            .catch((err) => {
                console.error("Failed to load observations:", err)
                if (!cancelled) setToast({ message: "Failed to load observations.", type: "error" })
            })
            .finally(() => {
                if (!cancelled) setLoading(false)
            })
        return () => {
            cancelled = true
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [])

    const setFilter = (filterKey) => {
        setSearchParams({ filter: filterKey })
    }

    const filteredObservations = useMemo(() => {
        const q = searchQuery.trim().toLowerCase()
        return observations.filter((obs) => {
            const dName = deptNameOf(obs.dept_id)
            const matchesSearch =
                q === "" ||
                (obs.observation_number || "").toLowerCase().includes(q) ||
                (obs.observation_text || "").toLowerCase().includes(q) ||
                (obs.area || "").toLowerCase().includes(q) ||
                dName.toLowerCase().includes(q)

            const matchesDept = deptFilter === "ALL" || dName === deptFilter

            const overdue = isOverdue(obs) || obs.status === "OVERDUE"
            const isCompleted = obs.status === "COMPLETED" || obs.status === "CLOSED"

            if (!matchesSearch || !matchesDept) return false
            if (currentFilter === "ALL") return true
            if (currentFilter === "ACTIVE") {
                return (
                    (obs.status === "ASSIGNED" || obs.status === "IN_PROGRESS" || obs.status === "OPEN") &&
                    !overdue
                )
            }
            if (currentFilter === "REWORK_REQUIRED") return obs.status === "REWORK_REQUIRED"
            if (currentFilter === "SUBMITTED_FOR_REVIEW") return obs.status === "SUBMITTED_FOR_REVIEW"
            if (currentFilter === "OVERDUE") return overdue
            if (currentFilter === "COMPLETED") return isCompleted
            return true
        })
    }, [observations, searchQuery, deptFilter, currentFilter, deptNameOf])

    const filterTabs = useMemo(
        () => [
            { key: "ALL", label: "All Tasks", dotColor: "#64748b", count: observations.length },
            {
                key: "ACTIVE",
                label: "Active",
                dotColor: "#0284c7",
                count: observations.filter(
                    (o) =>
                        (o.status === "ASSIGNED" || o.status === "IN_PROGRESS" || o.status === "OPEN") &&
                        !isOverdue(o)
                ).length,
            },
            {
                key: "REWORK_REQUIRED",
                label: "Rework Required",
                dotColor: "#f97316",
                count: observations.filter((o) => o.status === "REWORK_REQUIRED").length,
            },
            {
                key: "SUBMITTED_FOR_REVIEW",
                label: "Pending Verification",
                dotColor: "#f59e0b",
                count: observations.filter((o) => o.status === "SUBMITTED_FOR_REVIEW").length,
            },
            {
                key: "OVERDUE",
                label: "Overdue",
                dotColor: "#ef4444",
                count: observations.filter((o) => o.status === "OVERDUE" || isOverdue(o)).length,
            },
            {
                key: "COMPLETED",
                label: "Completed",
                dotColor: "#10b981",
                count: observations.filter((o) => o.status === "COMPLETED" || o.status === "CLOSED").length,
            },
        ],
        [observations]
    )

    return (
        <AdminLayout>
            <div className="w-full">
                {/* Top Header */}
                <div className="flex items-center justify-between flex-wrap gap-3.5 mb-4">
                    <div className="flex items-center gap-2.5">
                        <h2 className="text-[1.4rem] font-extrabold text-slate-900 m-0">Observations</h2>
                    </div>

                    <div className="flex items-center gap-2.5 flex-wrap">
                        <button
                            type="button"
                            onClick={() => setShowCreateModal(true)}
                            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 min-h-[40px] rounded-lg bg-gradient-to-br from-[#dc2626] to-[#b91c1c] hover:from-[#b91c1c] hover:to-[#991b1b] text-white font-bold text-sm shadow-[0_2px_6px_rgba(185,28,28,0.28)] hover:shadow-[0_4px_12px_rgba(185,28,28,0.38)] hover:-translate-y-px transition-all whitespace-nowrap"
                        >
                            <PlusCircle size={16} />
                            <span>Add Observation</span>
                        </button>
                    </div>
                </div>

                {/* Stage Filter Tabs */}
                <div className="flex items-center gap-2 overflow-x-auto pb-1.5 mb-4">
                    {filterTabs.map((tab) => {
                        const isActive = currentFilter === tab.key
                        return (
                            <button
                                key={tab.key}
                                type="button"
                                onClick={() => setFilter(tab.key)}
                                className={`inline-flex items-center gap-2 px-3.5 py-[7px] rounded-full text-[0.82rem] font-semibold border whitespace-nowrap transition-none ${
                                    isActive
                                        ? "bg-[#b91c1c] border-[#b91c1c] text-white shadow-[0_2px_8px_rgba(185,28,28,0.28)]"
                                        : "bg-white border-slate-200 text-slate-600 shadow-[0_1px_2px_rgba(0,0,0,0.04)]"
                                }`}
                            >
                                <span
                                    className="w-2 h-2 rounded-full shrink-0"
                                    style={{ background: isActive ? "#ffffff" : tab.dotColor }}
                                />
                                <span>{tab.label}</span>
                                <span
                                    className={`inline-flex items-center justify-center min-w-[22px] h-5 px-1.5 rounded-full text-[0.72rem] font-bold ${
                                        isActive
                                            ? "bg-white/25 text-white"
                                            : "bg-slate-100 text-slate-600"
                                    }`}
                                >
                                    {tab.count}
                                </span>
                            </button>
                        )
                    })}
                </div>

                {/* Search & Department Filter */}
                <div className="flex items-center justify-between gap-3 mb-4 flex-wrap">
                    <div className="relative flex-[1_1_280px]">
                        <Search
                            size={16}
                            className="text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                        />
                        <input
                            type="text"
                            placeholder="Search observation number, area, observation..."
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            className="w-full pl-9 pr-3.5 py-2.5 bg-white border border-slate-300 rounded-lg text-slate-900 text-sm outline-none focus:border-[#b91c1c] focus:ring-[3px] focus:ring-[rgba(185,28,28,0.18)] min-h-[42px]"
                        />
                    </div>

                    <div className="w-full sm:w-[190px]">
                        <select
                            value={deptFilter}
                            onChange={(e) => setDeptFilter(e.target.value)}
                            className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg text-slate-900 text-[0.82rem] outline-none focus:border-[#b91c1c] focus:ring-[3px] focus:ring-[rgba(185,28,28,0.18)] min-h-[42px]"
                        >
                            <option value="ALL">All Departments</option>
                            {departments.map((d) => (
                                <option key={d.dept_id} value={d.dept_name}>
                                    {d.dept_name}
                                </option>
                            ))}
                        </select>
                    </div>
                </div>

                {/* Loading / Empty / Table + Mobile Cards */}
                {loading ? (
                    <div className="bg-white border border-slate-200 rounded-[14px] px-6 py-12 text-center flex flex-col items-center justify-center gap-3 shadow-sm">
                        <Loader2 size={32} className="text-[#b91c1c] animate-spin" />
                        <div>
                            <div className="font-bold text-[0.96rem] text-slate-900">
                                Loading Observations...
                            </div>
                            <div className="text-[0.8rem] text-slate-500 mt-0.5">
                                Fetching checklist action items and progress
                            </div>
                        </div>
                    </div>
                ) : filteredObservations.length === 0 ? (
                    <div className="bg-white border border-slate-200 rounded-[14px] text-center py-12 px-5 text-slate-500 shadow-sm">
                        <CheckCircle2 size={36} color="#10b981" className="mx-auto mb-2.5" />
                        <h4 className="text-base font-bold text-slate-900 mb-1">No observations found</h4>
                        <p className="text-[0.82rem] mb-3.5">No observations in this category.</p>
                        <button
                            type="button"
                            onClick={() => setShowCreateModal(true)}
                            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 min-h-[36px] rounded-md bg-gradient-to-br from-[#dc2626] to-[#b91c1c] hover:from-[#b91c1c] hover:to-[#991b1b] text-white font-bold text-xs shadow-sm transition-all"
                        >
                            <PlusCircle size={15} />
                            <span>Add Observation</span>
                        </button>
                    </div>
                ) : (
                    <>
                        {/* Desktop Table View */}
                        <div className="hidden md:block w-full overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
                            <table className="w-full border-collapse text-left text-sm min-w-[680px]">
                                <thead>
                                    <tr>
                                        <th className="bg-slate-50 px-4 py-3.5 font-bold text-slate-600 uppercase text-[0.725rem] tracking-wider border-b border-slate-200 whitespace-nowrap min-w-[150px]">
                                            Sr No
                                        </th>
                                        <th className="bg-slate-50 px-4 py-3.5 font-bold text-slate-600 uppercase text-[0.725rem] tracking-wider border-b border-slate-200 whitespace-nowrap">
                                            Observation &amp; Task
                                        </th>
                                        <th className="bg-slate-50 px-4 py-3.5 font-bold text-slate-600 uppercase text-[0.725rem] tracking-wider border-b border-slate-200 whitespace-nowrap min-w-[120px]">
                                            Before Image
                                        </th>
                                        <th className="bg-slate-50 px-4 py-3.5 font-bold text-slate-600 uppercase text-[0.725rem] tracking-wider border-b border-slate-200 whitespace-nowrap min-w-[130px]">
                                            After Image
                                        </th>
                                        <th className="bg-slate-50 px-4 py-3.5 font-bold text-slate-600 uppercase text-[0.725rem] tracking-wider border-b border-slate-200 whitespace-nowrap">
                                            Department &amp; Area
                                        </th>
                                        <th className="bg-slate-50 px-4 py-3.5 font-bold text-slate-600 uppercase text-[0.725rem] tracking-wider border-b border-slate-200 whitespace-nowrap">
                                            Priority
                                        </th>
                                        <th className="bg-slate-50 px-4 py-3.5 font-bold text-slate-600 uppercase text-[0.725rem] tracking-wider border-b border-slate-200 whitespace-nowrap">
                                            Due Date
                                        </th>
                                        <th className="bg-slate-50 px-4 py-3.5 font-bold text-slate-600 uppercase text-[0.725rem] tracking-wider border-b border-slate-200 whitespace-nowrap">
                                            Status
                                        </th>
                                        <th className="bg-slate-50 px-4 py-3.5 font-bold text-slate-600 uppercase text-[0.725rem] tracking-wider border-b border-slate-200 whitespace-nowrap text-right">
                                            Action
                                        </th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {filteredObservations.map((obs, index) => {
                                        const overdue = isOverdue(obs)
                                        const isPendingVerification = obs.status === "SUBMITTED_FOR_REVIEW"
                                        const photoInfo = getObservationPhotosInfo(obs)
                                        const obsNum =
                                            obs.observation_number ||
                                            `SKACL/${new Date().getFullYear()}/OB-${String(index + 1).padStart(3, "0")}`

                                        return (
                                            <tr
                                                key={obs.id}
                                                onClick={() => setSelectedObs(obs)}
                                                className="cursor-pointer transition-colors hover:bg-slate-50"
                                                style={{
                                                    background: overdue
                                                        ? "rgba(239, 68, 68, 0.04)"
                                                        : isPendingVerification
                                                            ? "rgba(245, 158, 11, 0.05)"
                                                            : undefined,
                                                    borderLeft: isPendingVerification
                                                        ? "4px solid #f59e0b"
                                                        : undefined,
                                                }}
                                            >
                                                {/* Sr No */}
                                                <td className="px-4 py-3.5 border-b border-slate-200 font-bold font-mono text-[#b91c1c] whitespace-nowrap align-middle">
                                                    <div className="flex items-center gap-1.5">
                                                        {overdue && <AlertTriangle size={14} color="#ef4444" />}
                                                        <span>{obsNum}</span>
                                                    </div>
                                                </td>

                                                {/* Observation & Task */}
                                                <td className="px-4 py-3.5 border-b border-slate-200 max-w-[300px] align-middle">
                                                    <div className="min-w-0">
                                                        <div className="font-bold text-slate-900 text-[0.88rem] truncate">
                                                            {obs.observation_text?.split("\n")[0] ||
                                                                obs.area ||
                                                                "Observation"}
                                                        </div>
                                                        {obs.observation_text && (
                                                            <div className="text-[0.78rem] text-slate-500 truncate">
                                                                {obs.observation_text}
                                                            </div>
                                                        )}
                                                    </div>
                                                </td>

                                                {/* Before Image */}
                                                <td className="px-4 py-3.5 border-b border-slate-200 align-middle">
                                                    {photoInfo.beforeUrl ? (
                                                        <div className="flex items-center gap-1.5">
                                                            <img
                                                                src={photoInfo.beforeUrl}
                                                                alt="Before condition"
                                                                title="Before condition (Click to view full photo)"
                                                                onClick={(e) => {
                                                                    e.stopPropagation()
                                                                    setPreviewImage({
                                                                        url: photoInfo.beforeUrl,
                                                                        title: `Before Condition — ${obsNum}`,
                                                                        badgeText: "BEFORE HAZARD",
                                                                        badgeBg: "rgba(239, 68, 68, 0.15)",
                                                                        badgeColor: "#f87171",
                                                                    })
                                                                }}
                                                                className="w-[42px] h-[42px] rounded-md object-cover cursor-zoom-in border border-slate-200 shadow-sm shrink-0"
                                                            />
                                                            <span className="text-[0.7rem] font-bold text-slate-500 bg-slate-100 px-1.5 py-0.5 rounded whitespace-nowrap">
                                                                Before
                                                                {photoInfo.beforeCount > 1
                                                                    ? ` (+${photoInfo.beforeCount - 1})`
                                                                    : ""}
                                                            </span>
                                                        </div>
                                                    ) : (
                                                        <span className="text-xs text-slate-400">—</span>
                                                    )}
                                                </td>

                                                {/* After Image */}
                                                <td className="px-4 py-3.5 border-b border-slate-200 align-middle">
                                                    {photoInfo.afterUrl ? (
                                                        <div className="flex items-center gap-1.5">
                                                            <img
                                                                src={photoInfo.afterUrl}
                                                                alt={
                                                                    photoInfo.isCompleted
                                                                        ? "After resolution"
                                                                        : "After / Partial proof"
                                                                }
                                                                title={
                                                                    photoInfo.isCompleted
                                                                        ? "After resolution (Click to view)"
                                                                        : "After / Partial work (Click to view)"
                                                                }
                                                                onClick={(e) => {
                                                                    e.stopPropagation()
                                                                    setPreviewImage({
                                                                        url: photoInfo.afterUrl,
                                                                        title: photoInfo.isCompleted
                                                                            ? `After Resolution Proof — ${obsNum}`
                                                                            : `After / Partial Correction — ${obsNum}`,
                                                                        badgeText: photoInfo.isCompleted
                                                                            ? "RESOLVED PROOF"
                                                                            : "PARTIAL WORK",
                                                                        badgeBg: photoInfo.isCompleted
                                                                            ? "rgba(22, 163, 74, 0.15)"
                                                                            : "rgba(245, 158, 11, 0.15)",
                                                                        badgeColor: photoInfo.isCompleted
                                                                            ? "#4ade80"
                                                                            : "#fbbf24",
                                                                    })
                                                                }}
                                                                style={{
                                                                    border: photoInfo.isCompleted
                                                                        ? "1px solid #86efac"
                                                                        : "1px solid #fde047",
                                                                }}
                                                                className="w-[42px] h-[42px] rounded-md object-cover cursor-zoom-in shadow-sm shrink-0"
                                                            />
                                                            <span
                                                                className="text-[0.7rem] font-bold px-1.5 py-0.5 rounded whitespace-nowrap"
                                                                style={{
                                                                    color: photoInfo.isCompleted
                                                                        ? "#15803d"
                                                                        : photoInfo.isPendingReview
                                                                            ? "#4338ca"
                                                                            : "#b45309",
                                                                    background: photoInfo.isCompleted
                                                                        ? "#dcfce7"
                                                                        : photoInfo.isPendingReview
                                                                            ? "#e0e7ff"
                                                                            : "#fef3c7",
                                                                }}
                                                            >
                                                                After
                                                                {photoInfo.afterCount > 1
                                                                    ? ` (+${photoInfo.afterCount - 1})`
                                                                    : ""}
                                                            </span>
                                                        </div>
                                                    ) : (
                                                        <span className="text-xs text-slate-400">—</span>
                                                    )}
                                                </td>

                                                {/* Department & Area */}
                                                <td className="px-4 py-3.5 border-b border-slate-200 align-middle">
                                                    <div className="font-semibold text-slate-900">
                                                        {deptNameOf(obs.dept_id)}
                                                    </div>
                                                    <div className="text-xs text-slate-500">
                                                        {obs.area || "Plant Site"}
                                                    </div>
                                                </td>

                                                {/* Priority */}
                                                <td className="px-4 py-3.5 border-b border-slate-200 align-middle">
                                                    <PriorityBadge
                                                        priority={obs.priority || "MEDIUM"}
                                                        showRisk={false}
                                                    />
                                                </td>

                                                {/* Due Date */}
                                                <td
                                                    className={`px-4 py-3.5 border-b border-slate-200 text-[0.8rem] whitespace-nowrap align-middle ${
                                                        overdue
                                                            ? "text-[#ef4444] font-bold"
                                                            : "text-slate-500 font-medium"
                                                    }`}
                                                >
                                                    {formatISTDate(obs.due_date)}
                                                </td>

                                                {/* Status */}
                                                <td className="px-4 py-3.5 border-b border-slate-200 align-middle">
                                                    <StatusBadge status={obs.status} />
                                                </td>

                                                {/* Action */}
                                                <td className="px-4 py-3.5 border-b border-slate-200 text-right align-middle">
                                                    {isPendingVerification ? (
                                                        <button
                                                            type="button"
                                                            onClick={(e) => {
                                                                e.stopPropagation()
                                                                setSelectedObs(obs)
                                                            }}
                                                            className="inline-flex items-center gap-1.5 font-bold px-2.5 py-1 text-[0.76rem] rounded-md bg-amber-100 text-amber-800 border border-amber-300 hover:bg-amber-200 transition-colors"
                                                        >
                                                            <ShieldCheck size={13} />
                                                            <span>Inspect &amp; Verify →</span>
                                                        </button>
                                                    ) : (
                                                        <button
                                                            type="button"
                                                            onClick={(e) => {
                                                                e.stopPropagation()
                                                                setSelectedObs(obs)
                                                            }}
                                                            className="px-2.5 py-1.5 rounded-md text-[0.78rem] text-[#b91c1c] font-bold hover:bg-slate-100 transition-colors"
                                                        >
                                                            View Details →
                                                        </button>
                                                    )}
                                                </td>
                                            </tr>
                                        )
                                    })}
                                </tbody>
                            </table>
                        </div>

                        {/* Mobile Cards View */}
                        <div className="flex flex-col gap-3 md:hidden">
                            {filteredObservations.map((obs, index) => {
                                const overdue = isOverdue(obs)
                                const isPendingVerification = obs.status === "SUBMITTED_FOR_REVIEW"
                                const obsNum =
                                    obs.observation_number ||
                                    `SKACL/${new Date().getFullYear()}/OB-${String(index + 1).padStart(3, "0")}`

                                return (
                                    <div
                                        key={obs.id}
                                        onClick={() => setSelectedObs(obs)}
                                        className="border border-slate-200 rounded-xl p-4 shadow-sm flex flex-col gap-3 cursor-pointer active:bg-slate-50 transition-colors"
                                        style={{
                                            borderLeft: isPendingVerification
                                                ? "4px solid #f59e0b"
                                                : overdue
                                                    ? "4px solid #ef4444"
                                                    : undefined,
                                            background: isPendingVerification
                                                ? "rgba(245, 158, 11, 0.03)"
                                                : overdue
                                                    ? "rgba(239, 68, 68, 0.03)"
                                                    : "#ffffff",
                                        }}
                                    >
                                        <div className="flex justify-between items-center gap-2 flex-wrap">
                                            <div className="flex items-center gap-2 flex-wrap">
                                                {overdue && <AlertTriangle size={15} color="#ef4444" />}
                                                <span className="font-extrabold font-mono text-[#b91c1c] text-[0.88rem]">
                                                    #{index + 1} • {obsNum}
                                                </span>
                                                <PriorityBadge
                                                    priority={obs.priority || "MEDIUM"}
                                                    showRisk={false}
                                                />
                                            </div>
                                            <StatusBadge status={obs.status} />
                                        </div>

                                        <div className="text-[0.88rem] font-bold text-slate-900 leading-snug">
                                            {obs.observation_text?.split("\n")[0] || obs.area || "Observation"}
                                        </div>

                                        <div className="flex justify-between items-center gap-2">
                                            <span className="text-xs text-slate-500 font-medium">
                                                Department / Area
                                            </span>
                                            <span className="text-[0.82rem] font-semibold text-slate-900 text-right">
                                                {deptNameOf(obs.dept_id)} • {obs.area || "Site"}
                                            </span>
                                        </div>

                                        <div className="flex justify-between items-center gap-2">
                                            <span className="text-xs text-slate-500 font-medium">
                                                Target Date
                                            </span>
                                            <span
                                                className={`text-[0.82rem] text-right ${
                                                    overdue
                                                        ? "text-[#ef4444] font-bold"
                                                        : "text-slate-500 font-medium"
                                                }`}
                                            >
                                                {formatISTDate(obs.due_date)} {overdue ? "(Overdue)" : ""}
                                            </span>
                                        </div>

                                        <div className="mt-1 flex justify-end">
                                            {isPendingVerification ? (
                                                <button
                                                    type="button"
                                                    onClick={(e) => {
                                                        e.stopPropagation()
                                                        setSelectedObs(obs)
                                                    }}
                                                    className="w-full justify-center flex items-center gap-1.5 font-bold px-3 py-2 rounded-md bg-amber-100 text-amber-800 border border-amber-300 text-xs"
                                                >
                                                    <ShieldCheck size={15} />
                                                    <span>Inspect &amp; Verify →</span>
                                                </button>
                                            ) : (
                                                <button
                                                    type="button"
                                                    onClick={(e) => {
                                                        e.stopPropagation()
                                                        setSelectedObs(obs)
                                                    }}
                                                    className="w-full justify-center flex items-center gap-1.5 font-bold px-3 py-2 rounded-md bg-white text-slate-700 border border-slate-200 text-xs hover:bg-slate-50"
                                                >
                                                    <span>View Details →</span>
                                                </button>
                                            )}
                                        </div>
                                    </div>
                                )
                            })}
                        </div>
                    </>
                )}

                {/* Modals */}
                <CreateObservationModal
                    isOpen={showCreateModal}
                    onClose={() => setShowCreateModal(false)}
                    onCreated={handleRefresh}
                    departments={departments}
                    currentUser={currentUser}
                    onToast={setToast}
                />

                <ObservationDetailModal
                    key={selectedObs?.id || "closed"}
                    observation={selectedObs}
                    isOpen={Boolean(selectedObs)}
                    onClose={() => setSelectedObs(null)}
                    onUpdated={handleRefresh}
                    deptNameOf={deptNameOf}
                    userNameOf={userNameOf}
                    currentUser={currentUser}
                    onToast={setToast}
                />

                <ImagePreviewModal
                    key={previewImage?.url || "closed"}
                    isOpen={Boolean(previewImage)}
                    onClose={() => setPreviewImage(null)}
                    imageUrl={previewImage?.url || null}
                    title={previewImage?.title}
                    badge={
                        previewImage?.badgeText
                            ? {
                                  text: previewImage.badgeText,
                                  bg: previewImage.badgeBg,
                                  color: previewImage.badgeColor,
                              }
                            : undefined
                    }
                />

                {toast && (
                    <Toast
                        message={toast.message}
                        type={toast.type}
                        onClose={() => setToast(null)}
                    />
                )}
            </div>
        </AdminLayout>
    )
}
