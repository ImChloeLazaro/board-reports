import prisma from "@/lib/db"
import { PRINCIPALS } from "@/lib/config/principals"

// Canonical principal codes. Reports tagged with anything else (e.g. an
// ARETEX/consolidated export) are never read — CONSO is derived in code.
const CODES = Object.keys(PRINCIPALS)

const REPORT_TYPES = ["PROFIT_LOSS", "FORECAST", "BUDGET"]

const MONTH_LABELS = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
]

// Real account line only — skip blanks and "Total …" subtotal rows (safety net
// against un-cleaned uploads). Subtotals are always recomputed here.
function isRealRow(row) {
  const name = (row.rowName || "").trim()
  if (!name) return false
  if (/^total/i.test(name)) return false
  return true
}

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
    const mm = ((6 + i) % 12) + 1
    const yr = mm >= 7 ? startYear : startYear + 1
    out.push({ month: MONTH_LABELS[mm - 1], monthKey: `${yr}-${String(mm).padStart(2, "0")}` })
  }
  return out
}

// Latest report per principal (input ordered oldest → newest, so later wins).
function latestPerPrincipal(reports) {
  const map = new Map()
  for (const r of reports) {
    const code = (r.reportBy || "").trim()
    if (!code) continue
    map.set(code, r)
  }
  return map
}

// CONSO aggregation across a set of principal reports at `month`.
function aggregate(reportsByPrincipal, month) {
  const ti = {} // rowName → summed amount across principals
  let tiTotal = 0, cogs = 0, oi = 0, opex = 0
  for (const report of reportsByPrincipal.values()) {
    for (const row of report.rows) {
      if (!isRealRow(row)) continue
      const amt = amountAt(row, month)
      if (row.category === "TRADING_INCOME") {
        const name = row.rowName.trim()
        ti[name] = (ti[name] || 0) + amt
        tiTotal += amt
      } else if (row.category === "COST_OF_SALES") cogs += amt
      else if (row.category === "OTHER_INCOME") oi += amt
      else if (row.category === "OPERATING_EXPENSES") opex += amt
    }
  }
  return {
    ti,
    tiTotal,
    cogs,
    oi,
    opex,
    grossProfit: tiTotal - cogs,
    netProfit: tiTotal - cogs + oi - opex,
  }
}

// Latest reporting month with any of the three report types (for a principal).
export async function getLatestMoMReportingMonth() {
  const latest = await prisma.report.findFirst({
    where: { type: { in: REPORT_TYPES }, reportBy: { in: CODES }, reportingMonth: { not: null } },
    orderBy: { reportingMonth: "desc" },
    select: { reportingMonth: true },
  })
  return latest?.reportingMonth ?? null
}

export async function getMoMForecast(reportingMonth) {
  if (!reportingMonth) return null

  const fy = fyMonths(reportingMonth)
  const fyKeys = fy.map((f) => f.monthKey)

  // All three types for the reporting month + PROFIT_LOSS across the FY (trend).
  const [monthReports, plTrendReports] = await Promise.all([
    prisma.report.findMany({
      where: { reportingMonth, type: { in: REPORT_TYPES }, reportBy: { in: CODES } },
      include: { rows: { include: { values: true } } },
      orderBy: { createdAt: "asc" },
    }),
    prisma.report.findMany({
      where: { type: "PROFIT_LOSS", reportingMonth: { in: fyKeys }, reportBy: { in: CODES } },
      include: { rows: { include: { values: true } } },
      orderBy: { createdAt: "asc" },
    }),
  ])

  const actualMap = latestPerPrincipal(monthReports.filter((r) => r.type === "PROFIT_LOSS"))
  const forecastMap = latestPerPrincipal(monthReports.filter((r) => r.type === "FORECAST"))
  const budgetMap = latestPerPrincipal(monthReports.filter((r) => r.type === "BUDGET"))

  const hasActual = actualMap.size > 0
  const hasForecast = forecastMap.size > 0
  const hasBudget = budgetMap.size > 0

  if (!hasActual && !hasForecast && !hasBudget) return null

  const missingPrincipals = {
    actual: CODES.filter((c) => !actualMap.has(c)),
    forecast: CODES.filter((c) => !forecastMap.has(c)),
    budget: CODES.filter((c) => !budgetMap.has(c)),
  }

  const A = aggregate(actualMap, reportingMonth)
  const F = aggregate(forecastMap, reportingMonth)
  const B = aggregate(budgetMap, reportingMonth)

  // One subtotal cell: actual/forecast/budget + variance vs forecast + vs budget.
  const sub = (a, f, b) => {
    const variance = a - f
    return {
      actual: a,
      forecast: f,
      budget: b,
      variance,
      variancePct: f ? (variance / f) * 100 : null,
      vsBudgetPct: b ? ((a - b) / b) * 100 : null,
    }
  }

  const subtotals = {
    tradingIncome: sub(A.tiTotal, F.tiTotal, B.tiTotal),
    costOfSales: sub(A.cogs, F.cogs, B.cogs),
    grossProfit: sub(A.grossProfit, F.grossProfit, B.grossProfit),
    otherIncome: sub(A.oi, F.oi, B.oi),
    operatingExpenses: sub(A.opex, F.opex, B.opex),
    netProfit: sub(A.netProfit, F.netProfit, B.netProfit),
  }

  const kpis = {
    revenue: {
      value: A.tiTotal,
      vsBudgetPct: subtotals.tradingIncome.vsBudgetPct,
      vsForecastValue: A.tiTotal - F.tiTotal,
    },
    grossProfit: {
      value: A.grossProfit,
      vsBudgetPct: subtotals.grossProfit.vsBudgetPct,
      vsForecastValue: A.grossProfit - F.grossProfit,
    },
    opex: {
      value: A.opex,
      vsBudgetPct: subtotals.operatingExpenses.vsBudgetPct,
      vsForecastValue: A.opex - F.opex,
    },
    netProfit: {
      value: A.netProfit,
      vsBudgetPct: subtotals.netProfit.vsBudgetPct,
      vsForecastValue: A.netProfit - F.netProfit,
    },
  }

  const hero = {
    netProfit: A.netProfit,
    forecastNetProfit: hasForecast ? F.netProfit : null,
    variance: hasForecast ? A.netProfit - F.netProfit : null,
    vsBudgetPct: subtotals.netProfit.vsBudgetPct,
    npMarginPct: A.tiTotal ? (A.netProfit / A.tiTotal) * 100 : null,
  }

  // Trading Income line items: union of names across Actual ∪ Forecast CONSO.
  const names = new Set([...Object.keys(A.ti), ...Object.keys(F.ti)])
  const tradingIncomeLineItems = [...names]
    .sort((x, y) => x.localeCompare(y))
    .map((rowName) => {
      const actual = rowName in A.ti ? A.ti[rowName] : null
      const forecast = rowName in F.ti ? F.ti[rowName] : null
      const variance = actual != null && forecast != null ? actual - forecast : null
      const variancePct = forecast && variance != null ? (variance / forecast) * 100 : null
      return { rowName, actual, forecast, variance, variancePct }
    })

  // Monthly trend: consolidated Actual (PROFIT_LOSS) Net Profit per FY month.
  const monthlyTrend = fy.map(({ month, monthKey }) => {
    const map = latestPerPrincipal(plTrendReports.filter((r) => r.reportingMonth === monthKey))
    if (map.size === 0) return { month, monthKey, netProfit: null }
    return { month, monthKey, netProfit: aggregate(map, monthKey).netProfit }
  })

  return {
    reportingMonth,
    hasActual,
    hasForecast,
    hasBudget,
    missingPrincipals,
    tradingIncomeLineItems,
    subtotals,
    kpis,
    hero,
    monthlyTrend,
  }
}
