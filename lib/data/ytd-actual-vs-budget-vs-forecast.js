import prisma from "@/lib/db"
import { PRINCIPALS } from "@/lib/config/principals"

// Canonical principal codes. Anything else (e.g. an ARETEX/consolidated
// export) is never read — CONSO is always summed from principals in code.
const CODES = Object.keys(PRINCIPALS)

const REPORT_TYPES = ["PROFIT_LOSS", "FORECAST", "BUDGET"]

const MONTH_LABELS = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
]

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

function monthLabel(ym) {
  return new Date(ym + "-01").toLocaleDateString("en-AU", { month: "short", year: "numeric" })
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

// CONSO aggregation across a set of principal reports at a single `month`.
function aggregate(reportsByPrincipal, month) {
  const ti = {}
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
  return { ti, tiTotal, cogs, oi, opex }
}

// Latest reporting month across all PROFIT_LOSS reports for any principal.
export async function getLatestYTDReportingMonth() {
  const latest = await prisma.report.findFirst({
    where: { type: "PROFIT_LOSS", reportBy: { in: CODES }, reportingMonth: { not: null } },
    orderBy: { reportingMonth: "desc" },
    select: { reportingMonth: true },
  })
  return latest?.reportingMonth ?? null
}

export async function getYTDActualVsBudgetVsForecast(reportingMonth) {
  if (!reportingMonth) return null

  const fy = fyMonths(reportingMonth)
  const fyStart = fy[0].monthKey
  const idx = fy.findIndex((f) => f.monthKey === reportingMonth)
  const rangeMonths = fy.slice(0, idx + 1) // fyStart → reportingMonth, inclusive
  const rangeKeys = rangeMonths.map((f) => f.monthKey)

  const reports = await prisma.report.findMany({
    where: {
      type: { in: REPORT_TYPES },
      reportBy: { in: CODES },
      reportingMonth: { in: rangeKeys },
    },
    include: { rows: { include: { values: true } } },
    orderBy: { createdAt: "asc" },
  })

  if (reports.length === 0) {
    return {
      reportingMonth,
      fyStart,
      fyRangeLabel: `${monthLabel(fyStart)} — ${monthLabel(reportingMonth)}`,
      hasActual: false,
      hasBudget: false,
      hasForecast: false,
      monthsWithMissingPrincipals: { actual: [], budget: [], forecast: [] },
      tradingIncomeLineItems: [],
      subtotals: {},
      kpis: {},
      hero: {},
      monthlyTrend: fyMonths(reportingMonth).map((f) => ({ ...f, netProfit: null })),
    }
  }

  // byTypeMonth[type][monthKey] = Map<code, latest report>.
  const byTypeMonth = {}
  for (const r of reports) {
    const code = (r.reportBy || "").trim()
    if (!code || !CODES.includes(code)) continue
    ;(byTypeMonth[r.type] ??= {})
    ;(byTypeMonth[r.type][r.reportingMonth] ??= new Map()).set(code, r)
  }

  const hasType = (t) => byTypeMonth[t] && Object.keys(byTypeMonth[t]).length > 0
  const hasActual = hasType("PROFIT_LOSS")
  const hasBudget = hasType("BUDGET")
  const hasForecast = hasType("FORECAST")

  // Sum CONSO across every month in the YTD range → YTD totals for one type.
  const ytdFor = (type) => {
    const monthMaps = byTypeMonth[type] || {}
    const ti = {}
    let tiTotal = 0, cogs = 0, oi = 0, opex = 0
    for (const mk of rangeKeys) {
      const grp = monthMaps[mk]
      if (!grp) continue
      const a = aggregate(grp, mk)
      for (const [name, amt] of Object.entries(a.ti)) ti[name] = (ti[name] || 0) + amt
      tiTotal += a.tiTotal
      cogs += a.cogs
      oi += a.oi
      opex += a.opex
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

  const A = ytdFor("PROFIT_LOSS")
  const B = ytdFor("BUDGET")
  const F = ytdFor("FORECAST")

  // Per-month missing-principal tracking (only for report types that have data).
  const missingFor = (type) => {
    if (!hasType(type)) return []
    const monthMaps = byTypeMonth[type] || {}
    const out = []
    for (const mk of rangeKeys) {
      const grp = monthMaps[mk] || new Map()
      const missing = CODES.filter((c) => !grp.has(c))
      if (missing.length) out.push({ month: mk, missing })
    }
    return out
  }
  const monthsWithMissingPrincipals = {
    actual: missingFor("PROFIT_LOSS"),
    budget: missingFor("BUDGET"),
    forecast: missingFor("FORECAST"),
  }

  const pct = (num, den) => (den ? (num / den) * 100 : null)

  // Subtotal cell: actual/budget/forecast + variance % vs each.
  const sub = (a, b, f) => ({
    ytdActual: a,
    ytdBudget: b,
    ytdForecast: f,
    vsBudgetPct: pct(a - b, b),
    vsForecastPct: pct(a - f, f),
  })

  const subtotals = {
    tradingIncome: sub(A.tiTotal, B.tiTotal, F.tiTotal),
    costOfSales: sub(A.cogs, B.cogs, F.cogs),
    grossProfit: sub(A.grossProfit, B.grossProfit, F.grossProfit),
    otherIncome: sub(A.oi, B.oi, F.oi),
    operatingExpenses: sub(A.opex, B.opex, F.opex),
    netProfit: sub(A.netProfit, B.netProfit, F.netProfit),
  }

  const kpis = {
    revenue: {
      ytdActual: A.tiTotal,
      vsBudgetPct: subtotals.tradingIncome.vsBudgetPct,
      ytdForecast: F.tiTotal,
    },
    grossProfit: {
      ytdActual: A.grossProfit,
      vsBudgetPct: subtotals.grossProfit.vsBudgetPct,
      gpMarginPct: pct(A.grossProfit, A.tiTotal),
    },
    opex: {
      ytdActual: A.opex,
      vsBudgetPct: subtotals.operatingExpenses.vsBudgetPct,
      ytdForecast: F.opex,
    },
    netProfit: {
      ytdActual: A.netProfit,
      vsBudgetPct: subtotals.netProfit.vsBudgetPct,
      ytdForecast: F.netProfit,
    },
  }

  const hero = {
    ytdNetProfit: A.netProfit,
    ytdBudgetNetProfit: hasBudget ? B.netProfit : null,
    ytdForecastNetProfit: hasForecast ? F.netProfit : null,
    vsBudgetPct: subtotals.netProfit.vsBudgetPct,
    npMarginPct: pct(A.netProfit, A.tiTotal),
  }

  // Trading Income line items: union of names across Actual ∪ Budget ∪ Forecast.
  const names = new Set([...Object.keys(A.ti), ...Object.keys(B.ti), ...Object.keys(F.ti)])
  const tradingIncomeLineItems = [...names]
    .sort((x, y) => x.localeCompare(y))
    .map((rowName) => {
      const ytdActual = rowName in A.ti ? A.ti[rowName] : null
      const ytdBudget = rowName in B.ti ? B.ti[rowName] : null
      const ytdForecast = rowName in F.ti ? F.ti[rowName] : null
      return {
        rowName,
        ytdActual,
        ytdBudget,
        ytdForecast,
        vsBudgetPct: ytdActual != null && ytdBudget ? pct(ytdActual - ytdBudget, ytdBudget) : null,
        vsForecastPct: ytdActual != null && ytdForecast ? pct(ytdActual - ytdForecast, ytdForecast) : null,
      }
    })

  // Monthly trend: CONSO Actual NP for each FY month; beyond reportingMonth or
  // no data → null.
  const inRange = new Set(rangeKeys)
  const monthlyTrend = fy.map(({ month, monthKey }) => {
    const grp = inRange.has(monthKey) ? byTypeMonth.PROFIT_LOSS?.[monthKey] : null
    if (!grp) return { month, monthKey, netProfit: null }
    const a = aggregate(grp, monthKey)
    return { month, monthKey, netProfit: a.tiTotal - a.cogs + a.oi - a.opex }
  })

  return {
    reportingMonth,
    fyStart,
    fyRangeLabel: `${monthLabel(fyStart)} — ${monthLabel(reportingMonth)}`,
    hasActual,
    hasBudget,
    hasForecast,
    monthsWithMissingPrincipals,
    tradingIncomeLineItems,
    subtotals,
    kpis,
    hero,
    monthlyTrend,
  }
}
