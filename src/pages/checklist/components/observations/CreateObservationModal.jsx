import { useState, useEffect } from "react"
import { Building2, AlertTriangle, FileText, Clock, Camera, Send, Sparkles, X, Calendar } from "lucide-react"
import PhotoUploader from "../PhotoUploader"
import { createObservation, formatISTDateTime } from "../../utils/observations"

const dueDateFromPriority = (priority) => {
    const days = priority === "HIGH" ? 1 : priority === "LOW" ? 7 : 3
    const d = new Date()
    d.setDate(d.getDate() + days)
    return d.toISOString().slice(0, 10)
}

function ModalStepHeader({ step, title, subtitle, icon }) {
    return (
        <div className="flex items-center gap-2.5 mb-3 pb-2 border-b border-slate-200">
            <div className="w-[26px] h-[26px] rounded-md bg-sky-600/10 text-[#b91c1c] flex items-center justify-center font-extrabold text-xs shrink-0">
                {step}
            </div>
            <div className="flex-1">
                <div className="flex items-center gap-1.5">
                    <span className="text-[#b91c1c]">{icon}</span>
                    <h4 className="text-[0.925rem] font-bold m-0 text-slate-900">{title}</h4>
                </div>
                {subtitle && <p className="text-[0.74rem] text-slate-500 mt-0.5 m-0">{subtitle}</p>}
            </div>
        </div>
    )
}

export default function CreateObservationModal({
    isOpen,
    onClose,
    onCreated,
    departments = [],
    currentUser,
    onToast,
}) {
    const [departmentId, setDepartmentId] = useState("")
    const [area, setArea] = useState("")
    const [observationText, setObservationText] = useState("")
    const [solutionText, setSolutionText] = useState("")
    const [correctionRemark, setCorrectionRemark] = useState("")
    const [priority, setPriority] = useState("MEDIUM")
    const [dueDate, setDueDate] = useState(dueDateFromPriority("MEDIUM"))
    const [beforePhotos, setBeforePhotos] = useState([])
    const [afterPhotos, setAfterPhotos] = useState([])
    const [isSubmitting, setIsSubmitting] = useState(false)

    const resolvedDeptId = departmentId || (departments[0] ? String(departments[0].dept_id) : "")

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

    if (!isOpen) return null

    const handlePriorityChange = (nextPriority) => {
        setPriority(nextPriority)
        setDueDate(dueDateFromPriority(nextPriority))
    }

    const resetForm = () => {
        setArea("")
        setObservationText("")
        setSolutionText("")
        setCorrectionRemark("")
        setPriority("MEDIUM")
        setDueDate(dueDateFromPriority("MEDIUM"))
        setBeforePhotos([])
        setAfterPhotos([])
    }

    const handleSave = async (targetStatus) => {
        if (!resolvedDeptId || !area.trim() || !observationText.trim() || !dueDate) {
            onToast?.({
                message: "Please complete Department, Specific Area, Observation, and Due Date.",
                type: "error",
            })
            return
        }
        if (!currentUser?.emp_id) {
            onToast?.({
                message: "Could not resolve your account. Please re-login.",
                type: "error",
            })
            return
        }

        setIsSubmitting(true)
        try {
            const isSubmittingNow = targetStatus === "COMPLETED"
            const correctiveStatement = (correctionRemark || solutionText).trim()

            await createObservation({
                deptId: Number(resolvedDeptId),
                area: area.trim(),
                observationText: observationText.trim(),
                solutionText: solutionText.trim(),
                priority,
                assignedTo: Number(currentUser.emp_id),
                dueDate: new Date(`${dueDate}T23:59:59`).toISOString(),
                createdBy: currentUser.emp_id,
                beforePhotos,
                afterPhotos,
                correctiveAction: correctiveStatement,
                initialStatus: targetStatus,
            })

            onToast?.({
                message: isSubmittingNow
                    ? "Observation submitted and marked as Completed directly."
                    : "Observation saved as Active. You can update or complete it anytime.",
                type: "success",
            })

            resetForm()
            onCreated?.()
            onClose()
        } catch (err) {
            console.error("Failed to create observation:", err)
            onToast?.({ message: err.message || "Unable to create observation.", type: "error" })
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
                className="bg-white border border-slate-300 rounded-t-[18px] sm:rounded-2xl w-full max-w-[880px] max-h-[94vh] sm:max-h-[90vh] flex flex-col shadow-2xl overflow-hidden"
                onClick={(e) => e.stopPropagation()}
            >
                {/* Modal Header */}
                <div className="px-5 py-4 sm:px-6 sm:py-4 flex items-center justify-between border-b border-slate-200 bg-white shrink-0">
                    <div>
                        <h3 className="text-[1.2rem] font-bold text-slate-900 m-0">Add Observation</h3>
                        <p className="text-[0.8rem] text-slate-600 mt-0.5 m-0">
                            Logged on {formatISTDateTime(new Date())}
                        </p>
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
                <form
                    onSubmit={(e) => {
                        e.preventDefault()
                        handleSave("COMPLETED")
                    }}
                    className="p-4 sm:p-6 overflow-y-auto flex-1"
                >
                    <div className="flex flex-col gap-4">
                        {/* STEP 1: LOCATION */}
                        <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 sm:p-5">
                            <ModalStepHeader
                                step={1}
                                title="Department & Plant Location"
                                icon={<Building2 size={16} />}
                            />
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                                <div className="flex flex-col gap-1.5">
                                    <label className="text-[0.825rem] font-bold text-slate-600">
                                        Department <span className="text-red-600">*</span>
                                    </label>
                                    <select
                                        value={resolvedDeptId}
                                        onChange={(e) => setDepartmentId(e.target.value)}
                                        required
                                        className="w-full px-3.5 py-2.5 bg-white border border-slate-300 rounded-lg text-slate-900 text-sm outline-none focus:border-[#b91c1c] focus:ring-[3px] focus:ring-[rgba(185,28,28,0.18)] min-h-[42px]"
                                    >
                                        <option value="">Select department</option>
                                        {departments.map((d) => (
                                            <option key={d.dept_id} value={d.dept_id}>
                                                {d.dept_name}
                                            </option>
                                        ))}
                                    </select>
                                </div>

                                <div className="flex flex-col gap-1.5">
                                    <label className="text-[0.825rem] font-bold text-slate-600">
                                        Specific Area / Location <span className="text-red-600">*</span>
                                    </label>
                                    <input
                                        type="text"
                                        placeholder="e.g. Compressor Bay 4, Warehouse Aisle 3"
                                        value={area}
                                        onChange={(e) => setArea(e.target.value)}
                                        required
                                        className="w-full px-3.5 py-2.5 bg-white border border-slate-300 rounded-lg text-slate-900 text-sm outline-none focus:border-[#b91c1c] focus:ring-[3px] focus:ring-[rgba(185,28,28,0.18)] min-h-[42px]"
                                    />
                                </div>
                            </div>
                        </div>

                        {/* STEP 2: RISK ASSESSMENT & DUE DATE */}
                        <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 sm:p-5">
                            <ModalStepHeader
                                step={2}
                                title="Risk Assessment & Priority"
                                icon={<AlertTriangle size={16} />}
                            />
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 items-end">
                                <div className="flex flex-col gap-1.5">
                                    <label className="text-[0.825rem] font-bold text-slate-600">
                                        Priority Rating <span className="text-red-600">*</span>
                                    </label>
                                    <select
                                        value={priority}
                                        onChange={(e) => handlePriorityChange(e.target.value)}
                                        required
                                        className="w-full px-3.5 py-2.5 bg-white border border-slate-300 rounded-lg text-slate-900 text-sm outline-none focus:border-[#b91c1c] focus:ring-[3px] focus:ring-[rgba(185,28,28,0.18)] min-h-[42px]"
                                    >
                                        <option value="LOW">LOW — Minor hazard or housekeeping</option>
                                        <option value="MEDIUM">MEDIUM — Moderate risk requiring timely repair</option>
                                        <option value="HIGH">HIGH — Critical hazard or imminent danger</option>
                                    </select>
                                </div>

                                <div className="flex flex-col gap-1.5">
                                    <label className="text-[0.825rem] font-bold text-slate-600 flex items-center gap-1.5">
                                        <Calendar size={13} className="text-slate-500" />
                                        <span>Target Due Date <span className="text-red-600">*</span></span>
                                    </label>
                                    <input
                                        type="date"
                                        value={dueDate}
                                        onChange={(e) => setDueDate(e.target.value)}
                                        required
                                        className="w-full px-3.5 py-2.5 bg-white border border-slate-300 rounded-lg text-slate-900 text-sm outline-none focus:border-[#b91c1c] focus:ring-[3px] focus:ring-[rgba(185,28,28,0.18)] min-h-[42px]"
                                    />
                                </div>
                            </div>
                        </div>

                        {/* STEP 3: OBSERVATION & RECOMMENDED ACTION */}
                        <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 sm:p-5">
                            <ModalStepHeader
                                step={3}
                                title="Observation & Recommended Action"
                                icon={<FileText size={16} />}
                            />
                            <div className="flex flex-col gap-1.5 mb-3">
                                <label className="text-[0.825rem] font-bold text-slate-600">
                                    Observation Topic <span className="text-red-600">*</span>
                                </label>
                                <input
                                    type="text"
                                    placeholder="e.g. Broken handrail on staircase, oil leakage near motor"
                                    value={observationText}
                                    onChange={(e) => setObservationText(e.target.value)}
                                    required
                                    className="w-full px-3.5 py-2.5 bg-white border border-slate-300 rounded-lg text-slate-900 text-sm outline-none focus:border-[#b91c1c] focus:ring-[3px] focus:ring-[rgba(185,28,28,0.18)] min-h-[42px]"
                                />
                            </div>

                            <div className="flex flex-col gap-1.5">
                                <label className="text-[0.825rem] font-bold text-slate-600">
                                    Description of Observation / Recommended Action
                                </label>
                                <textarea
                                    rows={2}
                                    placeholder="Specify recommended corrective engineering or containment action..."
                                    value={solutionText}
                                    onChange={(e) => setSolutionText(e.target.value)}
                                    className="w-full px-3.5 py-2.5 bg-white border border-slate-300 rounded-lg text-slate-900 text-sm outline-none focus:border-[#b91c1c] focus:ring-[3px] focus:ring-[rgba(185,28,28,0.18)] resize-y"
                                />
                            </div>
                        </div>

                        {/* STEP 4: BEFORE PHOTOS */}
                        <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 sm:p-5">
                            <ModalStepHeader
                                step={4}
                                title="1. Before Image (Initial Condition)"
                                subtitle="Visual proof of condition before work order starts"
                                icon={<Camera size={16} />}
                            />
                            <PhotoUploader photos={beforePhotos} onChange={setBeforePhotos} maxPhotos={10} />
                        </div>

                        {/* STEP 5: AFTER CORRECTION PHOTOS & REMARKS */}
                        <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 sm:p-5">
                            <ModalStepHeader
                                step={5}
                                title="2. After Correction Image (Work Done / Corrective Evidence)"
                                subtitle="Attach visual proof and statement of corrective work done"
                                icon={<Sparkles size={16} color="#10b981" />}
                            />
                            <div className="flex flex-col gap-1.5 mb-3">
                                <label className="text-[0.825rem] font-semibold text-slate-600">
                                    Correction Remark / Action Taken (Optional for Active, included on Submit)
                                </label>
                                <textarea
                                    rows={2}
                                    placeholder="Detail the exact repair, containment, or corrective actions taken..."
                                    value={correctionRemark}
                                    onChange={(e) => setCorrectionRemark(e.target.value)}
                                    className="w-full px-3.5 py-2.5 bg-white border border-slate-300 rounded-lg text-slate-900 text-sm outline-none focus:border-[#b91c1c] focus:ring-[3px] focus:ring-[rgba(185,28,28,0.18)] resize-y"
                                />
                            </div>
                            <div>
                                <label className="text-[0.8rem] font-bold text-slate-600 block mb-1.5">
                                    After Correction Photos
                                </label>
                                <PhotoUploader photos={afterPhotos} onChange={setAfterPhotos} maxPhotos={10} />
                            </div>
                        </div>

                        {/* ACTION BUTTONS */}
                        <div className="flex justify-end items-center gap-3 pt-2 flex-wrap">
                            <button
                                type="button"
                                onClick={onClose}
                                disabled={isSubmitting}
                                className="px-4 py-2.5 min-h-[40px] rounded-lg bg-white border border-slate-200 text-slate-900 font-semibold text-sm hover:bg-slate-50 transition-colors disabled:opacity-55 whitespace-nowrap"
                            >
                                Cancel
                            </button>
                            <button
                                type="button"
                                disabled={isSubmitting}
                                onClick={() => handleSave("IN_PROGRESS")}
                                className="px-4 py-2.5 min-h-[40px] rounded-lg font-bold text-sm inline-flex items-center justify-center gap-2 text-[#0284c7] border border-[#0284c7] bg-[#0284c7]/[0.04] hover:bg-[#0284c7]/[0.09] transition-colors disabled:opacity-55 whitespace-nowrap"
                            >
                                <Clock size={16} />
                                <span>{isSubmitting ? "Saving..." : "Save as Active"}</span>
                            </button>
                            <button
                                type="submit"
                                disabled={isSubmitting}
                                className="px-5 py-2.5 min-h-[40px] rounded-lg bg-gradient-to-br from-[#dc2626] to-[#b91c1c] hover:from-[#b91c1c] hover:to-[#991b1b] text-white font-bold text-sm inline-flex items-center justify-center gap-2 shadow-[0_2px_6px_rgba(185,28,28,0.28)] transition-all disabled:opacity-55 whitespace-nowrap"
                            >
                                <Send size={16} />
                                <span>{isSubmitting ? "Submitting..." : "Submit"}</span>
                            </button>
                        </div>
                    </div>
                </form>
            </div>
        </div>
    )
}
