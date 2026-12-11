import { useState, useEffect } from "react"
import confetti from "canvas-confetti"
import {
    Building2,
    MapPin,
    Calendar,
    AlertCircle,
    CheckCircle2,
    RotateCcw,
    Clock,
    Download,
    ShieldCheck,
    X,
} from "lucide-react"
import PhotoUploader from "../PhotoUploader"
import PhotoGallery from "./PhotoGallery"
import { PriorityBadge, StatusBadge } from "./ObservationBadges"
import {
    formatISTDate,
    formatISTDateTime,
    getObservationPhotosInfo,
    isBoilerplateRemark,
    submitObservationUpdate,
    reviewObservation,
} from "../../utils/observations"
import { exportObservationReportPDF } from "../../utils/observationPdfExport"

export default function ObservationDetailModal({
    observation,
    isOpen,
    onClose,
    onUpdated,
    deptNameOf,
    userNameOf,
    currentUser,
    onToast,
}) {
    const [solutionRemarks, setSolutionRemarks] = useState("")
    const [photos, setPhotos] = useState([])
    const [resolutionStage, setResolutionStage] = useState("COMPLETED")

    const [officerNotes, setOfficerNotes] = useState("")
    const [approvalRemarks, setApprovalRemarks] = useState("")
    const [showReworkBox, setShowReworkBox] = useState(false)
    const [showApproveBox, setShowApproveBox] = useState(false)
    const [isSubmitting, setIsSubmitting] = useState(false)
    const [isExporting, setIsExporting] = useState(false)

    useEffect(() => {
        if (!isOpen) return
        const handleKeyDown = (e) => {
            if (e.key === "Escape") onClose()
        }
        document.body.style.overflow = "hidden"
        window.addEventListener("keydown", handleKeyDown)
        return () => {
            document.body.style.overflow = "unset"
            window.removeEventListener("keydown", handleKeyDown)
        }
    }, [isOpen, onClose])

    if (!isOpen || !observation) return null

    const obs = observation
    const isCompleted = obs.status === "COMPLETED" || obs.status === "CLOSED"
    const isPendingVerification = obs.status === "SUBMITTED_FOR_REVIEW"
    const isRework = obs.status === "REWORK_REQUIRED"

    const { beforePhotos, afterPhotos } = getObservationPhotosInfo(obs)
    const correctiveActions = obs.corrective_actions || []
    const latestAction = correctiveActions.length > 0 ? correctiveActions[correctiveActions.length - 1] : null

    const deptName = deptNameOf ? deptNameOf(obs.dept_id) : "Plant"
    const areaName = obs.area || ""
    const assignerName = obs.created_by ? userNameOf?.(obs.created_by) : null
    const assigneeName = obs.assigned_to ? userNameOf?.(obs.assigned_to) : null
    const approverName = obs.completed_by
        ? userNameOf?.(obs.completed_by)
        : latestAction?.approved_by
            ? userNameOf?.(latestAction.approved_by)
            : null

    const problemText = obs.observation_text || ""
    const recommendedAction = !isBoilerplateRemark(obs.solution_text) ? (obs.solution_text || "").trim() : ""

    const getGenuineRemark = (...candidates) => {
        for (const c of candidates) {
            if (c && !isBoilerplateRemark(c)) return String(c).trim()
        }
        return null
    }

    const finalApprovalRemarks = getGenuineRemark(
        latestAction?.approver_remarks,
        obs.approval_remarks
    )

    const handleExportPDF = async () => {
        setIsExporting(true)
        try {
            await exportObservationReportPDF({
                obs,
                problemText,
                solutionRemarks: latestAction?.action_description || obs.corrective_action || "",
                assignerName,
                assigneeName,
                deptName,
                areaName,
                priority: obs.priority,
                dueDate: obs.due_date,
                completedDate: obs.completed_at || (isCompleted ? new Date().toISOString() : null),
                beforePhotos,
                afterPhotos,
                correctiveActions,
                approvalRemarks: finalApprovalRemarks,
                approverName,
            })
            onToast?.({ message: "PDF report downloaded directly to your device.", type: "success" })
        } catch (err) {
            onToast?.({ message: err?.message || "Could not generate PDF download.", type: "error" })
        } finally {
            setIsExporting(false)
        }
    }

    const handleUnifiedSubmit = async () => {
        if (!solutionRemarks.trim()) {
            onToast?.({
                message: "Please provide remarks or details regarding the work performed.",
                type: "error",
            })
            return
        }
        if (!currentUser?.emp_id) {
            onToast?.({ message: "Could not resolve your account. Please re-login.", type: "error" })
            return
        }

        setIsSubmitting(true)
        try {
            const isCompleteAction = resolutionStage === "COMPLETED"
            await submitObservationUpdate(obs, {
                stage: isCompleteAction ? "COMPLETED" : "PARTIALLY_DONE",
                remarks: solutionRemarks.trim(),
                actorEmpId: currentUser.emp_id,
                photos,
            })

            if (isCompleteAction) {
                try {
                    confetti({ particleCount: 70, spread: 65, origin: { y: 0.6 } })
                } catch {
                    // ignore
                }
            }

            onToast?.({
                message: isCompleteAction
                    ? `${obs.observation_number} has been completed and closed.`
                    : `${obs.observation_number} progress update saved. Observation remains active.`,
                type: "success",
            })

            setSolutionRemarks("")
            setPhotos([])
            onUpdated?.()
            onClose()
        } catch (err) {
            onToast?.({ message: err.message || "Unable to update observation.", type: "error" })
        } finally {
            setIsSubmitting(false)
        }
    }

    const handleAdminApprove = async () => {
        if (!approvalRemarks.trim()) {
            onToast?.({ message: "Please enter verification remarks before approving.", type: "error" })
            return
        }
        if (!currentUser?.emp_id) return

        setIsSubmitting(true)
        try {
            await reviewObservation(obs, {
                decision: "COMPLETE",
                officerEmpId: currentUser.emp_id,
                approvalRemarks: approvalRemarks.trim(),
            })

            try {
                confetti({ particleCount: 80, spread: 70, origin: { y: 0.6 } })
            } catch {
                // ignore
            }

            onToast?.({
                message: `${obs.observation_number} has been verified and marked as COMPLETED.`,
                type: "success",
            })
            setApprovalRemarks("")
            onUpdated?.()
            onClose()
        } catch (err) {
            onToast?.({ message: err.message || "Unable to approve observation.", type: "error" })
        } finally {
            setIsSubmitting(false)
        }
    }

    const handleAdminRework = async () => {
        const reason = (officerNotes || solutionRemarks).trim()
        if (!reason) {
            onToast?.({ message: "Please enter rework reason before sending for rework.", type: "error" })
            return
        }
        if (!currentUser?.emp_id) return

        setIsSubmitting(true)
        try {
            await reviewObservation(obs, {
                decision: "REWORK",
                officerEmpId: currentUser.emp_id,
                reworkReason: reason,
            })
            onToast?.({
                message: `${obs.observation_number} sent back for rework.`,
                type: "success",
            })
            setOfficerNotes("")
            setShowReworkBox(false)
            onUpdated?.()
            onClose()
        } catch (err) {
            onToast?.({ message: err.message || "Failed to request rework.", type: "error" })
        } finally {
            setIsSubmitting(false)
        }
    }

    return (
        <div
            className="fixed inset-0 z-[1000] bg-slate-900/45 backdrop-blur-[6px] flex items-end sm:items-center justify-center p-2 sm:p-4"
            onClick={onClose}
        >
            <div
                className={`bg-white border border-slate-300 rounded-t-[18px] sm:rounded-2xl w-full ${
                    isCompleted ? "max-w-[1100px]" : "max-w-[880px]"
                } max-h-[94vh] sm:max-h-[90vh] flex flex-col shadow-2xl overflow-hidden`}
                onClick={(e) => e.stopPropagation()}
            >
                {/* Modal Header */}
                <div className="px-5 py-4 sm:px-6 sm:py-4 flex items-center justify-between border-b border-slate-200 bg-white shrink-0">
                    <div>
                        <h3 className="text-[1.2rem] font-bold text-slate-900 m-0 font-mono">
                            {obs.observation_number}
                        </h3>
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        aria-label="Close modal"
                        className="rounded-full p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900 transition-colors"
                    >
                        <X size={20} />
                    </button>
                </div>

                {/* Modal Body */}
                <div className="p-4 sm:p-6 overflow-y-auto flex-1 flex flex-col gap-3.5">
                    {/* Metadata Bar */}
                    <div className="flex items-center justify-between flex-wrap gap-2 pb-2.5 border-b border-slate-200">
                        <div className="flex items-center gap-1.5 flex-wrap">
                            <StatusBadge status={obs.status} />
                            {obs.priority && <PriorityBadge priority={obs.priority} showRisk={false} />}
                            {deptName && (
                                <span className="inline-flex items-center gap-1.5 px-2.5 py-[3px] rounded-full text-[0.72rem] font-bold uppercase tracking-wide bg-slate-100 border border-slate-200 text-slate-700">
                                    <Building2 size={11} />
                                    {deptName}
                                </span>
                            )}
                            {areaName && (
                                <span className="inline-flex items-center gap-1.5 px-2.5 py-[3px] rounded-full text-[0.72rem] font-bold uppercase tracking-wide bg-slate-100 border border-slate-200 text-slate-700">
                                    <MapPin size={11} />
                                    {areaName}
                                </span>
                            )}
                            {obs.due_date && (
                                <span className="inline-flex items-center gap-1.5 px-2.5 py-[3px] rounded-full text-[0.72rem] font-bold uppercase tracking-wide bg-slate-100 border border-slate-200 text-slate-700">
                                    <Calendar size={11} />
                                    Due: {formatISTDate(obs.due_date)}
                                </span>
                            )}
                        </div>
                    </div>

                    {/* CASE 1: COMPLETED (BEFORE & AFTER SIDE-BY-SIDE VIEW) */}
                    {isCompleted ? (
                        <div className="flex flex-col gap-3.5">
                            {/* Completion Header Banner */}
                            <div
                                className="flex items-center justify-between flex-wrap gap-2.5 rounded-lg px-3.5 py-2.5 border border-[#bbf7d0]"
                                style={{ background: "linear-gradient(135deg, #f0fdf4 0%, #dcfce7 100%)" }}
                            >
                                <div className="flex items-center gap-2.5">
                                    <CheckCircle2 size={20} color="#16a34a" />
                                    <div className="text-[0.88rem] font-bold text-[#15803d]">
                                        Task Completed & Verified
                                    </div>
                                </div>
                                <button
                                    type="button"
                                    onClick={handleExportPDF}
                                    disabled={isExporting}
                                    className="bg-[#15803d] hover:bg-[#166534] text-white font-semibold text-[0.78rem] inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md shadow-sm transition-colors disabled:opacity-70"
                                >
                                    <Download size={14} />
                                    <span>{isExporting ? "Downloading..." : "Export Report PDF"}</span>
                                </button>
                            </div>

                            {/* Side-by-Side 2 Column Comparison Grid */}
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 items-stretch">
                                {/* LEFT SIDE: BEFORE */}
                                <div className="border-[1.5px] border-[#fecdd3] rounded-xl overflow-hidden bg-white flex flex-col shadow-sm">
                                    <div className="bg-[#fff1f2] px-4 py-3 border-b-[1.5px] border-[#fecdd3] flex items-center justify-between gap-2">
                                        <div className="flex items-center gap-2">
                                            <span className="inline-flex items-center justify-center leading-none bg-[#e11d48] text-white font-extrabold text-[0.68rem] px-2.5 py-1 rounded uppercase tracking-wider">
                                                BEFORE
                                            </span>
                                            <span className="font-bold text-[0.85rem] text-[#881337]">
                                                Initial Observation
                                            </span>
                                        </div>
                                        {obs.created_at && (
                                            <span className="text-[0.72rem] font-medium text-[#9f1239] whitespace-nowrap">
                                                {formatISTDate(obs.created_at)}
                                            </span>
                                        )}
                                    </div>

                                    <div className="p-3.5 flex flex-col gap-2.5 flex-1">
                                        <div>
                                            <div className="text-[0.72rem] font-bold text-slate-500 uppercase mb-1">
                                                Problem Statement (Observation)
                                            </div>
                                            <div className="bg-slate-50 border border-slate-200 rounded-md px-3 py-2.5 text-[0.88rem] text-slate-900 leading-relaxed">
                                                {problemText || "No problem statement recorded."}
                                            </div>
                                        </div>

                                        {recommendedAction && (
                                            <div>
                                                <div className="text-[0.72rem] font-bold text-slate-500 uppercase mb-1">
                                                    Recommended Action
                                                </div>
                                                <div className="bg-slate-50 border border-slate-200 rounded-md px-3 py-2.5 text-[0.88rem] text-slate-900 leading-relaxed">
                                                    {recommendedAction}
                                                </div>
                                            </div>
                                        )}

                                        <div>
                                            <div className="text-[0.72rem] font-bold text-slate-500 uppercase mb-1.5">
                                                Before Photos ({beforePhotos.length})
                                            </div>
                                            {beforePhotos.length > 0 ? (
                                                <PhotoGallery
                                                    photos={beforePhotos.map((p) => ({
                                                        photo_url: p.photo_url || p.url || "",
                                                        file_name: p.file_name || "Before Photo",
                                                    }))}
                                                />
                                            ) : (
                                                <span className="text-[0.78rem] text-slate-500 italic">
                                                    No photos attached
                                                </span>
                                            )}
                                        </div>

                                        <div className="mt-auto pt-2.5 border-t border-dashed border-[#fecdd3] flex items-center justify-between text-[0.72rem] text-slate-500">
                                            {deptName && (
                                                <span>
                                                    Dept: <strong className="text-slate-900">{deptName}</strong>
                                                </span>
                                            )}
                                        </div>
                                    </div>
                                </div>

                                {/* RIGHT SIDE: AFTER */}
                                <div className="border-[1.5px] border-[#a7f3d0] rounded-xl overflow-hidden bg-white flex flex-col shadow-sm">
                                    <div className="bg-[#ecfdf5] px-4 py-3 border-b-[1.5px] border-[#a7f3d0] flex items-center justify-between gap-2">
                                        <div className="flex items-center gap-2">
                                            <span className="inline-flex items-center justify-center leading-none bg-[#10b981] text-white font-extrabold text-[0.68rem] px-2.5 py-1 rounded uppercase tracking-wider">
                                                AFTER
                                            </span>
                                            <span className="font-bold text-[0.85rem] text-[#065f46]">
                                                Corrective Action Proof
                                            </span>
                                        </div>
                                        {(obs.completed_at || latestAction?.submitted_at) && (
                                            <span className="text-[0.72rem] font-medium text-[#047857] whitespace-nowrap">
                                                {formatISTDate(obs.completed_at || latestAction?.submitted_at)}
                                            </span>
                                        )}
                                    </div>

                                    <div className="p-3.5 flex flex-col gap-3 flex-1">
                                        {correctiveActions.length > 0 ? (
                                            correctiveActions.map((ca, idx) => {
                                                const attemptPhotos = (ca.photos || []).map((p) => ({
                                                    photo_url: p.photo_url || p.url || "",
                                                    file_name: p.file_name || "Evidence Photo",
                                                }))
                                                const isLatest = idx === correctiveActions.length - 1
                                                const approverRemark = getGenuineRemark(
                                                    ca.approver_remarks,
                                                    isLatest ? finalApprovalRemarks : null
                                                )
                                                const rawUserRemark = (ca.action_description || "").trim()
                                                const hasDistinctUserRemark = Boolean(
                                                    rawUserRemark &&
                                                        !isBoilerplateRemark(rawUserRemark) &&
                                                        rawUserRemark !== (approverRemark || "").trim()
                                                )

                                                return (
                                                    <div
                                                        key={ca.id || idx}
                                                        className={`rounded-lg p-2.5 flex flex-col gap-2 ${
                                                            isLatest
                                                                ? "bg-[#f0fdf4] border-[1.5px] border-[#86efac]"
                                                                : "bg-slate-50 border border-slate-200"
                                                        }`}
                                                    >
                                                        <div className="flex items-center justify-between flex-wrap gap-1.5 border-b border-slate-200 pb-1.5">
                                                            <div className="flex items-center gap-1.5">
                                                                <span
                                                                    className={`font-bold text-[0.82rem] ${
                                                                        isLatest ? "text-[#15803d]" : "text-slate-900"
                                                                    }`}
                                                                >
                                                                    Attempt #{ca.attempt_number || idx + 1}
                                                                </span>
                                                                {isLatest && (
                                                                    <span className="inline-flex items-center leading-none px-2.5 py-1 rounded-full bg-[#dcfce7] text-[#15803d] text-[0.68rem] font-bold border border-[#bbf7d0]">
                                                                        Final Approved
                                                                    </span>
                                                                )}
                                                            </div>
                                                            <span className="text-[0.72rem] text-slate-500">
                                                                {formatISTDateTime(ca.submitted_at)}
                                                            </span>
                                                        </div>

                                                        {hasDistinctUserRemark && (
                                                            <div className="flex flex-col gap-0.5">
                                                                <span className="text-[0.72rem] text-slate-500 font-semibold">
                                                                    Remarks:
                                                                </span>
                                                                <div className="bg-white border border-slate-200 rounded-md px-2.5 py-2 text-[0.875rem] text-slate-900 leading-relaxed">
                                                                    {rawUserRemark}
                                                                </div>
                                                            </div>
                                                        )}

                                                        <div>
                                                            <span className="text-[0.72rem] text-slate-500 font-semibold block mb-1">
                                                                Submitted Photos ({attemptPhotos.length}):
                                                            </span>
                                                            {attemptPhotos.length > 0 ? (
                                                                <PhotoGallery photos={attemptPhotos} />
                                                            ) : (
                                                                <span className="text-xs text-slate-500 italic">
                                                                    No photos submitted with this attempt
                                                                </span>
                                                            )}
                                                        </div>

                                                        {ca.rework_reason && (
                                                            <div className="bg-[#fff1f2] border border-[#fecdd3] rounded-md px-2.5 py-2 mt-0.5">
                                                                <div className="flex justify-between items-center mb-0.5">
                                                                    <span className="text-[0.7rem] font-bold text-[#e11d48] uppercase">
                                                                        Feedback / Rework Reason:
                                                                    </span>
                                                                    {ca.reworked_at && (
                                                                        <span className="text-[0.68rem] text-[#9f1239]">
                                                                            {formatISTDateTime(ca.reworked_at)}
                                                                        </span>
                                                                    )}
                                                                </div>
                                                                <p className="text-[0.825rem] text-[#881337] m-0 font-medium">
                                                                    "{ca.rework_reason}"
                                                                </p>
                                                            </div>
                                                        )}

                                                        {(approverRemark || isLatest) && (
                                                            <div className="bg-[#ecfdf5] border-[1.5px] border-[#a7f3d0] rounded-md px-3 py-2.5 mt-1">
                                                                <div className="flex justify-between items-center mb-1">
                                                                    <span className="text-[0.72rem] font-bold text-[#047857] uppercase tracking-wide">
                                                                        Verification Remarks:
                                                                    </span>
                                                                    {(ca.approved_at || obs.completed_at) && (
                                                                        <span className="text-[0.68rem] text-[#065f46]">
                                                                            {formatISTDateTime(ca.approved_at || obs.completed_at)}
                                                                        </span>
                                                                    )}
                                                                </div>
                                                                <p className="text-[0.85rem] text-[#065f46] m-0 font-semibold leading-relaxed">
                                                                    "{approverRemark || "Work inspected on site and verified completed."}"
                                                                </p>
                                                                {(ca.approved_by || approverName) && (
                                                                    <div className="text-[0.72rem] text-[#047857] mt-1">
                                                                        Verified by:{" "}
                                                                        <strong>
                                                                            {ca.approved_by
                                                                                ? userNameOf?.(ca.approved_by)
                                                                                : approverName}
                                                                        </strong>
                                                                    </div>
                                                                )}
                                                            </div>
                                                        )}
                                                    </div>
                                                )
                                            })
                                        ) : (
                                            <div>
                                                {(() => {
                                                    const approverRemark = getGenuineRemark(finalApprovalRemarks)
                                                    const rawUserRemark = (obs.corrective_action || "").trim()
                                                    const hasDistinctUserRemark = Boolean(
                                                        rawUserRemark &&
                                                            !isBoilerplateRemark(rawUserRemark) &&
                                                            rawUserRemark !== (approverRemark || "").trim()
                                                    )
                                                    return (
                                                        <>
                                                            {hasDistinctUserRemark && (
                                                                <div>
                                                                    <div className="text-[0.72rem] font-bold text-slate-500 uppercase mb-1">
                                                                        Submission (Remarks)
                                                                    </div>
                                                                    <div className="bg-slate-50 border border-slate-200 rounded-md px-3 py-2.5 text-[0.88rem] text-slate-900 leading-relaxed">
                                                                        {rawUserRemark}
                                                                    </div>
                                                                </div>
                                                            )}

                                                            <div className={hasDistinctUserRemark ? "mt-2.5" : ""}>
                                                                <div className="text-[0.72rem] font-bold text-slate-500 uppercase mb-1.5">
                                                                    Evidence Photos ({afterPhotos.length})
                                                                </div>
                                                                {afterPhotos.length > 0 ? (
                                                                    <PhotoGallery
                                                                        photos={afterPhotos.map((p) => ({
                                                                            photo_url: p.photo_url || p.url || "",
                                                                            file_name: p.file_name || "After Photo",
                                                                        }))}
                                                                    />
                                                                ) : (
                                                                    <span className="text-[0.78rem] text-slate-500 italic">
                                                                        No photos attached
                                                                    </span>
                                                                )}
                                                            </div>

                                                            <div className="bg-[#ecfdf5] border-[1.5px] border-[#a7f3d0] rounded-md px-3 py-2.5 mt-2.5">
                                                                <div className="text-[0.72rem] font-bold text-[#047857] uppercase tracking-wide mb-1">
                                                                    Verification Remarks:
                                                                </div>
                                                                <p className="text-[0.85rem] text-[#065f46] m-0 font-semibold leading-relaxed">
                                                                    "{approverRemark || "Work inspected on site and verified completed."}"
                                                                </p>
                                                                {approverName && (
                                                                    <div className="text-[0.72rem] text-[#047857] mt-1">
                                                                        Verified by: <strong>{approverName}</strong>
                                                                    </div>
                                                                )}
                                                            </div>
                                                        </>
                                                    )
                                                })()}
                                            </div>
                                        )}

                                        <div className="mt-auto pt-2.5 border-t border-dashed border-[#a7f3d0] flex items-center justify-between text-[0.72rem] text-slate-500">
                                            <span>
                                                Resolved By:{" "}
                                                <strong className="text-slate-900">{assigneeName || "Assigned User"}</strong>
                                            </span>
                                            <span className="text-[#059669] font-semibold">
                                                {approverName ? `Verified by ${approverName}` : "Verified & Approved"}
                                            </span>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    ) : (
                        /* CASE 2: ACTIVE / PENDING / REVIEW / REWORK */
                        <>
                            {isRework && obs.rework_reason && (
                                <div className="flex flex-col gap-1">
                                    <label className="font-semibold text-[0.82rem] m-0 text-[#e11d48]">
                                        Rework Reason
                                    </label>
                                    <div className="bg-[#fff1f2] border border-[#fecdd3] rounded-md px-3 py-2 flex items-center gap-2">
                                        <AlertCircle size={15} color="#e11d48" className="shrink-0" />
                                        <div className="text-[0.85rem] text-[#881337] font-semibold">
                                            {obs.rework_reason}
                                        </div>
                                    </div>
                                </div>
                            )}

                            {/* Problem Statement */}
                            <div className="flex flex-col gap-1">
                                <div className="flex items-center justify-between flex-wrap gap-1.5">
                                    <label className="font-semibold text-[0.82rem] m-0 text-slate-600">
                                        Problem Statement
                                    </label>
                                    <div className="flex items-center gap-2 text-xs text-slate-500 flex-wrap">
                                        {assignerName && (
                                            <span>
                                                Assigner: <strong className="text-slate-900">{assignerName}</strong>
                                            </span>
                                        )}
                                        {assigneeName && (
                                            <>
                                                <span>•</span>
                                                <span>
                                                    Assignee: <strong className="text-slate-900">{assigneeName}</strong>
                                                </span>
                                            </>
                                        )}
                                        {deptName && (
                                            <>
                                                <span>•</span>
                                                <span>
                                                    Dept: <strong className="text-slate-900">{deptName}</strong>
                                                </span>
                                            </>
                                        )}
                                    </div>
                                </div>
                                <div className="bg-slate-50 px-3 py-2.5 rounded-md border border-slate-200">
                                    <p className="text-[0.9rem] text-slate-900 m-0 leading-relaxed">{problemText}</p>
                                </div>
                            </div>

                            {/* Recommended Action */}
                            {recommendedAction && (
                                <div className="flex flex-col gap-1">
                                    <label className="font-semibold text-[0.82rem] m-0 text-slate-600">
                                        Recommended Action
                                    </label>
                                    <div className="bg-slate-50 px-3 py-2.5 rounded-md border border-slate-200">
                                        <p className="text-[0.9rem] text-slate-900 m-0 leading-relaxed">
                                            {recommendedAction}
                                        </p>
                                    </div>
                                </div>
                            )}

                            {/* Before Photos */}
                            {beforePhotos.length > 0 && (
                                <div className="flex flex-col gap-1">
                                    <label className="font-semibold text-[0.82rem] m-0 text-slate-600">
                                        Before Photos ({beforePhotos.length})
                                    </label>
                                    <PhotoGallery photos={beforePhotos} />
                                </div>
                            )}

                            {/* Submission & Update Tracking */}
                            {correctiveActions.length > 0 && (
                                <div className="flex flex-col gap-2 pt-2.5 border-t border-slate-200">
                                    <label className="font-semibold text-[0.82rem] m-0 text-slate-600">
                                        Submission &amp; Update Tracking ({correctiveActions.length}{" "}
                                        {correctiveActions.length === 1 ? "Record" : "Records"})
                                    </label>

                                    <div className="flex flex-col gap-2.5">
                                        {correctiveActions.map((ca, idx) => {
                                            const isPartial = ca.status === "IN_PROGRESS"
                                            const isSubmitted = ca.status === "SUBMITTED"
                                            const isApproved = ca.status === "APPROVED"
                                            const isAttemptRework = ca.status === "REWORK_REQUIRED"

                                            return (
                                                <div
                                                    key={ca.id || idx}
                                                    className={`rounded-md px-3 py-2.5 flex flex-col gap-2 ${
                                                        isApproved
                                                            ? "bg-[#f0fdf4] border-[1.5px] border-[#86efac]"
                                                            : isPartial
                                                                ? "bg-[#fffdf5] border border-[#fde68a]"
                                                                : "bg-slate-50 border border-slate-200"
                                                    }`}
                                                >
                                                    <div className="flex items-center justify-between flex-wrap gap-1.5 border-b border-slate-200 pb-1.5">
                                                        <div className="flex items-center gap-1.5">
                                                            <span className="font-bold text-[0.82rem] text-slate-900">
                                                                Update #{ca.attempt_number || idx + 1}
                                                            </span>
                                                            {isPartial && (
                                                                <span className="inline-flex items-center leading-none px-2.5 py-1 rounded-full bg-[#fef3c7] text-[#b45309] text-[0.68rem] font-bold border border-[#fde68a]">
                                                                    Active Progress Update
                                                                </span>
                                                            )}
                                                            {isSubmitted && (
                                                                <span className="inline-flex items-center leading-none px-2.5 py-1 rounded-full bg-[#e0f2fe] text-[#0369a1] text-[0.68rem] font-bold border border-[#bae6fd]">
                                                                    Submitted for Verification
                                                                </span>
                                                            )}
                                                            {isAttemptRework && (
                                                                <span className="inline-flex items-center leading-none px-2.5 py-1 rounded-full bg-[#ffe4e6] text-[#be123c] text-[0.68rem] font-bold border border-[#fecdd3]">
                                                                    Rework Required
                                                                </span>
                                                            )}
                                                            {isApproved && (
                                                                <span className="inline-flex items-center leading-none px-2.5 py-1 rounded-full bg-[#dcfce7] text-[#15803d] text-[0.68rem] font-bold border border-[#bbf7d0]">
                                                                    Verified &amp; Approved
                                                                </span>
                                                            )}
                                                        </div>
                                                        <span className="text-[0.72rem] text-slate-500">
                                                            {formatISTDateTime(ca.submitted_at)}
                                                        </span>
                                                    </div>

                                                    {ca.submitted_by && (
                                                        <div className="text-[0.72rem] text-slate-500">
                                                            Updated by:{" "}
                                                            <strong className="text-slate-900">
                                                                {userNameOf?.(ca.submitted_by)}
                                                            </strong>
                                                        </div>
                                                    )}

                                                    {ca.action_description && (
                                                        <div className="flex flex-col gap-0.5">
                                                            <span className="text-[0.72rem] text-slate-500 font-semibold">
                                                                Remarks:
                                                            </span>
                                                            <p className="text-[0.875rem] text-slate-900 m-0 leading-relaxed">
                                                                {ca.action_description}
                                                            </p>
                                                        </div>
                                                    )}

                                                    {ca.photos && ca.photos.length > 0 && (
                                                        <div className="flex flex-col gap-1 mt-0.5">
                                                            <span className="text-[0.72rem] text-slate-500 font-semibold">
                                                                Attached Photos ({ca.photos.length}):
                                                            </span>
                                                            <PhotoGallery photos={ca.photos} />
                                                        </div>
                                                    )}

                                                    {ca.rework_reason && (
                                                        <div className="bg-[#fff1f2] border border-[#fecdd3] rounded px-2.5 py-2 mt-1">
                                                            <div className="flex justify-between items-center mb-0.5">
                                                                <span className="text-[0.7rem] font-bold text-[#e11d48] uppercase">
                                                                    Rework Feedback:
                                                                </span>
                                                                {ca.reworked_at && (
                                                                    <span className="text-[0.68rem] text-[#9f1239]">
                                                                        {formatISTDateTime(ca.reworked_at)}
                                                                    </span>
                                                                )}
                                                            </div>
                                                            <p className="text-[0.825rem] text-[#881337] m-0 font-medium">
                                                                "{ca.rework_reason}"
                                                            </p>
                                                        </div>
                                                    )}

                                                    {ca.approver_remarks && isApproved && (
                                                        <div className="bg-[#ecfdf5] border border-[#a7f3d0] rounded px-2.5 py-2 mt-1">
                                                            <span className="text-[0.7rem] font-bold text-[#047857] uppercase">
                                                                Verification Remarks:
                                                            </span>
                                                            <p className="text-[0.85rem] text-[#065f46] mt-0.5 mb-0 font-semibold">
                                                                "{ca.approver_remarks}"
                                                            </p>
                                                        </div>
                                                    )}
                                                </div>
                                            )
                                        })}
                                    </div>
                                </div>
                            )}

                            {/* ADMIN VERIFICATION PANEL (when SUBMITTED_FOR_REVIEW) */}
                            {isPendingVerification && (
                                <div
                                    className="flex flex-col gap-3.5 p-4 rounded-[10px] border border-[#bfdbfe] mt-2.5"
                                    style={{ background: "linear-gradient(135deg, #eff6ff 0%, #f8fafc 100%)" }}
                                >
                                    <div className="flex items-center justify-between flex-wrap gap-2">
                                        <div className="flex items-center gap-2">
                                            <ShieldCheck size={20} className="text-[#b91c1c]" />
                                            <span className="font-extrabold text-[0.95rem] text-slate-900">
                                                Admin Verification
                                            </span>
                                        </div>
                                        <span className="px-2.5 py-0.5 rounded-full bg-[#fef3c7] text-[#b45309] border border-[#fde68a] text-[0.74rem] font-bold">
                                            Verification Pending
                                        </span>
                                    </div>

                                    <p className="text-[0.84rem] text-slate-600 m-0 leading-relaxed">
                                        The assignee has completed corrective work and submitted proof for verification.
                                    </p>

                                    {showApproveBox ? (
                                        <div className="flex flex-col gap-2 bg-[#f0fdf4] p-3.5 rounded-lg border-[1.5px] border-[#86efac]">
                                            <label className="font-bold text-[0.84rem] m-0 text-[#15803d]">
                                                Approver Verification Remarks <span className="text-red-600">*</span>
                                            </label>
                                            <textarea
                                                rows={3}
                                                placeholder="Enter remarks for approval (e.g. Work inspected on site, rectification completed)..."
                                                value={approvalRemarks}
                                                onChange={(e) => setApprovalRemarks(e.target.value)}
                                                autoFocus
                                                className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-sm outline-none focus:border-[#15803d] resize-y"
                                            />
                                            <div className="flex justify-end gap-2 mt-1">
                                                <button
                                                    type="button"
                                                    onClick={() => setShowApproveBox(false)}
                                                    disabled={isSubmitting}
                                                    className="px-3 py-1.5 rounded-md text-xs font-semibold text-slate-600 hover:bg-slate-100"
                                                >
                                                    Cancel
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={handleAdminApprove}
                                                    disabled={isSubmitting || !approvalRemarks.trim()}
                                                    className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-md bg-gradient-to-br from-[#10b981] to-[#059669] hover:from-[#059669] hover:to-[#047857] text-white font-bold text-xs shadow-sm disabled:opacity-55"
                                                >
                                                    <CheckCircle2 size={16} />
                                                    <span>
                                                        {isSubmitting ? "Verifying..." : "Confirm Verify & Approve"}
                                                    </span>
                                                </button>
                                            </div>
                                        </div>
                                    ) : showReworkBox ? (
                                        <div className="flex flex-col gap-2 bg-[#fff1f2] p-3.5 rounded-lg border border-[#fecdd3]">
                                            <label className="font-bold text-[0.84rem] m-0 text-[#9f1239]">
                                                Reason for Requesting Rework <span className="text-red-600">*</span>
                                            </label>
                                            <textarea
                                                rows={3}
                                                placeholder="Specify what needs to be improved or re-done..."
                                                value={officerNotes}
                                                onChange={(e) => setOfficerNotes(e.target.value)}
                                                autoFocus
                                                className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-sm outline-none focus:border-[#dc2626] resize-y"
                                            />
                                            <div className="flex justify-end gap-2 mt-1">
                                                <button
                                                    type="button"
                                                    onClick={() => setShowReworkBox(false)}
                                                    disabled={isSubmitting}
                                                    className="px-3 py-1.5 rounded-md text-xs font-semibold text-slate-600 hover:bg-slate-100"
                                                >
                                                    Cancel
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={handleAdminRework}
                                                    disabled={isSubmitting || !officerNotes.trim()}
                                                    className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-md bg-gradient-to-br from-[#ef4444] to-[#dc2626] hover:bg-[#b91c1c] text-white font-bold text-xs shadow-sm disabled:opacity-55"
                                                >
                                                    <RotateCcw size={15} />
                                                    <span>
                                                        {isSubmitting ? "Sending..." : "Confirm Send for Rework"}
                                                    </span>
                                                </button>
                                            </div>
                                        </div>
                                    ) : (
                                        <div className="flex justify-end items-center gap-2.5 flex-wrap mt-1">
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    setShowReworkBox(true)
                                                    setShowApproveBox(false)
                                                }}
                                                disabled={isSubmitting}
                                                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-gradient-to-br from-[#ef4444] to-[#dc2626] hover:bg-[#b91c1c] text-white font-semibold text-xs shadow-sm disabled:opacity-55"
                                            >
                                                <RotateCcw size={15} />
                                                <span>Request Rework</span>
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    setShowApproveBox(true)
                                                    setShowReworkBox(false)
                                                }}
                                                disabled={isSubmitting}
                                                className="inline-flex items-center gap-1.5 px-5 py-2 rounded-lg bg-gradient-to-br from-[#10b981] to-[#059669] hover:from-[#059669] hover:to-[#047857] text-white font-bold text-sm shadow-sm disabled:opacity-55"
                                            >
                                                <CheckCircle2 size={16} />
                                                <span>Verify &amp; Approve (Mark Completed)</span>
                                            </button>
                                        </div>
                                    )}
                                </div>
                            )}

                            {/* ACTIVE SUBMISSION SECTION */}
                            {!isPendingVerification && (
                                <div className="flex flex-col gap-3.5 p-4 bg-slate-50 rounded-[10px] border border-slate-200 mt-2.5">
                                    <div>
                                        <label className="font-bold text-[0.85rem] text-slate-900 block mb-2">
                                            Action / Update Type <span className="text-red-600">*</span>
                                        </label>

                                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                                            <button
                                                type="button"
                                                onClick={() => setResolutionStage("PARTIALLY_DONE")}
                                                className={`px-3.5 py-2.5 rounded-lg font-bold text-[0.85rem] flex items-center justify-center gap-2 transition-all ${
                                                    resolutionStage === "PARTIALLY_DONE"
                                                        ? "border-2 border-[#f59e0b] bg-[#fffbeb] text-[#b45309]"
                                                        : "border border-slate-200 bg-white text-slate-600 hover:border-slate-300"
                                                }`}
                                            >
                                                <Clock
                                                    size={16}
                                                    color={resolutionStage === "PARTIALLY_DONE" ? "#d97706" : "#64748b"}
                                                />
                                                <span>Partially Done (Save as Active)</span>
                                            </button>

                                            <button
                                                type="button"
                                                onClick={() => setResolutionStage("COMPLETED")}
                                                className={`px-3.5 py-2.5 rounded-lg font-bold text-[0.85rem] flex items-center justify-center gap-2 transition-all ${
                                                    resolutionStage === "COMPLETED"
                                                        ? "border-2 border-[#b91c1c] bg-[#b91c1c]/[0.08] text-[#b91c1c]"
                                                        : "border border-slate-200 bg-white text-slate-600 hover:border-slate-300"
                                                }`}
                                            >
                                                <ShieldCheck
                                                    size={16}
                                                    color={resolutionStage === "COMPLETED" ? "#b91c1c" : "#64748b"}
                                                />
                                                <span>Mark Completed &amp; Close</span>
                                            </button>
                                        </div>

                                        <span className="text-[0.74rem] text-slate-500 mt-1.5 block">
                                            {resolutionStage === "PARTIALLY_DONE"
                                                ? "Observation will remain active (In Progress). Your intermediate update remarks and photos will be recorded in the audit history."
                                                : "Observation will be marked Completed and closed directly with your final resolution remarks."}
                                        </span>
                                    </div>

                                    <div className="flex flex-col gap-1">
                                        <label className="font-semibold text-[0.82rem] m-0 text-slate-600">
                                            {resolutionStage === "PARTIALLY_DONE"
                                                ? "Progress Remarks & Work Done"
                                                : "Corrective Action & Solution Details"}{" "}
                                            <span className="text-red-600">*</span>
                                        </label>
                                        <textarea
                                            rows={3}
                                            placeholder={
                                                resolutionStage === "PARTIALLY_DONE"
                                                    ? "Describe what has been completed so far, current stage, and next steps..."
                                                    : "Describe the finalized corrective engineering, repairs or resolution applied..."
                                            }
                                            value={solutionRemarks}
                                            onChange={(e) => setSolutionRemarks(e.target.value)}
                                            className="w-full px-3.5 py-2.5 bg-white border border-slate-300 rounded-lg text-slate-900 text-sm outline-none focus:border-[#b91c1c] focus:ring-[3px] focus:ring-[rgba(185,28,28,0.18)] resize-y"
                                        />
                                    </div>

                                    <div className="flex flex-col gap-1">
                                        <label className="font-semibold text-[0.82rem] m-0 text-slate-600">
                                            Evidence Photos (Optional)
                                        </label>
                                        <PhotoUploader photos={photos} onChange={setPhotos} maxPhotos={6} />
                                    </div>

                                    <div className="flex justify-end mt-1">
                                        <button
                                            type="button"
                                            onClick={handleUnifiedSubmit}
                                            disabled={isSubmitting || !solutionRemarks.trim()}
                                            className={`px-6 py-2.5 rounded-lg font-bold text-[0.85rem] inline-flex items-center gap-2 text-white shadow-sm transition-all disabled:opacity-55 ${
                                                resolutionStage === "COMPLETED"
                                                    ? "bg-gradient-to-br from-[#dc2626] to-[#b91c1c] hover:from-[#b91c1c] hover:to-[#991b1b]"
                                                    : "bg-gradient-to-br from-[#f59e0b] to-[#d97706] hover:from-[#d97706] hover:to-[#b45309]"
                                            }`}
                                        >
                                            {resolutionStage === "COMPLETED" ? (
                                                <ShieldCheck size={16} />
                                            ) : (
                                                <Clock size={16} />
                                            )}
                                            <span>
                                                {isSubmitting
                                                    ? "Submitting..."
                                                    : resolutionStage === "COMPLETED"
                                                        ? "Submit & Mark Completed"
                                                        : "Save Update as Active"}
                                            </span>
                                        </button>
                                    </div>
                                </div>
                            )}
                        </>
                    )}
                </div>
            </div>
        </div>
    )
}
