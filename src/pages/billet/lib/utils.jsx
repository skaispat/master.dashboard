// Utility function to conditionally join class names
export function cn(...inputs) {
  return inputs.filter(Boolean).join(" ")
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]

// ISO timestamp -> "01 Dec, 14:05"
export function formatDateTime(iso) {
  if (!iso) return ""
  const d = new Date(iso)
  if (isNaN(d.getTime())) return ""
  const pad = (n) => String(n).padStart(2, "0")
  return `${pad(d.getDate())} ${MONTHS[d.getMonth()]}, ${pad(d.getHours())}:${pad(d.getMinutes())}`
}

// ISO timestamp -> "14:05"
export function formatTime(iso) {
  if (!iso) return ""
  const d = new Date(iso)
  if (isNaN(d.getTime())) return ""
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`
}

// Production day "2026-12-01" -> "01 Dec 2026"
export function formatShiftDate(shiftDate) {
  if (!shiftDate) return ""
  const [year, month, day] = shiftDate.split("-")
  return `${day} ${MONTHS[Number(month) - 1]} ${year}`
}

// Production day "2026-12-01" -> "01 Dec"
export function formatShiftDateShort(shiftDate) {
  if (!shiftDate) return ""
  const [, month, day] = shiftDate.split("-")
  return `${day} ${MONTHS[Number(month) - 1]}`
}

// Legacy helper kept for pages using in-memory sample data
export function formatDate(dateString) {
  const date = new Date(dateString)
  return new Intl.DateTimeFormat("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date)
}
