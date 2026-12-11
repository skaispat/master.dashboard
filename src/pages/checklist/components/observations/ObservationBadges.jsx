import { AlertCircle, AlertTriangle, CheckCircle, Clock, RotateCcw, ShieldAlert } from "lucide-react"
import { PRIORITY_RISK_MAP } from "../../utils/observations"

const BASE_BADGE =
    "inline-flex items-center justify-center gap-1.5 px-2.5 py-1 rounded-full text-[0.725rem] font-bold uppercase tracking-[0.04em] leading-none whitespace-nowrap border"

export function PriorityBadge({ priority = "MEDIUM", showRisk = true }) {
    const riskInfo = PRIORITY_RISK_MAP[priority] || PRIORITY_RISK_MAP.MEDIUM

    if (priority === "HIGH") {
        return (
            <span
                className={`${BASE_BADGE} bg-[#fef2f2] text-[#dc2626] border-[#fecaca]`}
                title={`High Priority - Risk ${riskInfo.label}`}
            >
                <AlertCircle size={13} />
                HIGH {showRisk && `(${riskInfo.label})`}
            </span>
        )
    }

    if (priority === "MEDIUM") {
        return (
            <span
                className={`${BASE_BADGE} bg-[#fffbeb] text-[#d97706] border-[#fde68a]`}
                title={`Medium Priority - Risk ${riskInfo.label}`}
            >
                <AlertTriangle size={13} />
                MEDIUM {showRisk && `(${riskInfo.label})`}
            </span>
        )
    }

    return (
        <span
            className={`${BASE_BADGE} bg-[#ecfdf5] text-[#059669] border-[#a7f3d0]`}
            title={`Low Priority - Risk ${riskInfo.label}`}
        >
            <ShieldAlert size={13} />
            LOW {showRisk && `(${riskInfo.label})`}
        </span>
    )
}

export function StatusBadge({ status }) {
    switch (status) {
        case "ASSIGNED":
            return (
                <span className={`${BASE_BADGE} bg-[#f0f9ff] text-[#0369a1] border-[#bae6fd]`}>
                    <Clock size={13} />
                    ASSIGNED
                </span>
            )
        case "IN_PROGRESS":
            return (
                <span className={`${BASE_BADGE} bg-[#eef2ff] text-[#4338ca] border-[#c7d2fe]`}>
                    <Clock size={13} />
                    IN PROGRESS
                </span>
            )
        case "SUBMITTED_FOR_REVIEW":
            return (
                <span className={`${BASE_BADGE} bg-[#fef3c7] text-[#b45309] border-[#fde68a]`}>
                    <Clock size={13} />
                    PENDING VERIFICATION
                </span>
            )
        case "REWORK_REQUIRED":
            return (
                <span className={`${BASE_BADGE} bg-[#fff7ed] text-[#c2410c] border-[#fed7aa]`}>
                    <RotateCcw size={13} />
                    REWORK REQUIRED
                </span>
            )
        case "COMPLETED":
            return (
                <span className={`${BASE_BADGE} bg-[#ecfdf5] text-[#047857] border-[#a7f3d0]`}>
                    <CheckCircle size={13} />
                    COMPLETED
                </span>
            )
        case "OVERDUE":
            return (
                <span className={`${BASE_BADGE} bg-[#fef2f2] text-[#ef4444] border-[#fca5a5]`}>
                    <AlertCircle size={13} />
                    OVERDUE
                </span>
            )
        case "OPEN":
            return (
                <span className={`${BASE_BADGE} bg-[#f0f9ff] text-[#0369a1] border-[#bae6fd]`}>
                    <Clock size={13} />
                    OPEN
                </span>
            )
        case "CLOSED":
            return (
                <span className={`${BASE_BADGE} bg-[#ecfdf5] text-[#047857] border-[#a7f3d0]`}>
                    <CheckCircle size={13} />
                    CLOSED
                </span>
            )
        default:
            return (
                <span className={`${BASE_BADGE} bg-slate-100 text-slate-700 border-slate-200`}>
                    {status}
                </span>
            )
    }
}
