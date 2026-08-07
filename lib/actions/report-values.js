"use server"

import prisma from "@/lib/db"
import { auth } from "@/lib/auth"
import { recordAudit, actorFrom, AuditAction } from "@/lib/audit"

// Update (or create) a single month value for a report row. Generic across
// report types — it edits a ReportValue by its (rowId, columnName) unique key,
// so P&L / Budget / Forecast all use it. Principals and read-only users cannot
// edit. Throws on failure so the client mutation's onError can surface it.
export async function updateReportValue({ rowId, columnName, amount }) {
  const session = await auth()
  if (!session?.user?.id) throw new Error("Not authenticated")

  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    include: { role: true },
  })
  const roleName = user?.role?.name
  if (!roleName || roleName === "principal" || roleName === "read-only") {
    throw new Error("You do not have permission to edit values")
  }

  if (!rowId || !columnName) throw new Error("Missing rowId or columnName")
  const num = Number(amount)
  if (Number.isNaN(num)) throw new Error("Amount must be a number")

  const existing = await prisma.reportValue.findUnique({
    where: { rowId_columnName: { rowId, columnName } },
    select: { amount: true },
  })

  const value = await prisma.reportValue.upsert({
    where: { rowId_columnName: { rowId, columnName } },
    update: { amount: num },
    create: { rowId, columnName, amount: num },
  })

  recordAudit({
    action: AuditAction.UPDATE,
    entityType: "ReportValue",
    entityId: `${rowId}:${columnName}`,
    summary: `Edited ${columnName} value`,
    changes: { amount: { from: existing ? Number(existing.amount) : null, to: num } },
    actor: actorFrom(session.user, roleName),
  })

  return { rowId, columnName, amount: Number(value.amount) }
}
