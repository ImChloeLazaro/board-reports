"use server"

import prisma from "@/lib/db"
import { auth } from "@/lib/auth"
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
    throw new Error("You do not have permission to upload transactions")
  }
  return { session, roleName }
}

// Import parsed transaction rows, replacing any existing rows for the same
// reporting month(s) so re-uploading a month is idempotent.
export async function replaceAccountTransactions(rows) {
  const { session, roleName } = await assertCanEdit()
  if (!rows?.length) throw new Error("No transactions to import")

  const data = rows
    .filter((r) => r.reportingMonth && r.account && r.contact != null)
    .map((r) => ({
      reportingMonth: r.reportingMonth,
      year: r.year,
      month: r.month,
      date: r.date ? new Date(r.date) : null,
      account: String(r.account).trim(),
      source: r.source ? String(r.source).trim() : null,
      contact: String(r.contact).trim() || "(no contact)",
      description: r.description ? String(r.description).trim() : null,
      reference: r.reference ? String(r.reference).trim() : null,
      currency: r.currency ? String(r.currency).trim() : null,
      debit: r.debit == null ? null : Number(r.debit) || 0,
      credit: r.credit == null ? null : Number(r.credit) || 0,
      net: Number(r.net) || 0,
      principal: (r.principal ? String(r.principal).trim() : "") || "UNASSIGNED",
    }))

  if (!data.length) throw new Error("No valid transaction rows found")

  const months = [...new Set(data.map((r) => r.reportingMonth))]

  await prisma.$transaction([
    prisma.accountTransaction.deleteMany({ where: { reportingMonth: { in: months } } }),
    prisma.accountTransaction.createMany({ data }),
  ])

  recordAudit({
    action: AuditAction.UPLOAD,
    entityType: "AccountTransaction",
    entityId: months.join(", "),
    summary: `Imported ${data.length} account transaction(s) for ${months.join(", ")}`,
    metadata: { count: data.length, months },
    actor: actorFrom(session.user, roleName),
  })

  return { count: data.length, months }
}
