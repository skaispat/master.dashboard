import jsPDF from "jspdf"
import html2canvas from "html2canvas"
import { formatISTDate, formatISTDateTime, isBoilerplateRemark } from "./observations"

const escapeHtml = (value) =>
    String(value ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;")

const urlToBase64 = async (url) => {
    if (!url || url.startsWith("data:")) return url
    try {
        const res = await fetch(url, { mode: "cors" })
        const blob = await res.blob()
        return new Promise((resolve) => {
            const reader = new FileReader()
            reader.onloadend = () => resolve(reader.result)
            reader.onerror = () => resolve(url)
            reader.readAsDataURL(blob)
        })
    } catch {
        return url
    }
}

export async function exportObservationReportPDF({
    obs,
    problemText,
    solutionRemarks,
    assignerName,
    assigneeName,
    deptName,
    areaName,
    priority,
    dueDate,
    completedDate,
    beforePhotos = [],
    afterPhotos = [],
    correctiveActions = [],
    approvalRemarks,
    approverName,
}) {
    const cleanDept = (deptName || "Department").replace(/[\\/:*?"<>|]/g, "").trim()
    const cleanArea = (areaName || "").replace(/[\\/:*?"<>|]/g, "").trim()
    const dateOnly = formatISTDate(completedDate || obs.completed_at || obs.created_at || new Date().toISOString())
        .replace(/[\\/:*?"<>|]/g, "")
        .trim()
    const reportDocTitle = cleanArea ? `${cleanDept} - ${cleanArea} - ${dateOnly}` : `${cleanDept} - ${dateOnly}`
    const nowIST = formatISTDateTime(new Date().toISOString())

    const getGenuineRemark = (...candidates) => {
        for (const c of candidates) {
            if (c && !isBoilerplateRemark(c)) return String(c).trim()
        }
        return null
    }

    const finalApprovalRemarks = getGenuineRemark(
        approvalRemarks,
        correctiveActions.length > 0 ? correctiveActions[correctiveActions.length - 1].approver_remarks : null
    )
    const resolvedApproverName = approverName || "Admin"

    const resolvedBeforePhotos = await Promise.all(
        beforePhotos.map(async (p) => ({
            ...p,
            url: await urlToBase64(p.photo_url || p.url || ""),
        }))
    )

    const resolvedAfterPhotos = await Promise.all(
        afterPhotos.map(async (p) => ({
            ...p,
            url: await urlToBase64(p.photo_url || p.url || ""),
        }))
    )

    const resolvedCorrectiveActions = await Promise.all(
        correctiveActions.map(async (ca) => {
            const resPhotos = await Promise.all(
                (ca.photos || []).map(async (p) => ({
                    ...p,
                    url: await urlToBase64(p.photo_url || p.url || ""),
                }))
            )
            return { ...ca, photos: resPhotos }
        })
    )

    const renderPhotoHtml = (photos, label, color) => {
        if (!photos || photos.length === 0) {
            return `<div style="color: #94a3b8; font-size: 11px; font-style: italic; padding: 10px; background: #f8fafc; border-radius: 6px; border: 1px dashed #cbd5e1; text-align: center;">No ${escapeHtml(label.toLowerCase())} photos attached</div>`
        }
        return `
            <div style="display: grid; grid-template-columns: repeat(auto-fill, minmax(140px, 1fr)); gap: 8px; margin-top: 6px;">
                ${photos
                    .map((p) => {
                        const url = p.url || p.photo_url
                        if (!url) return ""
                        return `
                            <div style="position: relative; border: 1px solid #e2e8f0; border-radius: 6px; overflow: hidden; background: #000;">
                                <img src="${escapeHtml(url)}" alt="${escapeHtml(label)} photo" style="width: 100%; height: 130px; object-fit: cover; display: block;" />
                                <span style="position: absolute; bottom: 5px; left: 5px; display: inline-block; background: ${color}; color: #fff; font-family: Arial, Helvetica, sans-serif; font-size: 9px; font-weight: 700; line-height: 11px; padding: 3px 6px 4px 6px; border-radius: 3px; text-transform: uppercase;">
                                    ${escapeHtml(label)}
                                </span>
                            </div>
                        `
                    })
                    .join("")}
            </div>
        `
    }

    const reportBodyHtml = `
        <div style="font-family: Arial, Helvetica, sans-serif; color: #0f172a; background: #ffffff; padding: 20px; line-height: 1.4; width: 780px; box-sizing: border-box;">
            <div style="display: flex; align-items: center; justify-content: space-between; border-bottom: 3px solid #b91c1c; padding-bottom: 10px; margin-bottom: 12px;">
                <div>
                    <div style="font-size: 18px; font-weight: 800; color: #b91c1c; letter-spacing: -0.02em;">SKA ISPAT CHECKLIST</div>
                    <div style="font-size: 11px; color: #64748b; text-transform: uppercase; font-weight: 700; letter-spacing: 0.05em; margin-top: 2px;">
                        Observation &amp; Completion Report
                    </div>
                </div>
                <div style="text-align: right;">
                    <div style="font-size: 14px; font-weight: 800; color: #0f172a; font-family: monospace;">${escapeHtml(obs.observation_number)}</div>
                    <div style="margin-top: 4px;">
                        <span style="display: inline-block; font-family: Arial, Helvetica, sans-serif; font-size: 9px; font-weight: 800; line-height: 11px; padding: 4px 9px 5px 9px; border-radius: 4px; text-transform: uppercase; vertical-align: middle; background: #10b981; color: #fff;">
                            ${obs.status === "COMPLETED" || obs.status === "CLOSED" ? "STATUS: COMPLETED & VERIFIED" : `STATUS: ${escapeHtml((obs.status || "").replace(/_/g, " "))}`}
                        </span>
                    </div>
                    <div style="font-size: 9px; color: #64748b; font-weight: 600; margin-top: 4px;">
                        Report Generated: ${escapeHtml(nowIST)}
                    </div>
                </div>
            </div>

            <div style="display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px 14px; background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 6px; padding: 10px 14px; margin-bottom: 14px;">
                <div>
                    <span style="font-size: 8.5px; text-transform: uppercase; font-weight: 700; color: #64748b;">Department</span>
                    <div style="font-size: 11.5px; font-weight: 700; color: #0f172a; margin-top: 2px;">${escapeHtml(deptName || "N/A")}</div>
                </div>
                <div>
                    <span style="font-size: 8.5px; text-transform: uppercase; font-weight: 700; color: #64748b;">Plant Area</span>
                    <div style="font-size: 11.5px; font-weight: 700; color: #0f172a; margin-top: 2px;">${escapeHtml(areaName || "Site / General")}</div>
                </div>
                <div>
                    <span style="font-size: 8.5px; text-transform: uppercase; font-weight: 700; color: #64748b;">Assigned To</span>
                    <div style="font-size: 11.5px; font-weight: 700; color: #0f172a; margin-top: 2px;">${escapeHtml(assigneeName || "Admin")}</div>
                </div>
                <div>
                    <span style="font-size: 8.5px; text-transform: uppercase; font-weight: 700; color: #64748b;">Created By</span>
                    <div style="font-size: 11.5px; font-weight: 700; color: #0f172a; margin-top: 2px;">${escapeHtml(assignerName || "Admin")}</div>
                </div>
                <div>
                    <span style="font-size: 8.5px; text-transform: uppercase; font-weight: 700; color: #64748b;">Priority</span>
                    <div style="font-size: 11.5px; font-weight: 700; color: ${priority === "HIGH" ? "#dc2626" : priority === "LOW" ? "#16a34a" : "#d97706"}; margin-top: 2px;">${escapeHtml(priority || "MEDIUM")}</div>
                </div>
                <div>
                    <span style="font-size: 8.5px; text-transform: uppercase; font-weight: 700; color: #64748b;">Target Due Date</span>
                    <div style="font-size: 11.5px; font-weight: 700; color: #0f172a; margin-top: 2px;">${escapeHtml(dueDate ? formatISTDate(dueDate) : "—")}</div>
                </div>
                <div>
                    <span style="font-size: 8.5px; text-transform: uppercase; font-weight: 700; color: #64748b;">Created Date</span>
                    <div style="font-size: 11.5px; font-weight: 700; color: #0f172a; margin-top: 2px;">${escapeHtml(formatISTDate(obs.created_at))}</div>
                </div>
                <div>
                    <span style="font-size: 8.5px; text-transform: uppercase; font-weight: 700; color: #64748b;">Completion Date</span>
                    <div style="font-size: 11.5px; font-weight: 700; color: #0f172a; margin-top: 2px;">${escapeHtml(completedDate ? formatISTDate(completedDate) : "—")}</div>
                </div>
            </div>

            <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 14px; margin-bottom: 14px; align-items: start;">
                <div style="border: 1.5px solid #fecdd3; border-radius: 8px; overflow: hidden; background: #ffffff;">
                    <div style="background: #fff1f2; border-bottom: 1.5px solid #fecdd3; padding: 9px 12px; display: flex; align-items: center; justify-content: space-between;">
                        <div style="display: flex; align-items: center; gap: 7px;">
                            <span style="display: inline-block; background: #ef4444; color: #fff; font-family: Arial, Helvetica, sans-serif; font-size: 9px; font-weight: 800; line-height: 11px; padding: 4px 8px 5px 8px; border-radius: 4px; text-transform: uppercase; vertical-align: middle;">BEFORE</span>
                            <strong style="font-size: 12px; line-height: 14px; color: #991b1b;">Initial Observation</strong>
                        </div>
                        <span style="font-size: 10px; line-height: 12px; color: #7f1d1d; font-weight: 600;">${escapeHtml(formatISTDate(obs.created_at))}</span>
                    </div>
                    <div style="padding: 10px 12px;">
                        <div style="font-size: 10px; font-weight: 700; color: #64748b; text-transform: uppercase; margin-bottom: 4px;">Problem Statement (Observation)</div>
                        <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 6px; padding: 8px 10px; font-size: 12px; color: #1e293b; line-height: 1.45; margin-bottom: 10px;">
                            ${escapeHtml(problemText || "No description recorded.")}
                        </div>
                        <div style="font-size: 10px; font-weight: 700; color: #64748b; text-transform: uppercase; margin-bottom: 4px;">Before Photos (${resolvedBeforePhotos.length})</div>
                        ${renderPhotoHtml(resolvedBeforePhotos, "Before", "#ef4444")}
                    </div>
                </div>

                <div style="border: 1.5px solid #a7f3d0; border-radius: 8px; overflow: hidden; background: #ffffff;">
                    <div style="background: #ecfdf5; border-bottom: 1.5px solid #a7f3d0; padding: 9px 12px; display: flex; align-items: center; justify-content: space-between;">
                        <div style="display: flex; align-items: center; gap: 7px;">
                            <span style="display: inline-block; background: #10b981; color: #fff; font-family: Arial, Helvetica, sans-serif; font-size: 9px; font-weight: 800; line-height: 11px; padding: 4px 8px 5px 8px; border-radius: 4px; text-transform: uppercase; vertical-align: middle;">AFTER</span>
                            <strong style="font-size: 12px; line-height: 14px; color: #065f46;">Corrective Action Proof</strong>
                        </div>
                        <span style="font-size: 10px; line-height: 12px; color: #065f46; font-weight: 600;">${escapeHtml(completedDate ? formatISTDate(completedDate) : "Completed")}</span>
                    </div>
                    <div style="padding: 10px 12px;">
                        ${
                            resolvedCorrectiveActions.length > 0
                                ? resolvedCorrectiveActions
                                      .map((ca, idx) => {
                                          const isLatest = idx === resolvedCorrectiveActions.length - 1
                                          const attemptPhotos = ca.photos || []
                                          const currentApproval = getGenuineRemark(
                                              ca.approver_remarks,
                                              isLatest ? finalApprovalRemarks : null
                                          )
                                          const rawUserRemarks = (ca.action_description || "").trim()
                                          const hasDistinctUserRemarks = Boolean(
                                              rawUserRemarks &&
                                                  !isBoilerplateRemark(rawUserRemarks) &&
                                                  rawUserRemarks !== (currentApproval || "").trim()
                                          )
                                          return `
                                              <div style="background: ${isLatest ? "#f0fdf4" : "#f8fafc"}; border: 1px solid ${isLatest ? "#86efac" : "#e2e8f0"}; border-radius: 6px; padding: 8px 10px; margin-bottom: 10px;">
                                                  <div style="display: flex; justify-content: space-between; align-items: center; border-bottom: 1px solid #e2e8f0; padding-bottom: 4px; margin-bottom: 6px;">
                                                      <strong style="font-size: 11px; color: ${isLatest ? "#15803d" : "#0f172a"};">
                                                          Attempt #${ca.attempt_number || idx + 1} ${isLatest ? "(Final Approved Resolution)" : ""}
                                                      </strong>
                                                      <span style="font-size: 9px; color: #64748b;">${escapeHtml(formatISTDateTime(ca.submitted_at))}</span>
                                                  </div>
                                                  ${
                                                      hasDistinctUserRemarks
                                                          ? `<div style="font-size: 9px; font-weight: 700; color: #64748b; text-transform: uppercase; margin-bottom: 2px;">Remarks:</div>
                                                             <div style="background: #ffffff; border: 1px solid #e2e8f0; border-radius: 4px; padding: 6px 8px; font-size: 11px; color: #1e293b; line-height: 1.4; margin-bottom: 6px;">${escapeHtml(rawUserRemarks)}</div>`
                                                          : ""
                                                  }
                                                  <div style="font-size: 9px; font-weight: 700; color: #64748b; text-transform: uppercase; margin-bottom: 2px;">Submitted Photos (${attemptPhotos.length}):</div>
                                                  ${renderPhotoHtml(attemptPhotos, "After", "#10b981")}
                                                  ${
                                                      ca.rework_reason
                                                          ? `<div style="background: #fff1f2; border: 1px solid #fecdd3; border-radius: 4px; padding: 6px 8px; margin-top: 6px;">
                                                                 <div style="font-size: 9px; font-weight: 700; color: #e11d48; text-transform: uppercase;">Rework Reason:</div>
                                                                 <div style="font-size: 11px; color: #881337; font-weight: 500; margin-top: 2px;">"${escapeHtml(ca.rework_reason)}"</div>
                                                             </div>`
                                                          : ""
                                                  }
                                                  ${
                                                      currentApproval
                                                          ? `<div style="background: #ecfdf5; border: 1px solid #a7f3d0; border-radius: 4px; padding: 6px 8px; margin-top: 6px;">
                                                                 <div style="font-size: 9px; font-weight: 700; color: #047857; text-transform: uppercase;">Verification Remarks:</div>
                                                                 <div style="font-size: 11px; color: #065f46; font-weight: 600; margin-top: 2px;">"${escapeHtml(currentApproval)}"</div>
                                                             </div>`
                                                          : ""
                                                  }
                                              </div>
                                          `
                                      })
                                      .join("")
                                : `
                                    ${
                                        solutionRemarks && !isBoilerplateRemark(solutionRemarks)
                                            ? `<div style="font-size: 10px; font-weight: 700; color: #64748b; text-transform: uppercase; margin-bottom: 4px;">Action Remarks</div>
                                               <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 6px; padding: 8px 10px; font-size: 12px; color: #1e293b; line-height: 1.45; margin-bottom: 10px;">${escapeHtml(solutionRemarks)}</div>`
                                            : ""
                                    }
                                    <div style="font-size: 10px; font-weight: 700; color: #64748b; text-transform: uppercase; margin-bottom: 4px;">Evidence Photos (${resolvedAfterPhotos.length})</div>
                                    ${renderPhotoHtml(resolvedAfterPhotos, "After", "#10b981")}
                                `
                        }
                    </div>
                </div>
            </div>

            <div style="border-top: 1px solid #e2e8f0; padding-top: 10px; margin-top: 10px; display: flex; align-items: center; justify-content: space-between; font-size: 10px; color: #475569;">
                <div><span>Report Generated: <strong>${escapeHtml(nowIST)}</strong></span></div>
                <div style="text-align: right;">
                    <span>Verification: <strong style="color: #15803d; text-transform: uppercase;">APPROVED &amp; VERIFIED</strong></span>
                    <span style="margin-left: 8px; color: #64748b;">(By: <strong>${escapeHtml(resolvedApproverName)}</strong>)</span>
                </div>
            </div>
        </div>
    `

    const container = document.createElement("div")
    container.style.position = "fixed"
    container.style.left = "-9999px"
    container.style.top = "0"
    container.style.width = "780px"
    container.style.background = "#ffffff"
    container.style.zIndex = "-9999"
    container.innerHTML = reportBodyHtml
    document.body.appendChild(container)

    try {
        const imgElements = Array.from(container.querySelectorAll("img"))
        await Promise.all(
            imgElements.map(
                (img) =>
                    new Promise((resolve) => {
                        if (img.complete) resolve(true)
                        else {
                            img.onload = () => resolve(true)
                            img.onerror = () => resolve(true)
                        }
                    })
            )
        )

        const canvas = await html2canvas(container, {
            scale: 2,
            useCORS: true,
            allowTaint: true,
            logging: false,
            backgroundColor: "#ffffff",
        })

        const imgData = canvas.toDataURL("image/jpeg", 0.98)
        const pdf = new jsPDF("p", "mm", "a4")
        const pdfWidth = pdf.internal.pageSize.getWidth()
        const pdfHeight = (canvas.height * pdfWidth) / canvas.width
        const pageHeight = pdf.internal.pageSize.getHeight()

        let heightLeft = pdfHeight
        let position = 0

        pdf.addImage(imgData, "JPEG", 0, position, pdfWidth, pdfHeight)
        heightLeft -= pageHeight

        while (heightLeft > 0) {
            position = heightLeft - pdfHeight
            pdf.addPage()
            pdf.addImage(imgData, "JPEG", 0, position, pdfWidth, pdfHeight)
            heightLeft -= pageHeight
        }

        pdf.save(`${reportDocTitle}.pdf`)
    } finally {
        if (document.body.contains(container)) {
            document.body.removeChild(container)
        }
    }
}
