import jsPDF from "jspdf"
import autoTable from "jspdf-autotable"
import { formatISTDate, formatISTDateTime } from "./observations"

// jsPDF's built-in Helvetica has no "₹" glyph, so PDFs use "Rs."
const safe = (v) =>
    String(v ?? "")
        .replace(/₹/g, "Rs.")
        .replace(/[^\x20-\x7E -ÿ\n]/g, "")
        .trim()

const rs = (n) => `Rs. ${Number(n || 0).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`

const describeRange = (r) => {
    if (r.from && r.to) return `${formatISTDate(r.from)} to ${formatISTDate(r.to)}`
    if (r.from) return `From ${formatISTDate(r.from)}`
    if (r.to) return `Up to ${formatISTDate(r.to)}`
    return "All dates"
}

export function exportHousekeepingFinesPDF(fines, range = {}, { truncated = false } = {}) {
    const pdf = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" })
    const W = pdf.internal.pageSize.getWidth()
    const M = 12
    const total = fines.reduce((s, f) => s + (Number.isFinite(Number(f.fine_amount)) ? Number(f.fine_amount) : 0), 0)
    const employees = new Set(fines.map((f) => f.emp_id)).size

    pdf.setFillColor(185, 28, 28)
    pdf.rect(0, 0, W, 20, "F")
    pdf.setTextColor(255, 255, 255)
    pdf.setFont("helvetica", "bold")
    pdf.setFontSize(15)
    pdf.text("Housekeeping Fine Report", M, 12.5)
    pdf.setFont("helvetica", "normal")
    pdf.setFontSize(9)
    pdf.text(`Generated: ${safe(formatISTDateTime(new Date()))}`, W - M, 12.5, { align: "right" })

    pdf.setTextColor(30, 41, 59)
    pdf.setFont("helvetica", "bold")
    pdf.setFontSize(10)
    pdf.text(`Period: ${safe(describeRange(range))}`, M, 28)
    pdf.setFont("helvetica", "normal")
    pdf.text(`Fines: ${fines.length}    Employees: ${employees}    Total: ${rs(total)}`, M, 34)

    if (truncated) {
        pdf.setFont("helvetica", "italic")
        pdf.setFontSize(8)
        pdf.setTextColor(180, 83, 9)
        pdf.text(`Note: only the latest ${fines.length} fines are included. Narrow the date range for a complete report.`, M, 39)
    }

    autoTable(pdf, {
        startY: truncated ? 42 : 38,
        margin: { left: M, right: M },
        head: [["#", "Date", "Emp ID", "Employee", "Department", "Area", "Amount", "Reason"]],
        body: fines.map((f, i) => [
            i + 1,
            safe(formatISTDate(f.date || f.created_at)),
            safe(f.emp_id),
            safe(f.employee?.full_name || "Unknown"),
            safe(f.employee?.department || "-"),
            safe(f.area || "-"),
            rs(f.fine_amount),
            safe(f.reason || "-"),
        ]),
        styles: { fontSize: 8.5, cellPadding: 2, textColor: [30, 41, 59], overflow: "linebreak" },
        headStyles: { fillColor: [241, 245, 249], textColor: [51, 65, 85], fontStyle: "bold" },
        columnStyles: { 0: { cellWidth: 10 }, 6: { halign: "right", textColor: [185, 28, 28], fontStyle: "bold" }, 7: { cellWidth: 70 } },
        didDrawPage: () => {
            pdf.setFontSize(8)
            pdf.setTextColor(100, 116, 139)
            pdf.text(`Page ${pdf.getNumberOfPages()}`, W - M, pdf.internal.pageSize.getHeight() - 6, { align: "right" })
        },
    })

    const stamp = new Date().toISOString().slice(0, 10)
    pdf.save(`Housekeeping_Fines_${range.from || "all"}${range.to ? `_to_${range.to}` : ""}_${stamp}.pdf`)
}
