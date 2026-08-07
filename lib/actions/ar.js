"use server"

import prisma from "@/lib/db"
import { auth } from "@/lib/auth"
import { recordAudit, actorFrom, AuditAction } from "@/lib/audit"

async function assertCanEdit(session) {
  if (!session?.user?.id) throw new Error("Not authenticated")
  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    include: { role: true },
  })
  const roleName = user?.role?.name
  if (!roleName || roleName === "principal" || roleName === "read-only") {
    throw new Error("Insufficient permissions")
  }
}

const AR_BUCKETS = ["Current", "< 1 Month", "1 Month", "2 Months", "3 Months", "Older", "Total"]

function arItemToValues(item) {
  return [
    { columnName: "Current", amount: item.current ?? 0 },
    { columnName: "< 1 Month", amount: item.less1Month ?? 0 },
    { columnName: "1 Month", amount: item.month1 ?? 0 },
    { columnName: "2 Months", amount: item.month2 ?? 0 },
    { columnName: "3 Months", amount: item.month3 ?? 0 },
    { columnName: "Older", amount: item.older ?? 0 },
    { columnName: "Total", amount: item.total ?? 0 },
  ]
}

function valuesToArItem(values) {
  const map = Object.fromEntries(values.map((v) => [v.columnName, Number(v.amount)]))
  return {
    contact: "",
    current: map["Current"] ?? 0,
    less1Month: map["< 1 Month"] ?? 0,
    month1: map["1 Month"] ?? 0,
    month2: map["2 Months"] ?? 0,
    month3: map["3 Months"] ?? 0,
    older: map["Older"] ?? 0,
    total: map["Total"] ?? 0,
  }
}

export async function saveAgedReceivableReport(data) {
  const session = await auth()
  await assertCanEdit(session)

  const { items, fileName, fileUrl, reportingMonth } = data

  if (!items?.length) throw new Error("No items to save")
  if (!reportingMonth) throw new Error("reportingMonth is required")

  const report = await prisma.report.create({
    data: {
      type: "AGED_RECEIVABLE",
      companyName: fileName?.replace(/\.\w+$/, "") || null,
      reportingMonth,
      status: "OPEN",
      preparerId: session.user.id,
      rows: {
        create: items.map((item) => ({
          rowName: item.contact,
          values: {
            create: arItemToValues(item),
          },
        })),
      },
    },
    include: {
      rows: {
        include: {
          values: true,
        },
      },
      preparer: true,
      reviewer: true,
      approver: true,
    },
  })

  recordAudit({
    action: AuditAction.UPLOAD,
    entityType: "Report",
    entityId: report.id,
    summary: `Uploaded AGED_RECEIVABLE for ${reportingMonth} — ${report.rows.length} row(s)`,
    metadata: { reportType: "AGED_RECEIVABLE", reportingMonth, fileName: fileName || null, rows: report.rows.length },
    actor: actorFrom(session.user),
  })

  return {
    reportId: report.id,
    itemCount: report.rows.length,
    items: report.rows.map((row) => ({
      id: row.id,
      contact: row.rowName,
      ...valuesToArItem(row.values),
    })),
    fileName,
    fileUrl,
    reportingMonth: report.reportingMonth,
    status: report.status,
    preparer: report.preparer?.name || report.preparer?.email || null,
    reviewer: report.reviewer?.name || report.reviewer?.email || null,
    approver: report.approver?.name || report.approver?.email || null,
  }
}

export async function updateReportStatus(reportId, newStatus) {
  const session = await auth()
  await assertCanEdit(session)

  const report = await prisma.report.findUnique({
    where: { id: reportId },
    include: { preparer: true, reviewer: true, approver: true },
  })

  if (!report) throw new Error("Report not found")

  const validTransitions = {
    OPEN: ["FOR_REVIEW"],
    FOR_REVIEW: ["APPROVED", "REJECTED"],
    APPROVED: ["CLOSED", "OPEN"],
    REJECTED: ["OPEN"],
    CLOSED: ["OPEN"],
  }

  const allowed = validTransitions[report.status]
  if (!allowed?.includes(newStatus)) {
    throw new Error(`Cannot transition from ${report.status} to ${newStatus}`)
  }

  if (newStatus === "FOR_REVIEW" && report.preparerId !== session.user.id) {
    throw new Error("Only the preparer can submit for review")
  }

  if ((newStatus === "APPROVED" || newStatus === "REJECTED") && report.preparerId === session.user.id) {
    throw new Error("The preparer cannot approve or reject their own report")
  }

  const extraData = {}
  if (newStatus === "APPROVED" || newStatus === "REJECTED") extraData.reviewerId = session.user.id
  if (newStatus === "CLOSED") extraData.approverId = session.user.id

  const updated = await prisma.report.update({
    where: { id: reportId },
    data: { status: newStatus, ...extraData },
    include: { preparer: true, reviewer: true, approver: true },
  })

  recordAudit({
    action: AuditAction.STATUS_CHANGE,
    entityType: "Report",
    entityId: reportId,
    summary: `${report.type} ${report.reportingMonth ?? ""} status ${report.status} → ${newStatus}`.trim(),
    changes: { status: { from: report.status, to: newStatus } },
    metadata: { reportType: report.type, reportingMonth: report.reportingMonth },
    actor: actorFrom(session.user),
  })

  return {
    reportId: updated.id,
    status: updated.status,
    preparer: updated.preparer?.name || updated.preparer?.email || null,
    reviewer: updated.reviewer?.name || updated.reviewer?.email || null,
    approver: updated.approver?.name || updated.approver?.email || null,
    reportingMonth: updated.reportingMonth,
  }
}

export async function deleteReportItems(itemIds) {
  const session = await auth()
  await assertCanEdit(session)
  if (!itemIds?.length) throw new Error("No items specified")

  const rows = await prisma.reportRow.findMany({
    where: { id: { in: itemIds } },
    include: { report: { select: { preparerId: true } } },
  })

  if (rows.some((row) => row.report.preparerId !== session.user.id)) {
    throw new Error("You can only delete items from your own reports")
  }

  await prisma.reportRow.deleteMany({
    where: { id: { in: itemIds } },
  })

  return { deletedCount: itemIds.length }
}
