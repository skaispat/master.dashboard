import { supabase } from "../supabase"

// This module reads/writes the shared `observations` table (also used by the
// Health & Safety module). Every row this module touches is tagged
// obs_type = 'checklist' so the two modules never see each other's rows.
export const OBS_TYPE = "checklist"

export const PRIORITY_RISK_MAP = {
    LOW: { min: 1.0, max: 3.0, label: "1% – 3%" },
    MEDIUM: { min: 3.0, max: 6.0, label: "3% – 6%" },
    HIGH: { min: 6.0, max: 9.0, label: "6% – 9%" },
}

// Groups of the underlying ObservationStatus values (shared with Health & Safety)
// into the simpler buckets used across the checklist UI.
export const STATUS_GROUPS = {
    pending: ["OPEN", "ASSIGNED"],
    in_process: ["IN_PROGRESS"],
    partial: ["SUBMITTED_FOR_REVIEW", "REWORK_REQUIRED"],
    completed: ["COMPLETED", "CLOSED"],
    overdue: ["OVERDUE"],
}

export const STATUS_LABELS = {
    OPEN: "Pending",
    ASSIGNED: "Pending",
    IN_PROGRESS: "In Process",
    SUBMITTED_FOR_REVIEW: "Partial (Pending Review)",
    REWORK_REQUIRED: "Partial (Rework Needed)",
    COMPLETED: "Completed",
    OVERDUE: "Overdue",
    CLOSED: "Closed",
}

export const STATUS_BADGE_CLASSES = {
    OPEN: "bg-amber-50 text-amber-700 border-amber-200",
    ASSIGNED: "bg-amber-50 text-amber-700 border-amber-200",
    IN_PROGRESS: "bg-sky-50 text-sky-700 border-sky-200",
    SUBMITTED_FOR_REVIEW: "bg-orange-50 text-orange-700 border-orange-200",
    REWORK_REQUIRED: "bg-orange-50 text-orange-700 border-orange-200",
    COMPLETED: "bg-emerald-50 text-emerald-700 border-emerald-200",
    CLOSED: "bg-emerald-50 text-emerald-700 border-emerald-200",
    OVERDUE: "bg-red-50 text-red-700 border-red-200",
}

export const PRIORITY_BADGE_CLASSES = {
    LOW: "bg-emerald-50 text-emerald-700 border-emerald-200",
    MEDIUM: "bg-amber-50 text-amber-700 border-amber-200",
    HIGH: "bg-red-50 text-red-700 border-red-200",
}

// Status an admin may manually move an observation to from its current status.
export const NEXT_STATUS_OPTIONS = {
    OPEN: ["IN_PROGRESS", "COMPLETED", "CLOSED"],
    ASSIGNED: ["IN_PROGRESS", "COMPLETED", "CLOSED"],
    IN_PROGRESS: ["SUBMITTED_FOR_REVIEW", "COMPLETED", "REWORK_REQUIRED"],
    SUBMITTED_FOR_REVIEW: ["COMPLETED", "REWORK_REQUIRED"],
    REWORK_REQUIRED: ["IN_PROGRESS", "SUBMITTED_FOR_REVIEW", "COMPLETED"],
    COMPLETED: ["CLOSED"],
    OVERDUE: ["IN_PROGRESS", "COMPLETED", "CLOSED"],
    CLOSED: [],
}

export async function fetchCurrentChecklistUser(username) {
    if (!username) return null
    const { data, error } = await supabase
        .from("users")
        .select("emp_id, full_name, username, role, dept_id, status")
        .eq("username", username)
        .single()
    if (error) throw error
    return data
}

export async function fetchDepartments() {
    const { data, error } = await supabase
        .from("departments")
        .select("dept_id, dept_name")
        .eq("is_active", true)
        .order("dept_name")
    if (error) throw error
    return data || []
}

export async function fetchAssignableUsers() {
    const { data, error } = await supabase
        .from("users")
        .select("emp_id, full_name, username, role, dept_id, status")
        .eq("status", "active")
        .order("full_name")
    if (error) throw error
    return data || []
}

export async function fetchObservations() {
    const { data, error } = await supabase
        .from("observations")
        .select("*, photos:observation_photos(*)")
        .eq("obs_type", OBS_TYPE)
        .order("created_at", { ascending: false })
    if (error) throw error
    const rows = data || []
    if (rows.length === 0) return []

    const ids = rows.map((r) => r.id)
    let historyRows = []
    try {
        const { data: histData, error: histErr } = await supabase
            .from("observation_history")
            .select("*")
            .in("observation_id", ids)
            .neq("action_type", "ASSIGNED")
            .order("created_at", { ascending: true })
        if (!histErr && Array.isArray(histData)) {
            historyRows = histData
        }
    } catch (e) {
        console.warn("Failed to fetch observation history:", e)
    }

    const historyByObs = new Map()
    historyRows.forEach((h) => {
        const key = String(h.observation_id)
        if (!historyByObs.has(key)) historyByObs.set(key, [])
        historyByObs.get(key).push(h)
    })

    return rows.map((obs) => {
        const obsHistory = historyByObs.get(String(obs.id)) || []
        return {
            ...obs,
            history: obsHistory,
            corrective_actions: buildCorrectiveActions(obs, obsHistory),
        }
    })
}

export function isBoilerplateRemark(text) {
    if (!text) return true
    const t = String(text).trim()
    return (
        t.startsWith("Task logged and marked Completed directly") ||
        t.startsWith("Corrective action completed directly") ||
        t.startsWith("Resolved and completed directly") ||
        t.startsWith("Corrective action executed and verified") ||
        t.startsWith("Corrective work in progress") ||
        t.startsWith("Safety observation logged and task assigned") ||
        t.startsWith("Task logged by") ||
        t.startsWith("Work inspected on site and verified completed") ||
        t === "Verified and completed." ||
        t === "Verified and approved." ||
        t === "No remarks provided."
    )
}

// A history row logged in the same instant as the observation's own creation is an "Active"
// correction note entered directly on the Create modal (optional context, not a real
// submission) — it must never occupy the "Attempt #1" slot that belongs to the assignee's
// first genuine post-creation update.
function isCreationBundledEntry(historyRow, obs) {
    if (!historyRow || historyRow.action_type !== "IN_PROGRESS") return false
    if (!obs?.created_at || !historyRow.created_at) return false
    const deltaMs = Math.abs(new Date(historyRow.created_at).getTime() - new Date(obs.created_at).getTime())
    return deltaMs < 10000
}

export function buildCorrectiveActions(obs, obsHistory = []) {
    const sorted = [...obsHistory]
        .filter((h) => h.action_type !== "ASSIGNED" && !isCreationBundledEntry(h, obs))
        .sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime())

    const allObsPhotos = obs.photos || []
    const createdByNum = Number(obs.created_by)
    const correctivePhotos = allObsPhotos.filter(
        (p) => p.photo_type === "CORRECTIVE" || (p.uploaded_by && Number(p.uploaded_by) !== createdByNum)
    )

    const userSubmissions = sorted.filter(
        (h) => h.action_type === "SUBMITTED_FOR_REVIEW" || h.action_type === "IN_PROGRESS"
    )
    const standaloneCompletions = sorted.filter(
        (h) =>
            h.action_type === "COMPLETED" &&
            !userSubmissions.some((s) => (s.attempt_number || 1) === (h.attempt_number || 1))
    )

    const submissionEvents = [...userSubmissions, ...standaloneCompletions].sort(
        (a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
    )

    if (submissionEvents.length > 0) {
        return submissionEvents.map((sub, idx) => {
            // The raw stored attempt_number can be stale on observations created before a
            // fix changed what counts as a real attempt (e.g. a creation-bundled note that
            // used to inflate the count). Rework/approval rows are correlated against that
            // raw value since they were written using the same numbering at the time, but
            // the number actually shown to the user is always its sequential position among
            // the attempts that survive filtering — so display always starts at Attempt #1.
            const rawAttemptNum = sub.attempt_number || idx + 1
            const attemptNum = idx + 1
            const isDirectCompletion = sub.action_type === "COMPLETED"
            const isPartialUpdate = sub.action_type === "IN_PROGRESS"

            const reworkEvent = sorted.find(
                (h) => h.action_type === "REWORK_REQUIRED" && (h.attempt_number || 1) === rawAttemptNum
            )
            const approvalEvent = sorted.find(
                (h) => h.action_type === "COMPLETED" && (h.attempt_number || 1) === rawAttemptNum
            )

            let subPhotos = []
            if (Array.isArray(sub.photos) && sub.photos.length > 0) {
                subPhotos = sub.photos.map((p, pIdx) => ({
                    id: `photo-${sub.id}-${pIdx}`,
                    photo_url: typeof p === "string" ? p : p.url || p.photo_url,
                    file_name: (typeof p === "object" && p.file_name) || `evidence_${pIdx + 1}.jpg`,
                    photo_type: "CORRECTIVE",
                    uploaded_by: sub.performed_by,
                    created_at: sub.created_at,
                }))
            } else if (submissionEvents.length === 1 && correctivePhotos.length > 0) {
                subPhotos = correctivePhotos
            }

            let resolvedApproverRemarks = null
            const isAttemptApproved = Boolean(
                approvalEvent ||
                    isDirectCompletion ||
                    ((obs.status === "COMPLETED" || obs.status === "CLOSED") && idx === submissionEvents.length - 1)
            )
            if (!isPartialUpdate && isAttemptApproved) {
                if (approvalEvent && !isBoilerplateRemark(approvalEvent.description)) {
                    resolvedApproverRemarks = approvalEvent.description.trim()
                } else if (sub.action_type === "COMPLETED" && !isBoilerplateRemark(sub.description)) {
                    resolvedApproverRemarks = sub.description.trim()
                } else if (obs.approval_remarks && !isBoilerplateRemark(obs.approval_remarks)) {
                    resolvedApproverRemarks = obs.approval_remarks.trim()
                } else {
                    resolvedApproverRemarks = "Verified and approved."
                }
            }

            let resolvedUserRemarks = null
            if (isPartialUpdate) {
                resolvedUserRemarks = sub.description ? sub.description.trim() : "Work in progress update."
            } else if (!isDirectCompletion && sub.description && !isBoilerplateRemark(sub.description)) {
                const trimmedDesc = sub.description.trim()
                if (trimmedDesc !== (resolvedApproverRemarks || "").trim()) {
                    resolvedUserRemarks = trimmedDesc
                }
            }

            let recordStatus = "SUBMITTED"
            if (reworkEvent) {
                recordStatus = "REWORK_REQUIRED"
            } else if (approvalEvent || isDirectCompletion) {
                recordStatus = "APPROVED"
            } else if (isPartialUpdate) {
                recordStatus = "IN_PROGRESS"
            } else if ((obs.status === "COMPLETED" || obs.status === "CLOSED") && idx === submissionEvents.length - 1) {
                recordStatus = "APPROVED"
            }

            return {
                id: sub.id,
                task_id: String(obs.id),
                submitted_by: sub.performed_by,
                action_description: resolvedUserRemarks,
                attempt_number: attemptNum,
                submitted_at: sub.created_at,
                photos: subPhotos,
                rework_reason: reworkEvent
                    ? reworkEvent.rework_reason
                    : obs.status === "REWORK_REQUIRED" && idx === submissionEvents.length - 1
                        ? obs.rework_reason
                        : null,
                reworked_at: reworkEvent ? reworkEvent.created_at : null,
                reworked_by: reworkEvent ? reworkEvent.performed_by : null,
                approver_remarks: resolvedApproverRemarks,
                approved_at: approvalEvent ? approvalEvent.created_at : isDirectCompletion ? sub.created_at : null,
                approved_by: approvalEvent ? approvalEvent.performed_by : isDirectCompletion ? sub.performed_by : null,
                status: recordStatus,
            }
        })
    }

    if ((obs.status === "COMPLETED" || obs.status === "CLOSED") && (obs.corrective_action || correctivePhotos.length > 0)) {
        return [
            {
                id: `fallback-${obs.id}`,
                task_id: String(obs.id),
                submitted_by: obs.assigned_to,
                action_description: obs.corrective_action || null,
                attempt_number: 1,
                submitted_at: obs.completed_at || obs.updated_at || obs.created_at,
                photos: correctivePhotos,
                rework_reason: obs.rework_reason || null,
                approver_remarks: obs.status === "COMPLETED" || obs.status === "CLOSED" ? "Verified and approved." : null,
                status: obs.status === "COMPLETED" || obs.status === "CLOSED" ? "APPROVED" : "SUBMITTED",
            },
        ]
    }

    return []
}

// Full audit trail for one observation: every partial update, rework, and the
// final completion, each with its own remarks/rework reason and timestamp.
export async function fetchObservationHistory(observationId) {
    const { data, error } = await supabase
        .from("observation_history")
        .select("*")
        .eq("observation_id", observationId)
        .order("created_at", { ascending: true })
    if (error) throw error
    return data || []
}

function nextObservationNumber(existing) {
    let max = 0
    existing.forEach((o) => {
        const m = (o.observation_number || "").match(/OB-(\d+)/i)
        if (m) {
            const n = parseInt(m[1], 10)
            if (n > max) max = n
        }
    })
    const next = Math.max(max + 1, existing.length + 1)
    const year = new Date().getFullYear()
    return `SKACL/${year}/OB-${String(next).padStart(3, "0")}`
}

const PHOTO_BUCKET = "observation"
const VALID_PHOTO_TYPES = ["image/jpeg", "image/jpg", "image/png", "image/webp"]
const MAX_PHOTO_SIZE_BYTES = 10 * 1024 * 1024

// Uploads one file to the shared 'observation' storage bucket (same bucket
// Health & Safety uses) and returns its public URL.
export async function uploadObservationPhoto(file) {
    if (!VALID_PHOTO_TYPES.includes((file.type || "").toLowerCase())) {
        throw new Error(`"${file.name}" is not a supported format. Use JPG, PNG or WebP.`)
    }
    if (file.size > MAX_PHOTO_SIZE_BYTES) {
        throw new Error(`"${file.name}" exceeds the 10MB limit.`)
    }

    const fileExt = file.name.split(".").pop() || "jpg"
    const cleanBase = file.name
        .substring(0, file.name.lastIndexOf("."))
        .replace(/[^a-zA-Z0-9_-]/g, "_")
        .slice(0, 24)
    const filePath = `obs_${Date.now()}_${Math.random().toString(36).substring(2, 7)}_${cleanBase}.${fileExt}`

    const { error: uploadError } = await supabase.storage.from(PHOTO_BUCKET).upload(filePath, file, {
        cacheControl: "3600",
        upsert: false,
    })
    if (uploadError) throw uploadError

    const { data: publicData } = supabase.storage.from(PHOTO_BUCKET).getPublicUrl(filePath)
    return { url: publicData.publicUrl, file_name: file.name }
}

export async function createObservation({
    deptId,
    area,
    observationText,
    solutionText,
    priority,
    assignedTo,
    dueDate,
    createdBy,
    photos = [],
    beforePhotos = [],
    afterPhotos = [],
    correctiveAction = "",
    initialStatus = "ASSIGNED",
}) {
    const existing = await fetchObservations()
    const observationNumber = nextObservationNumber(existing)
    const risk = PRIORITY_RISK_MAP[priority] || PRIORITY_RISK_MAP.MEDIUM
    const now = new Date().toISOString()

    const resolvedBefore = beforePhotos.length > 0 ? beforePhotos : photos
    const isCompleted = initialStatus === "COMPLETED"
    const isSubmittedForReview = initialStatus === "SUBMITTED_FOR_REVIEW"
    const trimmedCorrective = (correctiveAction || "").trim()
    const trimmedSolution = (solutionText || "").trim()
    const resolvedAdminRemark = trimmedCorrective || trimmedSolution

    const payload = {
        observation_number: observationNumber,
        created_by: createdBy,
        dept_id: deptId,
        area,
        observation_text: observationText,
        solution_text: trimmedSolution || null,
        priority,
        risk_min: risk.min,
        risk_max: risk.max,
        assigned_to: assignedTo,
        due_date: dueDate,
        status: initialStatus,
        corrective_action: isCompleted
            ? null
            : trimmedCorrective || (isSubmittedForReview ? trimmedSolution || "Submitted for verification" : null),
        completed_by: isCompleted ? createdBy : null,
        completed_at: isCompleted ? now : null,
        closed_by: isCompleted ? createdBy : null,
        closed_at: isCompleted ? now : null,
        is_personal: false,
        obs_type: OBS_TYPE,
    }

    const { data, error } = await supabase.from("observations").insert([payload]).select().single()
    if (error) throw error

    const photoRows = [
        ...resolvedBefore.map((p) => ({
            observation_id: data.id,
            photo_url: p.url,
            file_name: p.file_name,
            photo_type: "INITIAL",
            uploaded_by: createdBy,
        })),
        ...afterPhotos.map((p) => ({
            observation_id: data.id,
            photo_url: p.url,
            file_name: p.file_name,
            photo_type: "CORRECTIVE",
            uploaded_by: createdBy,
        })),
    ]

    if (photoRows.length > 0) {
        try {
            await supabase.from("observation_photos").insert(photoRows)
        } catch (e) {
            console.warn("Failed to attach photos to observation:", e)
        }
    }

    // Only a direct "Submit" (fully completed at creation) is logged as a real attempt —
    // an "Active" (IN_PROGRESS) observation's optional correction note/photos are context
    // captured at logging time, not a submission, and must not consume the "Attempt #1"
    // slot that belongs to the assignee's first genuine post-creation update.
    if (isCompleted) {
        try {
            await supabase.from("observation_history").insert([
                {
                    id: crypto.randomUUID(),
                    observation_id: data.id,
                    action_type: initialStatus,
                    attempt_number: 1,
                    description: resolvedAdminRemark || observationText || "Verified and completed.",
                    rework_reason: null,
                    performed_by: Number(createdBy),
                    previous_status: null,
                    new_status: initialStatus,
                    photos: afterPhotos.map((p) => ({ url: p.url, file_name: p.file_name })),
                    created_at: now,
                },
            ])
        } catch (e) {
            console.warn("Failed to log initial observation history:", e)
        }
    }

    try {
        await supabase.from("notifications").insert([
            {
                user_id: assignedTo,
                observation_id: data.id,
                notification_type: isCompleted ? "TASK_COMPLETED" : "TASK_ASSIGNED",
                title: isCompleted
                    ? `Checklist Observation Completed: ${observationNumber}`
                    : `New Checklist Task: ${observationNumber}`,
                message: isCompleted
                    ? `Observation logged and completed: ${observationText.slice(0, 80)}`
                    : `You have been assigned: ${observationText.slice(0, 80)}`,
                is_read: false,
            },
        ])
    } catch {
        // Notifications are best-effort; never fail the create flow because of them.
    }

    return data
}

export async function submitObservationUpdate(
    obs,
    { stage = "COMPLETED", remarks, actorEmpId, photos = [] } = {}
) {
    const now = new Date().toISOString()
    const isCompleted = stage === "COMPLETED"
    const isPartial = stage === "PARTIALLY_DONE"
    const targetStatus = isCompleted ? "COMPLETED" : isPartial ? "IN_PROGRESS" : "SUBMITTED_FOR_REVIEW"

    const existingHistory = await fetchObservationHistory(obs.id)
    const prevSubmissions = existingHistory.filter(
        (h) =>
            (h.action_type === "SUBMITTED_FOR_REVIEW" || h.action_type === "COMPLETED" || h.action_type === "IN_PROGRESS") &&
            !isCreationBundledEntry(h, obs)
    )
    const attemptNumber = prevSubmissions.length + 1

    const updatePayload = {
        status: targetStatus,
        corrective_action: remarks,
        updated_at: now,
    }
    if (isCompleted) {
        updatePayload.completed_at = now
        updatePayload.completed_by = actorEmpId
        updatePayload.closed_at = now
        updatePayload.closed_by = actorEmpId
    }

    const { data, error } = await supabase.from("observations").update(updatePayload).eq("id", obs.id).select().single()
    if (error) throw error

    if (photos.length > 0) {
        try {
            await supabase.from("observation_photos").insert(
                photos.map((p, idx) => ({
                    observation_id: obs.id,
                    photo_url: p.url,
                    file_name: p.file_name || `corrective_${attemptNumber}_${idx + 1}.jpg`,
                    photo_type: "CORRECTIVE",
                    uploaded_by: actorEmpId,
                }))
            )
        } catch (e) {
            console.warn("Failed to attach after-photos to observation:", e)
        }
    }

    try {
        await supabase.from("observation_history").insert([
            {
                id: crypto.randomUUID(),
                observation_id: obs.id,
                action_type: isCompleted ? "COMPLETED" : isPartial ? "IN_PROGRESS" : "SUBMITTED_FOR_REVIEW",
                attempt_number: attemptNumber,
                description: isPartial ? `Partially Done: ${remarks}` : remarks,
                rework_reason: null,
                performed_by: Number(actorEmpId),
                previous_status: obs.status,
                new_status: targetStatus,
                photos: photos.map((p) => ({ url: p.url, file_name: p.file_name })),
                created_at: now,
            },
        ])
    } catch (e) {
        console.warn("Failed to insert observation history:", e)
    }

    return data
}

export async function reviewObservation(obs, { decision, officerEmpId, approvalRemarks, reworkReason } = {}) {
    const now = new Date().toISOString()
    const isComplete = decision === "COMPLETE"
    const newStatus = isComplete ? "COMPLETED" : "REWORK_REQUIRED"

    if (!isComplete && (!reworkReason || !reworkReason.trim())) {
        throw new Error("Rework reason is mandatory when requesting rework.")
    }

    const existingHistory = await fetchObservationHistory(obs.id)
    const lastSubmission = [...existingHistory]
        .reverse()
        .find((h) => h.action_type === "SUBMITTED_FOR_REVIEW" || h.action_type === "COMPLETED")
    const attemptNumber = lastSubmission ? lastSubmission.attempt_number || 1 : 1
    const enteredApprovalRemarks = (approvalRemarks || "").trim() || "Work inspected on site and verified completed."

    const { data, error } = await supabase
        .from("observations")
        .update({
            status: newStatus,
            rework_reason: isComplete ? null : reworkReason.trim(),
            completed_at: isComplete ? now : null,
            completed_by: isComplete ? officerEmpId : null,
            closed_at: isComplete ? now : null,
            closed_by: isComplete ? officerEmpId : null,
            updated_at: now,
        })
        .eq("id", obs.id)
        .select()
        .single()
    if (error) throw error

    try {
        await supabase.from("observation_history").insert([
            {
                id: crypto.randomUUID(),
                observation_id: obs.id,
                action_type: isComplete ? "COMPLETED" : "REWORK_REQUIRED",
                attempt_number: attemptNumber,
                description: isComplete
                    ? enteredApprovalRemarks
                    : reworkReason.trim() || `Refused Attempt #${attemptNumber} and requested rework.`,
                rework_reason: isComplete ? null : reworkReason.trim(),
                performed_by: Number(officerEmpId),
                previous_status: obs.status,
                new_status: newStatus,
                photos: [],
                created_at: now,
            },
        ])
    } catch (e) {
        console.warn("Failed to record review history:", e)
    }

    return data
}

export async function updateObservationStatus(id, newStatus, { remarks, reworkReason, actorEmpId, photos = [] } = {}) {
    const now = new Date().toISOString()
    const payload = { status: newStatus, updated_at: now }

    if (newStatus === "COMPLETED" || newStatus === "CLOSED") {
        payload.completed_at = now
        payload.completed_by = actorEmpId
        payload.closed_at = now
        payload.closed_by = actorEmpId
        // approval_remarks is not a real column on the shared observations table (Health & Safety
        // only ever reconstructs it client-side from observation_history) — the remarks for this
        // transition are recorded in the history insert below instead.
        payload.corrective_action = null
    }
    if (newStatus === "REWORK_REQUIRED") {
        payload.rework_reason = reworkReason || remarks || null
    }
    if (newStatus === "IN_PROGRESS" || newStatus === "SUBMITTED_FOR_REVIEW") {
        if (remarks) payload.corrective_action = remarks
    }

    const { data, error } = await supabase.from("observations").update(payload).eq("id", id).select().single()
    if (error) throw error

    // Photos attached while moving status document the "after" / corrective state,
    // as opposed to the "before" (INITIAL) photos captured when the observation was logged.
    if (photos.length > 0) {
        try {
            await supabase.from("observation_photos").insert(
                photos.map((p) => ({
                    observation_id: id,
                    photo_url: p.url,
                    file_name: p.file_name,
                    photo_type: "CORRECTIVE",
                    uploaded_by: actorEmpId,
                }))
            )
        } catch (e) {
            console.warn("Failed to attach after-photos to observation:", e)
        }
    }

    try {
        await supabase.from("observation_history").insert([
            {
                observation_id: id,
                action_type: newStatus,
                description: remarks || reworkReason || `Status changed to ${STATUS_LABELS[newStatus] || newStatus}`,
                rework_reason: reworkReason || null,
                performed_by: actorEmpId,
                new_status: newStatus,
            },
        ])
    } catch {
        // History logging is best-effort.
    }

    return data
}

export function isOverdue(obs) {
    if (!obs || !obs.due_date) return false
    if (obs.status === "COMPLETED" || obs.status === "CLOSED") return false
    return new Date(obs.due_date).getTime() < Date.now()
}

export function statusGroupOf(obs) {
    if (isOverdue(obs)) return "overdue"
    for (const [group, values] of Object.entries(STATUS_GROUPS)) {
        if (values.includes(obs.status)) return group
    }
    return "pending"
}

export function formatISTDate(dateVal) {
    if (!dateVal) return "—"
    try {
        const d = new Date(dateVal)
        if (Number.isNaN(d.getTime())) return "—"
        return d.toLocaleDateString("en-IN", {
            timeZone: "Asia/Kolkata",
            day: "2-digit",
            month: "short",
            year: "numeric",
        })
    } catch {
        return String(dateVal)
    }
}

export function formatISTDateTime(dateVal) {
    if (!dateVal) return "—"
    try {
        const d = new Date(dateVal)
        if (Number.isNaN(d.getTime())) return "—"
        return d.toLocaleString("en-IN", {
            timeZone: "Asia/Kolkata",
            day: "2-digit",
            month: "short",
            year: "numeric",
            hour: "2-digit",
            minute: "2-digit",
            hour12: true,
        })
    } catch {
        return String(dateVal)
    }
}

export function getObservationPhotosInfo(obs) {
    const uniquePoolMap = new Map()
    ;(obs?.photos || []).forEach((p) => {
        const url = typeof p === "string" ? p : p.photo_url || p.url
        if (url && !uniquePoolMap.has(url)) {
            uniquePoolMap.set(url, {
                ...(typeof p === "object" ? p : {}),
                photo_url: url,
                url,
                file_name: (typeof p === "object" ? p.file_name || p.name : "") || "Photo",
                photo_type: typeof p === "object" && p.photo_type ? p.photo_type : "INITIAL",
            })
        }
    })
    const allUniquePhotos = Array.from(uniquePoolMap.values())

    const beforePhotos = allUniquePhotos.filter((p) => p.photo_type !== "CORRECTIVE")

    const afterPhotosMap = new Map()
    ;(obs?.corrective_actions || []).forEach((ca) => {
        ;(ca.photos || []).forEach((p) => {
            const url = typeof p === "string" ? p : p.photo_url || p.url
            if (url && !afterPhotosMap.has(url)) {
                afterPhotosMap.set(url, {
                    photo_url: url,
                    url,
                    file_name: (typeof p === "object" ? p.file_name || p.name : "") || "Proof Photo",
                    attempt_number: ca.attempt_number,
                })
            }
        })
    })
    allUniquePhotos.forEach((p) => {
        const url = p.photo_url || p.url
        if (url && p.photo_type === "CORRECTIVE" && !afterPhotosMap.has(url)) {
            afterPhotosMap.set(url, {
                photo_url: url,
                url,
                file_name: p.file_name || "Proof Photo",
            })
        }
    })

    const afterPhotos = Array.from(afterPhotosMap.values())
    const isCompleted = obs?.status === "COMPLETED" || obs?.status === "CLOSED"
    const isPendingReview = obs?.status === "SUBMITTED_FOR_REVIEW"

    return {
        beforePhotos,
        afterPhotos,
        beforeUrl: beforePhotos[0]?.photo_url || null,
        afterUrl: afterPhotos[0]?.photo_url || null,
        beforeCount: beforePhotos.length,
        afterCount: afterPhotos.length,
        isCompleted,
        isPendingReview,
    }
}
