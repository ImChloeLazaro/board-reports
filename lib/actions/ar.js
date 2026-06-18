"use server"

import prisma from "@/lib/db"
import { auth } from "@/lib/auth"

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

export async function saveAgedReceivableReport(data) {
  const session = await auth()
  await assertCanEdit(session)

  const { items, fileName, fileUrl, reportingMonth } = data

  if (!items?.length) throw new Error("No items to save")
  if (!reportingMonth) throw new Error("reportingMonth is required")

  const report = await prisma.agedReceivableReport.create({
    data: {
      companyName: fileName?.replace(/\.\w+$/, "") || null,
      reportingMonth,
      status: "OPEN",
      preparerId: session.user.id,
      items: {
        create: items.map((item) => ({
          contact: item.contact,
          current: item.current ?? 0,
          less1Month: item.less1Month ?? 0,
          month1: item.month1 ?? 0,
          month2: item.month2 ?? 0,
          month3: item.month3 ?? 0,
          older: item.older ?? 0,
          total: item.total ?? 0,
        })),
      },
    },
    include: { items: true, preparer: true, reviewer: true, approver: true },
  })

  return {
    reportId: report.id,
    itemCount: report.items.length,
    items: report.items.map((item) => ({
      id: item.id,
      contact: item.contact,
      current: Number(item.current),
      less1Month: Number(item.less1Month),
      month1: Number(item.month1),
      month2: Number(item.month2),
      month3: Number(item.month3),
      older: Number(item.older),
      total: Number(item.total),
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

  const report = await prisma.agedReceivableReport.findUnique({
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

  const updated = await prisma.agedReceivableReport.update({
    where: { id: reportId },
    data: { status: newStatus, ...extraData },
    include: { preparer: true, reviewer: true, approver: true },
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

  const items = await prisma.agedReceivableItem.findMany({
    where: { id: { in: itemIds } },
    include: { report: { select: { preparerId: true } } },
  })

  if (items.some((item) => item.report.preparerId !== session.user.id)) {
    throw new Error("You can only delete items from your own reports")
  }

  await prisma.agedReceivableItem.deleteMany({
    where: { id: { in: itemIds } },
  })

  return { deletedCount: itemIds.length }
}
