"use server"

import prisma from "@/lib/db"
import { auth } from "@/lib/auth"

// All uploaded reports, grouped by reporting month (newest month first).
// `companyName` holds the uploaded file name (see lib/data/pl.js), so it is
// surfaced here as the file identifier for each report.
export async function getUploadedReportsByMonth() {
  const session = await auth()
  if (!session) return { error: "Not authenticated" }

  const reports = await prisma.report.findMany({
    where: { reportingMonth: { not: null } },
    select: {
      id: true,
      type: true,
      companyName: true,
      reportingMonth: true,
      reportBy: true,
      status: true,
      createdAt: true,
      preparer: { select: { name: true, email: true } },
    },
    orderBy: [{ reportingMonth: "desc" }, { createdAt: "desc" }],
  })

  // Group into { month, reports[] } preserving the desc month ordering.
  const groups = new Map()
  for (const r of reports) {
    if (!groups.has(r.reportingMonth)) groups.set(r.reportingMonth, [])
    groups.get(r.reportingMonth).push({
      id: r.id,
      type: r.type,
      companyName: r.companyName,
      reportBy: r.reportBy,
      status: r.status,
      preparer: r.preparer?.name || r.preparer?.email || null,
      createdAt: r.createdAt.toISOString(),
    })
  }

  return {
    months: [...groups.entries()].map(([month, items]) => ({
      month,
      reports: items,
    })),
    total: reports.length,
  }
}

// Delete a whole report (rows and values cascade via the schema's onDelete).
// Principals are view-only and cannot delete.
export async function deleteReport(reportId) {
  const session = await auth()
  if (!session) return { error: "Not authenticated" }
  if (!reportId) return { error: "Missing report id" }

  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { role: { select: { name: true } } },
  })
  if (user?.role?.name === "principal") {
    return { error: "You do not have permission to delete reports" }
  }

  try {
    await prisma.report.delete({ where: { id: reportId } })
    return { success: true }
  } catch {
    return { error: "Report not found or already deleted" }
  }
}
