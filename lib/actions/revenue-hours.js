"use server"

import prisma from "@/lib/db"
import { auth } from "@/lib/auth"
import { fetchRevenueApiRows } from "@/lib/data/revenue-hours-api"
import { recordAudit, actorFrom, AuditAction } from "@/lib/audit"

async function assertCanEdit() {
  const session = await auth()
  if (!session?.user?.id) throw new Error("Not authenticated")
  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    include: { role: true },
  })
  const roleName = user?.role?.name
  if (!roleName || roleName === "principal" || roleName === "read-only") {
    throw new Error("You do not have permission to upload Revenue & Hours")
  }
  return { session, roleName }
}

// Import parsed Revenue & Hours rows, replacing existing rows for the same
// reporting month(s) so re-uploading a month is idempotent.
export async function replaceRevenueHours(rows, { audit = true } = {}) {
  const { session, roleName } = await assertCanEdit()
  if (!rows?.length) throw new Error("No rows to import")

  const data = rows
    .filter((r) => r.reportingMonth && r.businessStream)
    .map((r) => ({
      reportingMonth: r.reportingMonth,
      fiscalYear: r.fiscalYear ? String(r.fiscalYear).trim() : null,
      principal: (r.principal ? String(r.principal).trim() : "") || "UNASSIGNED",
      businessStream: String(r.businessStream).trim(),
      actualHrs: r.actualHrs == null ? null : Number(r.actualHrs),
      billableHrs: r.billableHrs == null ? null : Number(r.billableHrs),
      revenue: r.revenue == null ? null : Number(r.revenue),
    }))

  if (!data.length) throw new Error("No valid rows found")

  const months = [...new Set(data.map((r) => r.reportingMonth))]
  await prisma.$transaction([
    prisma.revenueHour.deleteMany({ where: { reportingMonth: { in: months } } }),
    prisma.revenueHour.createMany({ data }),
  ])

  if (audit) {
    recordAudit({
      action: AuditAction.UPLOAD,
      entityType: "RevenueHour",
      entityId: months.join(", "),
      summary: `Imported ${data.length} Revenue & Hours row(s) for ${months.join(", ")}`,
      metadata: { count: data.length, months },
      actor: actorFrom(session.user, roleName),
    })
  }

  return { count: data.length, months }
}

// Pull the Revenue & Hours feed from the mock Revenue API and import it into the
// DB (same idempotent replace as a file upload) — a one-click alternative to
// manual uploads. `month` scopes to a single month; null syncs the whole feed.
export async function syncRevenueHoursFromApi(month = null) {
  const { session, roleName } = await assertCanEdit()
  const rows = await fetchRevenueApiRows(month)
  if (!rows.length) {
    throw new Error(
      month
        ? `The Revenue API returned no data for ${month}.`
        : "The Revenue API returned no data — is the mock server running (npm run mock-api)?",
    )
  }
  // Skip the inner UPLOAD log — this is a SYNC, logged once below.
  const result = await replaceRevenueHours(rows, { audit: false })
  recordAudit({
    action: AuditAction.SYNC,
    entityType: "RevenueHour",
    entityId: result.months.join(", "),
    summary: `Synced ${result.count} Revenue & Hours row(s) from the Revenue API for ${result.months.join(", ")}`,
    metadata: { count: result.count, months: result.months, source: "revenue-api" },
    actor: actorFrom(session.user, roleName),
  })
  return result
}
