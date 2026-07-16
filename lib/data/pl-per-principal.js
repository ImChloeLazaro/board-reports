import prisma from "@/lib/db"
import { PRINCIPALS } from "@/lib/config/principals"

const MONTH_LABELS = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
]

// Category rows that are aggregated (one line per category) rather than broken
// out per account. Trading Income is handled separately (per sub-account).
const CATEGORY_ROWS = ["COST_OF_SALES", "OTHER_INCOME", "OPERATING_EXPENSES"]

// A row counts only if it's a real account line — skip blanks and any
// "Total …" subtotal rows (safety net against un-cleaned legacy uploads).
// Subtotals are always recomputed in code, never read from stored rows.
function isRealRow(row) {
  const name = (row.rowName || "").trim()
  if (!name) return false
  if (/^total/i.test(name)) return false
  return true
}

// Amount for a row at a given "YYYY-MM" period (0 if that column is absent).
function amountAt(row, month) {
  const v = row.values.find((val) => val.columnName === month)
  return v ? Number(v.amount) : 0
}

// The 12 FY months (Jul → Jun) for the financial year containing `month`.
function fyMonths(month) {
  const [year, m] = month.split("-").map(Number)
  const startYear = m >= 7 ? year : year - 1
  const out = []
  for (let i = 0; i < 12; i++) {
    const mm = ((6 + i) % 12) + 1 // 7,8,…,12,1,…,6
    const yr = mm >= 7 ? startYear : startYear + 1
    out.push({ month: MONTH_LABELS[mm - 1], monthKey: `${yr}-${String(mm).padStart(2, "0")}` })
  }
  return out
}

// Reduce a list of reports (ordered oldest → newest) to the latest report per
// principal code. Reports with no `reportBy` can't be attributed to a
// principal, so they're skipped.
function latestPerPrincipal(reports) {
  const map = new Map()
  for (const r of reports) {
    const code = (r.reportBy || "").trim()
    if (!code) continue
    map.set(code, r) // later entries win → latest by createdAt
  }
  return map
}

// Net Profit before Tax for a single report at `month`, computed from its rows.
function reportNetProfit(report, month) {
  let ti = 0, cogs = 0, oi = 0, opex = 0
  for (const row of report.rows) {
    if (!isRealRow(row)) continue
    const amt = amountAt(row, month)
    if (row.category === "TRADING_INCOME") ti += amt
    else if (row.category === "COST_OF_SALES") cogs += amt
    else if (row.category === "OTHER_INCOME") oi += amt
    else if (row.category === "OPERATING_EXPENSES") opex += amt
  }
  return ti - cogs + oi - opex
}

// Latest PROFIT_LOSS reporting month available, or null if none exist.
export async function getLatestPLReportingMonth() {
  const latest = await prisma.report.findFirst({
    where: { type: "PROFIT_LOSS", reportingMonth: { not: null } },
    orderBy: { reportingMonth: "desc" }, // "YYYY-MM" sorts chronologically
    select: { reportingMonth: true },
  })
  return latest?.reportingMonth ?? null
}

// Client/contact breakdown per Trading Income account for a reporting month,
// aggregated from AccountTransaction rows. Returns an object keyed by the
// normalized account name → clients sorted by total descending:
//   { [normAccount]: [{ client, byPrincipal: { code: amount }, conso }] }
// Informational only — not reconciled against the P&L account totals.
export async function getTradingIncomeClientBreakdown(reportingMonth) {
  if (!reportingMonth) return {}

  const txns = await prisma.accountTransaction.findMany({
    where: { reportingMonth },
    select: { account: true, principal: true, contact: true, net: true },
  })

  const norm = (s) => String(s ?? "").trim().toLowerCase()
  const byAccount = {}
  for (const t of txns) {
    const acc = norm(t.account)
    const client = (t.contact || "").trim() || "(no contact)"
    const code = (t.principal || "UNASSIGNED").trim()
    const amt = Number(t.net) || 0

    const clients = (byAccount[acc] ??= {})
    const row = (clients[client] ??= { client, byPrincipal: {}, conso: 0 })
    row.byPrincipal[code] = (row.byPrincipal[code] || 0) + amt
    row.conso += amt
  }

  const out = {}
  for (const [acc, clients] of Object.entries(byAccount)) {
    out[acc] = Object.values(clients).sort((a, b) => b.conso - a.conso)
  }
  return out
}

export async function getPLPerPrincipal(reportingMonth) {
  if (!reportingMonth) return null

  const fy = fyMonths(reportingMonth)
  const fyKeys = fy.map((f) => f.monthKey)

  // One query covers the reporting month (detail) and the whole FY (trend).
  const reports = await prisma.report.findMany({
    where: { type: "PROFIT_LOSS", reportingMonth: { in: fyKeys } },
    include: { rows: { include: { values: true } } },
    orderBy: { createdAt: "asc" },
  })

  const monthReports = reports.filter((r) => r.reportingMonth === reportingMonth)
  const byPrincipal = latestPerPrincipal(monthReports)
  if (byPrincipal.size === 0) return null

  // Order principals: known config codes first (in config order), then any
  // unknown codes alphabetically.
  const present = [...byPrincipal.keys()]
  const known = Object.keys(PRINCIPALS).filter((c) => present.includes(c))
  const unknown = present.filter((c) => !(c in PRINCIPALS)).sort()
  const codes = [...known, ...unknown]

  const principals = codes.map((code) => ({
    code,
    displayName: PRINCIPALS[code] ?? code,
  }))

  // Per-principal aggregation for the reporting month.
  const tiRowNames = new Set()
  const acc = {} // code → { tiAccounts, ti, cogs, oi, opex }
  for (const code of codes) {
    const report = byPrincipal.get(code)
    const a = { tiAccounts: {}, ti: 0, cogs: 0, oi: 0, opex: 0 }
    for (const row of report.rows) {
      if (!isRealRow(row)) continue
      const amt = amountAt(row, reportingMonth)
      if (row.category === "TRADING_INCOME") {
        const name = row.rowName.trim()
        a.tiAccounts[name] = (a.tiAccounts[name] || 0) + amt
        a.ti += amt
        tiRowNames.add(name)
      } else if (row.category === "COST_OF_SALES") a.cogs += amt
      else if (row.category === "OTHER_INCOME") a.oi += amt
      else if (row.category === "OPERATING_EXPENSES") a.opex += amt
    }
    acc[code] = a
  }

  const byCode = (fn) => Object.fromEntries(codes.map((c) => [c, fn(acc[c], c)]))

  // Trading Income: one row per account, union of names across principals.
  const tradingIncomeAccounts = [...tiRowNames]
    .sort((x, y) => x.localeCompare(y))
    .map((rowName) => ({
      rowName,
      byPrincipal: byCode((a) => a.tiAccounts[rowName] || 0),
    }))

  const otherRows = CATEGORY_ROWS.map((category) => ({
    category,
    byPrincipal: byCode((a) =>
      category === "COST_OF_SALES" ? a.cogs : category === "OTHER_INCOME" ? a.oi : a.opex
    ),
  }))

  const subtotals = {
    tradingIncome: byCode((a) => a.ti),
    grossProfit: byCode((a) => a.ti - a.cogs),
    netProfitBeforeTax: byCode((a) => a.ti - a.cogs + a.oi - a.opex),
  }

  // CONSO = sum across principals (derived, never a stored report row).
  const sumValues = (obj) => Object.values(obj).reduce((s, v) => s + v, 0)
  const conso = {
    tradingIncomeAccounts: Object.fromEntries(
      tradingIncomeAccounts.map((r) => [r.rowName, sumValues(r.byPrincipal)])
    ),
    otherRows: Object.fromEntries(otherRows.map((r) => [r.category, sumValues(r.byPrincipal)])),
    subtotals: {
      tradingIncome: sumValues(subtotals.tradingIncome),
      grossProfit: sumValues(subtotals.grossProfit),
      netProfitBeforeTax: sumValues(subtotals.netProfitBeforeTax),
    },
  }

  // Monthly trend across the FY: consolidated NP per month, null when no data.
  const monthlyTrend = fy.map(({ month, monthKey }) => {
    const map = latestPerPrincipal(reports.filter((r) => r.reportingMonth === monthKey))
    if (map.size === 0) return { month, monthKey, netProfit: null }
    let np = 0
    for (const report of map.values()) np += reportNetProfit(report, monthKey)
    return { month, monthKey, netProfit: np }
  })

  // Budget comparison for the same month (null when no BUDGET report exists).
  const budgetReports = await prisma.report.findMany({
    where: { type: "BUDGET", reportingMonth },
    include: { rows: { include: { values: true } } },
    orderBy: { createdAt: "asc" },
  })
  const budgetMap = latestPerPrincipal(budgetReports)
  let budgetTotalNetProfit = null
  if (budgetMap.size > 0) {
    budgetTotalNetProfit = 0
    for (const report of budgetMap.values()) {
      budgetTotalNetProfit += reportNetProfit(report, reportingMonth)
    }
  }

  const totalNetProfit = conso.subtotals.netProfitBeforeTax
  const deltaPct = budgetTotalNetProfit
    ? (totalNetProfit - budgetTotalNetProfit) / budgetTotalNetProfit
    : null

  return {
    reportingMonth,
    principals,
    tradingIncomeAccounts,
    otherRows,
    subtotals,
    conso,
    monthlyTrend,
    budgetComparison: { totalNetProfit, budgetTotalNetProfit, deltaPct },
  }
}
