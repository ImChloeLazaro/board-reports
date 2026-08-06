import prisma from "@/lib/db"
import { PRINCIPALS } from "@/lib/config/principals"

const CONFIG_CODES = Object.keys(PRINCIPALS) // CK, ADE, DAS

// Latest month with Revenue & Hours data, or null.
export async function getLatestRevenueHoursMonth() {
  const latest = await prisma.revenueHour.findFirst({
    orderBy: { reportingMonth: "desc" },
    select: { reportingMonth: true },
  })
  return latest?.reportingMonth ?? null
}

// Aggregate the Revenue & Hours feed for a reporting month into the shapes the
// dashboard renders: revenue per business stream × principal (+ CONSO), hours
// per principal (actual/billable/utilisation), and revenue density per hour.
export async function getRevenueHours(reportingMonth) {
  if (!reportingMonth) return null

  const rows = await prisma.revenueHour.findMany({ where: { reportingMonth } })
  if (!rows.length) return null

  return aggregateRevenueHours(rows, reportingMonth, "database")
}

const num = (v) => (v == null ? 0 : Number(v))

// Shared aggregation for the Revenue & Hours dashboard, used by both the DB
// path and the live API path (lib/data/revenue-hours-api.js). Rows may be
// Prisma records (Decimals) or plain API JSON. `productivityHrs`/`recoveryRate`
// are optional — DB rows don't carry them, so those metrics come back null.
//
//   source: "database" | "api" — surfaced as a badge on the dashboard.
export function aggregateRevenueHours(rows, reportingMonth, source = "database") {
  if (!rows?.length) return null

  // Principal columns: config order first, then any extras (e.g. UNASSIGNED).
  const present = new Set(rows.map((r) => r.principal || "UNASSIGNED"))
  const extras = [...present].filter((c) => !CONFIG_CODES.includes(c)).sort()
  const codes = [...CONFIG_CODES.filter((c) => present.has(c)), ...extras]
  const columns = [...codes, "CONSO"]

  const streams = [...new Set(rows.map((r) => r.businessStream))].sort((a, b) => a.localeCompare(b))

  const zero = () => Object.fromEntries(columns.map((c) => [c, 0]))
  const revenueByStream = Object.fromEntries(streams.map((s) => [s, zero()]))
  const revenueTotals = zero()
  const actual = zero()
  const billable = zero()
  const productivity = zero()
  const recoveryWeighted = zero() // Σ(recoveryRate × billable) → billable-weighted avg
  let hasRecovery = false

  for (const r of rows) {
    const code = r.principal || "UNASSIGNED"
    const rev = num(r.revenue)
    const act = num(r.actualHrs)
    const bil = num(r.billableHrs)
    const prod = num(r.productivityHrs)

    revenueByStream[r.businessStream][code] += rev
    revenueByStream[r.businessStream].CONSO += rev
    revenueTotals[code] += rev
    revenueTotals.CONSO += rev
    actual[code] += act
    actual.CONSO += act
    billable[code] += bil
    billable.CONSO += bil
    productivity[code] += prod
    productivity.CONSO += prod

    if (r.recoveryRate != null) {
      hasRecovery = true
      recoveryWeighted[code] += num(r.recoveryRate) * bil
      recoveryWeighted.CONSO += num(r.recoveryRate) * bil
    }
  }

  const utilisation = {}
  const revenuePerHour = {}
  const recoveryRate = {}
  for (const c of columns) {
    utilisation[c] = actual[c] ? billable[c] / actual[c] : null
    revenuePerHour[c] = actual[c] ? revenueTotals[c] / actual[c] : null
    recoveryRate[c] = hasRecovery && billable[c] ? recoveryWeighted[c] / billable[c] : null
  }

  return {
    reportingMonth,
    source,
    codes,
    streams,
    revenueByStream,
    revenueTotals,
    hours: { actual, billable, productivity, utilisation, revenuePerHour, recoveryRate },
  }
}
