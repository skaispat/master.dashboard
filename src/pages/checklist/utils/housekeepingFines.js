import { supabase } from "../supabase"

/*
 * Housekeeping Fines service.
 * Same table / bucket / logic as the Health & Safety fines (public.safety_fines, bucket "observation"),
 * but every row is tagged fine_type = 'housekeeping' and every query is limited to that value.
 * Extra column: area (WhatsApp template {{3}}).
 */

export const HOUSEKEEPING_FINE_TYPE = "housekeeping"
export const FINE_BUCKET = "observation"
const FINE_FOLDER = "fines/housekeeping"
// Deployed slug of supabase/functions/housekeeping-fine-whatsapp
const FINE_WHATSAPP_FUNCTION = "housekeeping_fine"

export const FINE_LIMITS = {
    MAX_AMOUNT: 1_000_000,
    MAX_REASON_LENGTH: 500,
    MIN_REASON_LENGTH: 3,
    MAX_AREA_LENGTH: 100,
    MIN_AREA_LENGTH: 2,
    MAX_IMAGE_BYTES: 10 * 1024 * 1024,
    ALLOWED_IMAGE_TYPES: ["image/jpeg", "image/jpg", "image/png", "image/webp", "image/heic", "image/heif"],
    SEARCH_MIN_CHARS: 1,
    SEARCH_MAX_CHARS: 50,
    SEARCH_LIMIT: 25,
    PAGE_SIZE: 20,
    BATCH_SIZE: 1000,
    EXPORT_MAX: 5000,
    HISTORY_LIMIT: 50,
}

export const FINE_IMAGE_ACCEPT = "image/jpeg,image/png,image/webp,image/heic,image/heif,.jpg,.jpeg,.png,.webp,.heic,.heif"

const EMPLOYEE_COLUMNS = "emp_id, full_name, designation, department, phone_number, hod_id, is_active"
const FINE_COLUMNS = "id, created_at, emp_id, fine_amount, reason, picture, date, area, fine_type"
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/

export const sanitizeSearchTerm = (raw) =>
    String(raw || "")
        .replace(/[^\p{L}\p{N}\s@._+-]/gu, "")
        .replace(/\s+/g, " ")
        .trim()
        .slice(0, FINE_LIMITS.SEARCH_MAX_CHARS)

export const validateFineAmount = (raw) => {
    const v = String(raw || "").trim()
    if (!v) return { error: "Fine amount is required." }
    if (!/^\d{1,7}(\.\d{1,2})?$/.test(v)) return { error: "Enter a valid amount (max 2 decimal places)." }
    const n = Number(v)
    if (!Number.isFinite(n) || n <= 0) return { error: "Amount must be greater than 0." }
    if (n > FINE_LIMITS.MAX_AMOUNT) return { error: `Amount cannot exceed ₹${FINE_LIMITS.MAX_AMOUNT.toLocaleString("en-IN")}.` }
    return { value: Number.isInteger(n) ? String(n) : n.toFixed(2) }
}

export const isHeicFile = (file) =>
    /^image\/hei[cf](-sequence)?$/i.test(file.type || "") || /\.(heic|heif)$/i.test(file.name || "")

export const normalizeFineImage = async (file) => {
    if (!isHeicFile(file)) return file
    try {
        const { heicTo } = await import("heic-to")
        const blob = await heicTo({ blob: file, type: "image/jpeg", quality: 0.85 })
        const base = (file.name || "photo").replace(/\.(heic|heif)$/i, "") || "photo"
        return new File([blob], `${base}.jpg`, { type: "image/jpeg", lastModified: Date.now() })
    } catch (err) {
        console.error("HEIC conversion failed:", err)
        throw new Error("Could not read this HEIC photo. Please try another photo or use JPG/PNG.")
    }
}

export const validateFineImage = (file) => {
    if (!file) return "Evidence image is required."
    const type = (file.type || "").toLowerCase()
    if (!FINE_LIMITS.ALLOWED_IMAGE_TYPES.includes(type) && !isHeicFile(file)) {
        return "Only JPG, PNG, WebP or HEIC images are allowed."
    }
    if (file.size > FINE_LIMITS.MAX_IMAGE_BYTES) return "Image must be smaller than 10 MB."
    if (file.size === 0) return "Selected image is empty."
    return null
}

export const todayIST = () =>
    new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date())

export const monthStartIST = () => `${todayIST().slice(0, 8)}01`

export const isInactiveEmployee = (emp) => emp?.is_active === false

const compressImage = async (file, maxEdge = 1600, quality = 0.82) => {
    const type = (file.type || "").toLowerCase()
    const isMetaSafe = type === "image/jpeg" || type === "image/jpg" || type === "image/png"
    // WhatsApp template image headers accept only JPEG / PNG
    if (isMetaSafe && file.size < 400 * 1024) return file
    try {
        const bitmap = await createImageBitmap(file)
        const scale = Math.min(1, maxEdge / Math.max(bitmap.width, bitmap.height))
        const w = Math.round(bitmap.width * scale)
        const h = Math.round(bitmap.height * scale)
        const canvas = document.createElement("canvas")
        canvas.width = w
        canvas.height = h
        const ctx = canvas.getContext("2d")
        if (!ctx) return file
        ctx.drawImage(bitmap, 0, 0, w, h)
        bitmap.close?.()
        const blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", quality))
        if (!blob) return file
        return !isMetaSafe || blob.size < file.size ? blob : file
    } catch {
        return file
    }
}

const fetchHodNames = async (hodIds) => {
    const map = new Map()
    const ids = Array.from(new Set(hodIds.filter(Boolean)))
    if (ids.length === 0) return map
    const { data, error } = await supabase.from("users2").select("emp_id, full_name").in("emp_id", ids)
    if (error) {
        console.warn("Unable to resolve HOD names:", error.message)
        return map
    }
    ;(data || []).forEach((r) => map.set(String(r.emp_id), r.full_name))
    return map
}

const applyDateRange = (query, range = {}) => {
    let q = query
    if (range.from && ISO_DATE.test(range.from)) q = q.gte("date", range.from)
    if (range.to && ISO_DATE.test(range.to)) q = q.lte("date", range.to)
    return q
}

const housekeepingFines = (columns, options) =>
    supabase.from("safety_fines").select(columns, options).eq("fine_type", HOUSEKEEPING_FINE_TYPE)

const attachEmployees = async (rows) => {
    const empIds = Array.from(new Set(rows.map((r) => r.emp_id).filter(Boolean)))
    const empMap = new Map()
    for (let i = 0; i < empIds.length; i += 200) {
        const { data, error } = await supabase
            .from("users2")
            .select("emp_id, full_name, department, designation")
            .in("emp_id", empIds.slice(i, i + 200))
        if (error) console.warn("Unable to resolve employee names for fines:", error.message)
        ;(data || []).forEach((e) => empMap.set(String(e.emp_id), e))
    }
    return rows.map((r) => ({ ...r, employee: r.emp_id ? empMap.get(String(r.emp_id)) || null : null }))
}

export const HousekeepingFineService = {
    async searchEmployees(rawTerm) {
        const term = sanitizeSearchTerm(rawTerm)
        if (term.length < FINE_LIMITS.SEARCH_MIN_CHARS) return []

        const pattern = `"%${term}%"`
        const [exactRes, partialRes] = await Promise.all([
            supabase.from("users2").select(EMPLOYEE_COLUMNS).eq("emp_id", term).limit(1),
            supabase
                .from("users2")
                .select(EMPLOYEE_COLUMNS)
                .or(`emp_id.ilike.${pattern},full_name.ilike.${pattern},phone_number.ilike.${pattern}`)
                .limit(FINE_LIMITS.SEARCH_LIMIT * 4),
        ])
        if (partialRes.error && exactRes.error) {
            console.error("Employee search failed:", partialRes.error)
            throw new Error("Employee search failed. Please try again.")
        }

        const seen = new Set()
        const merged = [...(exactRes.data || []), ...(partialRes.data || [])].filter((r) => {
            const id = String(r.emp_id)
            if (seen.has(id)) return false
            seen.add(id)
            return true
        })

        const t = term.toLowerCase()
        const rank = (r) => {
            const id = String(r.emp_id).toLowerCase()
            const name = (r.full_name || "").toLowerCase()
            const phone = (r.phone_number || "").replace(/\D/g, "")
            if (id === t) return 0
            if (id.startsWith(t)) return 1
            if (name.startsWith(t) || name.split(/\s+/).some((w) => w.startsWith(t))) return 2
            if (phone && phone.endsWith(t.replace(/\D/g, "")) && /\d{4,}/.test(t)) return 3
            if (id.includes(t)) return 4
            if (name.includes(t)) return 5
            return 6
        }
        const rows = merged
            .sort((a, b) => {
                const d = rank(a) - rank(b)
                if (d !== 0) return d
                const an = Number(a.emp_id)
                const bn = Number(b.emp_id)
                if (Number.isFinite(an) && Number.isFinite(bn) && an !== bn) return an - bn
                return (a.full_name || "").localeCompare(b.full_name || "")
            })
            .slice(0, FINE_LIMITS.SEARCH_LIMIT)
        const hodMap = await fetchHodNames(rows.map((r) => r.hod_id || ""))
        return rows.map((r) => ({
            ...r,
            emp_id: String(r.emp_id),
            hod_name: r.hod_id ? hodMap.get(String(r.hod_id)) || null : null,
        }))
    },

    async getFinesForExport(range = {}) {
        const rows = []
        let truncated = false
        for (let offset = 0; ; offset += FINE_LIMITS.BATCH_SIZE) {
            const { data, error } = await applyDateRange(housekeepingFines(FINE_COLUMNS), range)
                .order("date", { ascending: false, nullsFirst: false })
                .order("created_at", { ascending: false })
                .range(offset, offset + FINE_LIMITS.BATCH_SIZE - 1)
            if (error) {
                console.error("Export fetch failed:", error)
                throw new Error("Could not load fines.")
            }
            const batch = data || []
            rows.push(...batch)
            if (batch.length < FINE_LIMITS.BATCH_SIZE) break
            if (rows.length >= FINE_LIMITS.EXPORT_MAX) {
                truncated = true
                break
            }
        }
        return { fines: await attachEmployees(rows.slice(0, FINE_LIMITS.EXPORT_MAX)), truncated }
    },

    /** One entry per employee: latest fine + count & total in the range. */
    async getGroupedFines(range = {}) {
        const { fines, truncated } = await this.getFinesForExport(range)
        const map = new Map()
        for (const f of fines) {
            const key = f.emp_id ? String(f.emp_id) : `__none_${f.id}`
            const amt = Number(f.fine_amount)
            const g = map.get(key)
            if (!g) {
                map.set(key, { emp_id: f.emp_id, employee: f.employee, latest: f, count: 1, totalAmount: Number.isFinite(amt) ? amt : 0 })
                continue
            }
            g.count += 1
            if (Number.isFinite(amt)) g.totalAmount += amt
            if (f.created_at > g.latest.created_at || (f.created_at === g.latest.created_at && f.id > g.latest.id)) g.latest = f
        }
        const groups = Array.from(map.values()).sort((a, b) =>
            a.latest.created_at === b.latest.created_at ? b.latest.id - a.latest.id : a.latest.created_at < b.latest.created_at ? 1 : -1
        )
        return { groups, truncated }
    },

    async getCurrentMonthCounts() {
        const counts = new Map()
        const range = { from: monthStartIST(), to: todayIST() }
        for (let offset = 0; offset < FINE_LIMITS.EXPORT_MAX; offset += FINE_LIMITS.BATCH_SIZE) {
            const { data, error } = await applyDateRange(housekeepingFines("emp_id"), range)
                .order("id", { ascending: true })
                .range(offset, offset + FINE_LIMITS.BATCH_SIZE - 1)
            if (error) {
                console.warn("Monthly fine counts failed:", error.message)
                return counts
            }
            ;(data || []).forEach((r) => {
                if (r.emp_id) counts.set(String(r.emp_id), (counts.get(String(r.emp_id)) || 0) + 1)
            })
            if (!data || data.length < FINE_LIMITS.BATCH_SIZE) break
        }
        return counts
    },

    async getEmployeeFineHistory(empId) {
        const id = String(empId || "").trim()
        if (!id) throw new Error("Employee ID is required.")

        const [empRes, finesRes] = await Promise.all([
            supabase.from("users2").select(EMPLOYEE_COLUMNS).eq("emp_id", id).maybeSingle(),
            housekeepingFines(FINE_COLUMNS, { count: "exact" })
                .eq("emp_id", id)
                .order("created_at", { ascending: false })
                .limit(FINE_LIMITS.HISTORY_LIMIT),
        ])
        if (empRes.error) throw new Error("Could not load employee details.")
        if (finesRes.error) throw new Error("Could not load fine history.")

        let employee = null
        if (empRes.data) {
            const e = empRes.data
            const hodMap = await fetchHodNames(e.hod_id ? [String(e.hod_id)] : [])
            employee = { ...e, emp_id: String(e.emp_id), hod_name: e.hod_id ? hodMap.get(String(e.hod_id)) || null : null }
        }
        const empInfo = employee
            ? { emp_id: employee.emp_id, full_name: employee.full_name, department: employee.department, designation: employee.designation }
            : null
        const fines = (finesRes.data || []).map((r) => ({ ...r, employee: empInfo }))

        let totalAmount = 0
        const { data: amounts } = await housekeepingFines("fine_amount").eq("emp_id", id)
        ;(amounts || []).forEach((r) => {
            const n = Number(r.fine_amount)
            if (Number.isFinite(n)) totalAmount += n
        })

        return { employee, fines, totalCount: finesRes.count ?? fines.length, totalAmount }
    },

    async uploadFineImage(rawFile, empId) {
        const file = await normalizeFineImage(rawFile)
        const blob = await compressImage(file)
        const isJpeg = blob !== file || /jpe?g/i.test(file.type)
        const isPng = !isJpeg && /png/i.test(file.type)
        if (!isJpeg && !isPng) throw new Error("This image format could not be converted. Please use a JPG or PNG photo.")
        const ext = isJpeg ? "jpg" : "png"
        const safeEmp = String(empId).replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 30)
        const rand = typeof crypto !== "undefined" && "randomUUID" in crypto
            ? crypto.randomUUID()
            : `${Date.now()}_${Math.random().toString(36).slice(2, 10)}`
        const path = `${FINE_FOLDER}/${safeEmp}/${Date.now()}_${rand}.${ext}`

        const { error } = await supabase.storage.from(FINE_BUCKET).upload(path, blob, {
            cacheControl: "3600",
            upsert: false,
            contentType: isJpeg ? "image/jpeg" : file.type,
        })
        if (error) {
            console.error("Fine image upload failed:", error)
            throw new Error(`Image upload failed: ${error.message}`)
        }
        const { data } = supabase.storage.from(FINE_BUCKET).getPublicUrl(path)
        return { url: data.publicUrl, path }
    },

    /** Upload image, then insert the row with fine_type = 'housekeeping'. Rolls back the image if the insert fails. */
    async createFine({ emp_id, amount, area, reason, image }) {
        const empId = String(emp_id || "").trim()
        if (!empId) throw new Error("Employee is required.")

        const amt = validateFineAmount(amount)
        if (amt.error || !amt.value) throw new Error(amt.error || "Invalid amount.")

        const cleanArea = String(area || "").trim()
        if (cleanArea.length < FINE_LIMITS.MIN_AREA_LENGTH) throw new Error("Please enter the area.")
        if (cleanArea.length > FINE_LIMITS.MAX_AREA_LENGTH) throw new Error(`Area cannot exceed ${FINE_LIMITS.MAX_AREA_LENGTH} characters.`)

        const cleanReason = String(reason || "").trim()
        if (cleanReason.length < FINE_LIMITS.MIN_REASON_LENGTH) throw new Error("Please provide a reason for the fine.")
        if (cleanReason.length > FINE_LIMITS.MAX_REASON_LENGTH) throw new Error(`Reason cannot exceed ${FINE_LIMITS.MAX_REASON_LENGTH} characters.`)

        const imgErr = validateFineImage(image)
        if (imgErr) throw new Error(imgErr)

        const { data: empRow, error: empErr } = await supabase
            .from("users2")
            .select("emp_id, full_name, department, designation, is_active")
            .eq("emp_id", empId)
            .maybeSingle()
        if (empErr) throw new Error("Could not verify employee. Please try again.")
        if (!empRow) throw new Error("Employee record not found.")
        if (empRow.is_active === false) {
            throw new Error(`${empRow.full_name || "This employee"} is inactive. Fines cannot be marked for inactive employees.`)
        }
        const { is_active: _active, ...emp } = empRow

        const { url, path } = await this.uploadFineImage(image, empId)

        const { data, error } = await supabase
            .from("safety_fines")
            .insert({
                emp_id: empId,
                fine_amount: amt.value,
                reason: cleanReason,
                area: cleanArea,
                picture: url,
                date: todayIST(),
                fine_type: HOUSEKEEPING_FINE_TYPE,
            })
            .select(FINE_COLUMNS)
            .single()

        if (error || !data) {
            console.error("Fine insert failed:", error)
            await supabase.storage.from(FINE_BUCKET).remove([path]).catch(() => undefined)
            throw new Error(error?.message ? `Could not save fine: ${error.message}` : "Could not save fine.")
        }
        return { ...data, employee: emp }
    },

    /** Never throws: the fine is already saved, so a messaging failure is reported, not fatal. */
    async sendFineWhatsApp(fineId) {
        try {
            const { data, error } = await supabase.functions.invoke(FINE_WHATSAPP_FUNCTION, { body: { fine_id: fineId } })
            if (error) {
                let msg = error.message
                try {
                    const body = await error.context?.json?.()
                    if (body?.error) msg = body.error
                } catch {
                    /* ignore body parse errors */
                }
                console.warn("WhatsApp notification failed:", msg)
                return { sent: false, error: msg }
            }
            return data?.success ? { sent: true } : { sent: false, error: data?.error || "Unknown response" }
        } catch (err) {
            console.warn("WhatsApp notification exception:", err)
            return { sent: false, error: err?.message || "Network error" }
        }
    },
}
