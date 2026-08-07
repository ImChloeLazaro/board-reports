"use server"

import prisma from "@/lib/db"
import { auth } from "@/lib/auth"
import { recordAudit, actorFrom, AuditAction } from "@/lib/audit"

// These three feeds (Revenue & Hours, Subscriptions, Account Transactions)
// store rows in their own tables — not the Report model — so the report drawer
// (lib/actions/uploaded-reports.js) can't surface them. Each dataset here is
// summarised by reporting month (row count + a headline figure) for the
// "Uploaded Files" drawer, with a role-gated per-month delete.

async function requireSession() {
  const session = await auth()
  if (!session?.user?.id) return { error: "Not authenticated" }
  return { session }
}

// The current user's role name, or null.
async function roleOf(userId) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { role: { select: { name: true } } },
  })
  return user?.role?.name ?? null
}

// Principals and read-only users can view but not delete.
function canDeleteRole(roleName) {
  return Boolean(roleName) && roleName !== "principal" && roleName !== "read-only"
}

const num = (v) => (v == null ? 0 : Number(v))

// Shape a Prisma groupBy result into { months: [{ month, count, total }], total }.
function shape(groups, monthKey, sumKey) {
  const months = groups.map((g) => ({
    month: g[monthKey],
    count: typeof g._count === "number" ? g._count : g._count?._all ?? 0,
    total: num(g._sum?.[sumKey]),
  }))
  return { months, total: months.reduce((s, m) => s + m.count, 0) }
}

// ---- Revenue & Hours ----

export async function getRevenueHoursSummary() {
  const { error } = await requireSession()
  if (error) return { error }
  const groups = await prisma.revenueHour.groupBy({
    by: ["reportingMonth"],
    _count: true,
    _sum: { revenue: true },
    orderBy: { reportingMonth: "desc" },
  })
  return shape(groups, "reportingMonth", "revenue")
}

export async function deleteRevenueHoursMonth(month) {
  const { session, error } = await requireSession()
  if (error) return { error }
  if (!month) return { error: "Missing month" }
  const role = await roleOf(session.user.id)
  if (!canDeleteRole(role)) return { error: "You do not have permission to delete data" }
  const { count } = await prisma.revenueHour.deleteMany({ where: { reportingMonth: month } })
  recordAudit({
    action: AuditAction.DELETE,
    entityType: "RevenueHour",
    entityId: month,
    summary: `Deleted ${count} Revenue & Hours row(s) for ${month}`,
    metadata: { count },
    actor: actorFrom(session.user, role),
  })
  return { success: true, count }
}

// ---- Subscriptions ----

export async function getSubscriptionsSummary() {
  const { error } = await requireSession()
  if (error) return { error }
  const groups = await prisma.subscription.groupBy({
    by: ["month"],
    _count: true,
    _sum: { amount: true },
    orderBy: { month: "desc" },
  })
  return shape(groups, "month", "amount")
}

export async function deleteSubscriptionsMonth(month) {
  const { session, error } = await requireSession()
  if (error) return { error }
  if (!month) return { error: "Missing month" }
  const role = await roleOf(session.user.id)
  if (!canDeleteRole(role)) return { error: "You do not have permission to delete data" }
  const { count } = await prisma.subscription.deleteMany({ where: { month } })
  recordAudit({
    action: AuditAction.DELETE,
    entityType: "Subscription",
    entityId: month,
    summary: `Deleted ${count} subscription line(s) for ${month}`,
    metadata: { count },
    actor: actorFrom(session.user, role),
  })
  return { success: true, count }
}

// ---- Account Transactions ----

export async function getAccountTransactionsSummary() {
  const { error } = await requireSession()
  if (error) return { error }
  const groups = await prisma.accountTransaction.groupBy({
    by: ["reportingMonth"],
    _count: true,
    _sum: { net: true },
    orderBy: { reportingMonth: "desc" },
  })
  return shape(groups, "reportingMonth", "net")
}

export async function deleteAccountTransactionsMonth(month) {
  const { session, error } = await requireSession()
  if (error) return { error }
  if (!month) return { error: "Missing month" }
  const role = await roleOf(session.user.id)
  if (!canDeleteRole(role)) return { error: "You do not have permission to delete data" }
  const { count } = await prisma.accountTransaction.deleteMany({ where: { reportingMonth: month } })
  recordAudit({
    action: AuditAction.DELETE,
    entityType: "AccountTransaction",
    entityId: month,
    summary: `Deleted ${count} account transaction(s) for ${month}`,
    metadata: { count },
    actor: actorFrom(session.user, role),
  })
  return { success: true, count }
}

// ---- Stored rows for a single month (read-only upload summary) ----
// Decimals are converted to plain numbers so the payload is client-safe.

export async function getRevenueHoursRows(month) {
  const { error } = await requireSession()
  if (error) return { error }
  if (!month) return { rows: [] }
  const rows = await prisma.revenueHour.findMany({
    where: { reportingMonth: month },
    orderBy: [{ businessStream: "asc" }, { principal: "asc" }],
  })
  return {
    rows: rows.map((r) => ({
      reportingMonth: r.reportingMonth,
      principal: r.principal || "UNASSIGNED",
      businessStream: r.businessStream,
      actualHrs: num(r.actualHrs),
      billableHrs: num(r.billableHrs),
      revenue: num(r.revenue),
    })),
  }
}

export async function getSubscriptionsRows(month) {
  const { error } = await requireSession()
  if (error) return { error }
  if (!month) return { rows: [] }
  const rows = await prisma.subscription.findMany({
    where: { month },
    orderBy: [{ vendor: "asc" }, { area: "asc" }],
  })
  return {
    rows: rows.map((r) => ({
      area: r.area,
      vendor: r.vendor,
      description: r.description,
      frequency: r.frequency,
      plClassification: r.plClassification,
      amount: num(r.amount),
    })),
  }
}

export async function getAccountTransactionsRows(month) {
  const { error } = await requireSession()
  if (error) return { error }
  if (!month) return { rows: [] }
  const rows = await prisma.accountTransaction.findMany({
    where: { reportingMonth: month },
    orderBy: [{ account: "asc" }, { contact: "asc" }],
  })
  return {
    rows: rows.map((r) => ({
      reportingMonth: r.reportingMonth,
      account: r.account,
      contact: r.contact,
      reference: r.reference,
      principal: r.principal || "UNASSIGNED",
      net: num(r.net),
    })),
  }
}
