import prisma from "@/lib/db"

const MONTH_LABELS = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
]

// Real account line — skip blanks and "Total …" subtotal rows.
function isRealRow(row) {
  const name = (row.rowName || "").trim()
  if (!name) return false
  if (/^total/i.test(name)) return false
  return true
}

function getNameKey(name) {
  return name?.toLowerCase().trim() ?? ""
}

// The 12 FY month keys ("YYYY-MM", Jul → Jun) for a fiscal year starting in `startYear`.
function fyKeysFromStart(startYear) {
  const out = []
  for (let i = 0; i < 12; i++) {
    const mm = ((6 + i) % 12) + 1 // 7,8,…,12,1,…,6
    const yr = mm >= 7 ? startYear : startYear + 1
    out.push({ monthKey: `${yr}-${String(mm).padStart(2, "0")}`, label: MONTH_LABELS[mm - 1] })
  }
  return out
}

function fyStartYear(monthId) {
  const [year, m] = monthId.split("-").map(Number)
  return m >= 7 ? year : year - 1
}

// Reduce reports (ordered oldest → newest) to the latest per principal (reportBy).
function latestPerPrincipal(reports) {
  const map = new Map()
  for (const r of reports) map.set((r.reportBy || "").trim(), r) // newer wins
  return [...map.values()]
}

// CONSO monthly totals per account across a set of reports:
//   { [nameKey]: { name, category, months: { "YYYY-MM": amount } } }
function monthlyByAccount(reports) {
  const out = {}
  for (const report of reports) {
    for (const row of report.rows) {
      if (!isRealRow(row)) continue
      const key = getNameKey(row.rowName)
      const rec = (out[key] ??= { name: row.rowName, category: row.category, months: {} })
      if (!rec.category && row.category) rec.category = row.category
      for (const v of row.values) {
        rec.months[v.columnName] = (rec.months[v.columnName] || 0) + Number(v.amount)
      }
    }
  }
  return out
}

const REVENUE = "TRADING_INCOME"
const COST_OF_SALES = "COST_OF_SALES"
const OTHER_INCOME = "OTHER_INCOME"
const OPERATING_EXPENSES = "OPERATING_EXPENSES"

// Same calendar month one year earlier: "2025-07" → "2024-07".
function priorYearKey(monthId) {
  const [y, m] = monthId.split("-")
  return `${Number(y) - 1}-${m}`
}

function monthLabelYear(monthKey) {
  const [y, m] = monthKey.split("-")
  return `${MONTH_LABELS[Number(m) - 1]} ${y}`
}

// Year-to-date board summary: cumulative Jul 1 → reporting month for Actual and
// Budget, with the prior FY's same YTD window as the comparison (FY2025).
export async function getYTDData(reportingMonth) {
  if (!reportingMonth) {
    const latest = await prisma.report.findFirst({
      where: { type: "PROFIT_LOSS", reportingMonth: { not: null } },
      orderBy: { reportingMonth: "desc" },
      select: { reportingMonth: true },
    })
    reportingMonth = latest?.reportingMonth
  }
  if (!reportingMonth) return { found: false }

  const [pl, budget] = await Promise.all(
    ["PROFIT_LOSS", "BUDGET"].map((type) =>
      prisma.report.findMany({
        where: { type },
        include: { rows: { include: { values: true } } },
        orderBy: { createdAt: "asc" },
      })
    )
  )
  if (!pl.length) return { found: false, reportingMonth }

  const plAcc = monthlyByAccount(latestPerPrincipal(pl))
  const budAcc = monthlyByAccount(latestPerPrincipal(budget))

  const startYear = fyStartYear(reportingMonth)
  const fy = fyKeysFromStart(startYear)
  const priorFy = fyKeysFromStart(startYear - 1)
  const curIdx = fy.findIndex((f) => f.monthKey === reportingMonth)
  const elapsed = fy.slice(0, curIdx + 1)
  const priorElapsed = priorFy.slice(0, curIdx + 1)

  const hasBudget = budget.length > 0
  const hasPriorFY = Object.values(plAcc).some((a) => priorElapsed.some((f) => a.months[f.monthKey] != null))

  const nameKeys = new Set([...Object.keys(plAcc), ...Object.keys(budAcc)])
  const accounts = []
  for (const key of nameKeys) {
    const p = plAcc[key]
    const b = budAcc[key]
    accounts.push({
      name: p?.name || b?.name || key,
      category: p?.category || b?.category || null,
      actual: p ? elapsed.reduce((s, m) => s + (p.months[m.monthKey] || 0), 0) : 0,
      budget: hasBudget ? (b ? elapsed.reduce((s, m) => s + (b.months[m.monthKey] || 0), 0) : 0) : null,
      fy2025: hasPriorFY && p ? priorElapsed.reduce((s, m) => s + (p.months[m.monthKey] || 0), 0) : hasPriorFY ? 0 : null,
    })
  }

  const sumCat = (cat, field) =>
    accounts.filter((a) => a.category === cat).reduce((s, a) => s + (a[field] || 0), 0)
  const colOf = (field, exists) => {
    if (!exists) return null
    const revenue = sumCat(REVENUE, field)
    const cos = sumCat(COST_OF_SALES, field)
    const otherIncome = sumCat(OTHER_INCOME, field)
    const opex = sumCat(OPERATING_EXPENSES, field)
    const grossProfit = revenue - cos
    const operatingProfit = grossProfit + otherIncome - opex
    return { revenue, cos, otherIncome, opex, grossProfit, operatingProfit, netProfit: operatingProfit }
  }

  const monthCatActual = (mk, cat) => {
    let s = 0
    for (const k in plAcc) if (plAcc[k].category === cat) s += plAcc[k].months[mk] || 0
    return s
  }
  let revRun = 0
  let npRun = 0
  const revenueCumulative = []
  const npCumulative = []
  for (const m of elapsed) {
    revRun += monthCatActual(m.monthKey, REVENUE)
    const np =
      monthCatActual(m.monthKey, REVENUE) -
      monthCatActual(m.monthKey, COST_OF_SALES) +
      monthCatActual(m.monthKey, OTHER_INCOME) -
      monthCatActual(m.monthKey, OPERATING_EXPENSES)
    npRun += np
    revenueCumulative.push({ month: m.label, monthKey: m.monthKey, value: revRun })
    npCumulative.push({ month: m.label, monthKey: m.monthKey, value: npRun })
  }

  const tradingIncome = accounts.filter((a) => a.category === REVENUE).sort((a, b) => a.name.localeCompare(b.name))

  return {
    found: true,
    reportingMonth,
    fyLabel: `FY${startYear + 1}`,
    priorFyLabel: `FY${startYear}`,
    priorFyShort: `FY${String(startYear).slice(-2)}`,
    rangeLabel: `${monthLabelYear(fy[0].monthKey)} — ${monthLabelYear(reportingMonth)}`,
    hasBudget,
    hasPriorFY,
    tradingIncome,
    actual: colOf("actual", true),
    budget: colOf("budget", hasBudget),
    fy2025: colOf("fy2025", hasPriorFY),
    revenueCumulative,
    npCumulative,
  }
}

// Month-on-Month board summary for a single reporting month: per-account and
// per-category Actual / Budget / Forecast / same-month-prior-year, plus trend
// and monthly revenue-mix series for the charts.
export async function getMoMData(reportingMonth) {
  if (!reportingMonth) {
    const latest = await prisma.report.findFirst({
      where: { type: "PROFIT_LOSS", reportingMonth: { not: null } },
      orderBy: { reportingMonth: "desc" },
      select: { reportingMonth: true },
    })
    reportingMonth = latest?.reportingMonth
  }
  if (!reportingMonth) return { found: false }

  const [pl, budget, forecast] = await Promise.all(
    ["PROFIT_LOSS", "BUDGET", "FORECAST"].map((type) =>
      prisma.report.findMany({
        where: { type },
        include: { rows: { include: { values: true } } },
        orderBy: { createdAt: "asc" },
      })
    )
  )
  if (!pl.length) return { found: false, reportingMonth }

  const plAcc = monthlyByAccount(latestPerPrincipal(pl))
  const budAcc = monthlyByAccount(latestPerPrincipal(budget))
  const fcAcc = monthlyByAccount(latestPerPrincipal(forecast))

  const M = reportingMonth
  const priorM = priorYearKey(M)
  const startYear = fyStartYear(M)
  const fy = fyKeysFromStart(startYear)
  const curIdx = fy.findIndex((f) => f.monthKey === M)

  const hasBudget = budget.length > 0
  const hasForecast = forecast.length > 0
  const hasPriorYear = Object.values(plAcc).some((a) => a.months[priorM] != null)

  const nameKeys = new Set([...Object.keys(plAcc), ...Object.keys(budAcc), ...Object.keys(fcAcc)])
  const accounts = []
  for (const key of nameKeys) {
    const p = plAcc[key]
    const b = budAcc[key]
    const f = fcAcc[key]
    accounts.push({
      name: p?.name || b?.name || f?.name || key,
      category: p?.category || b?.category || f?.category || null,
      actual: p?.months[M] || 0,
      budget: hasBudget ? b?.months[M] || 0 : null,
      forecast: hasForecast ? f?.months[M] || 0 : null,
      priorYear: hasPriorYear ? p?.months[priorM] || 0 : null,
    })
  }

  const sumCat = (cat, field) =>
    accounts.filter((a) => a.category === cat).reduce((s, a) => s + (a[field] || 0), 0)
  const colOf = (field, exists) => {
    if (!exists) return null
    const revenue = sumCat(REVENUE, field)
    const cos = sumCat(COST_OF_SALES, field)
    const otherIncome = sumCat(OTHER_INCOME, field)
    const opex = sumCat(OPERATING_EXPENSES, field)
    const grossProfit = revenue - cos
    const operatingProfit = grossProfit + otherIncome - opex
    return { revenue, cos, otherIncome, opex, grossProfit, operatingProfit, netProfit: operatingProfit }
  }

  // Chart series over elapsed months (FY start → reporting month).
  const elapsed = fy.slice(0, curIdx + 1)
  const monthCatActual = (mk, cat) => {
    let s = 0
    for (const k in plAcc) if (plAcc[k].category === cat) s += plAcc[k].months[mk] || 0
    return s
  }
  const revenueTrend = elapsed.map((m) => ({ month: m.label, monthKey: m.monthKey, revenue: monthCatActual(m.monthKey, REVENUE) }))
  const npTrend = elapsed.map((m) => {
    const rev = monthCatActual(m.monthKey, REVENUE)
    const cos = monthCatActual(m.monthKey, COST_OF_SALES)
    const oi = monthCatActual(m.monthKey, OTHER_INCOME)
    const opex = monthCatActual(m.monthKey, OPERATING_EXPENSES)
    return { month: m.label, monthKey: m.monthKey, netProfit: rev - cos + oi - opex }
  })
  const serviceLines = accounts.filter((a) => a.category === REVENUE).map((a) => a.name).sort((a, b) => a.localeCompare(b))
  const mixStack = elapsed.map((m) => {
    const row = { month: m.label, monthKey: m.monthKey }
    for (const name of serviceLines) row[name] = plAcc[getNameKey(name)]?.months[m.monthKey] || 0
    return row
  })

  const tradingIncome = accounts.filter((a) => a.category === REVENUE).sort((a, b) => a.name.localeCompare(b.name))

  return {
    found: true,
    reportingMonth,
    monthLabel: MONTH_LABELS[Number(M.split("-")[1]) - 1] + " " + M.split("-")[0],
    priorMonthLabel: MONTH_LABELS[Number(priorM.split("-")[1]) - 1] + " " + priorM.split("-")[0],
    fyShort: `FY${String(startYear + 1).slice(-2)}`,
    priorFyShort: `FY${String(startYear).slice(-2)}`,
    priorFyLabel: `FY${startYear}`,
    hasBudget,
    hasForecast,
    hasPriorYear,
    tradingIncome,
    serviceLines,
    actual: colOf("actual", true),
    budget: colOf("budget", hasBudget),
    forecast: colOf("forecast", hasForecast),
    priorYear: colOf("priorYear", hasPriorYear),
    npTrend,
    revenueTrend,
    mixStack,
  }
}

export async function getYoYData(reportingMonth) {
  if (!reportingMonth) {
    const latest = await prisma.report.findFirst({
      where: { type: "PROFIT_LOSS", reportingMonth: { not: null } },
      orderBy: { reportingMonth: "desc" },
      select: { reportingMonth: true },
    })
    reportingMonth = latest?.reportingMonth
  }
  if (!reportingMonth) return { found: false }

  const [pl, budget, forecast] = await Promise.all(
    ["PROFIT_LOSS", "BUDGET", "FORECAST"].map((type) =>
      prisma.report.findMany({
        where: { type },
        include: { rows: { include: { values: true } } },
        orderBy: { createdAt: "asc" },
      })
    )
  )
  if (!pl.length) return { found: false, reportingMonth }

  const plAcc = monthlyByAccount(latestPerPrincipal(pl))
  const budAcc = monthlyByAccount(latestPerPrincipal(budget))
  const fcAcc = monthlyByAccount(latestPerPrincipal(forecast))

  const startYear = fyStartYear(reportingMonth)
  const fy = fyKeysFromStart(startYear)
  const priorFy = fyKeysFromStart(startYear - 1)
  const curIdx = fy.findIndex((f) => f.monthKey === reportingMonth)

  // Prior-FY actuals only exist if the P&L reports carry those columns.
  const hasPriorFY = Object.values(plAcc).some((a) =>
    priorFy.some((f) => a.months[f.monthKey] != null)
  )

  // Per-account figures: Act+FCT hybrid (full FY), full-year Budget, prior-FY actual.
  const nameKeys = new Set([...Object.keys(plAcc), ...Object.keys(budAcc), ...Object.keys(fcAcc)])
  const accounts = []
  for (const key of nameKeys) {
    const p = plAcc[key]
    const b = budAcc[key]
    const f = fcAcc[key]
    const category = p?.category || b?.category || f?.category || null

    let forecastFY = 0
    fy.forEach((m, i) => {
      const actual = p?.months[m.monthKey] || 0
      const fct = f?.months[m.monthKey] || 0
      forecastFY += i <= curIdx ? actual : fct
    })
    const actualFY = p ? fy.reduce((s, m) => s + (p.months[m.monthKey] || 0), 0) : 0
    const budgetFY = b ? fy.reduce((s, m) => s + (b.months[m.monthKey] || 0), 0) : null
    const fy2025 = hasPriorFY ? priorFy.reduce((s, m) => s + (p?.months[m.monthKey] || 0), 0) : null

    accounts.push({
      name: p?.name || b?.name || f?.name || key,
      category,
      actual: actualFY,
      forecast: forecastFY,
      budget: budgetFY,
      fy2025,
    })
  }

  const sumBy = (cat, field) =>
    accounts.filter((a) => a.category === cat).reduce((s, a) => s + (a[field] || 0), 0)

  // Category totals per column (forecast / budget / fy2025).
  const col = (field) => {
    const revenue = sumBy(REVENUE, field)
    const cos = sumBy(COST_OF_SALES, field)
    const otherIncome = sumBy(OTHER_INCOME, field)
    const opex = sumBy(OPERATING_EXPENSES, field)
    const grossProfit = revenue - cos
    const operatingProfit = grossProfit + otherIncome - opex
    return { revenue, cos, otherIncome, opex, grossProfit, operatingProfit, netProfit: operatingProfit }
  }
  const actualCol = col("actual")
  const forecastCol = col("forecast")
  const budgetCol = budget.length ? col("budget") : null
  const fy2025Col = hasPriorFY ? col("fy2025") : null

  // Monthly hybrid Net Profit for the trend chart.
  const monthCat = (monthKey, cat, useActual) => {
    let s = 0
    for (const a of accounts) {
      if (a.category !== cat) continue
      const src = useActual ? plAcc[getNameKey(a.name)] : fcAcc[getNameKey(a.name)]
      s += src?.months[monthKey] || 0
    }
    return s
  }
  const trend = fy.map((m, i) => {
    const useActual = i <= curIdx
    const revenue = monthCat(m.monthKey, REVENUE, useActual)
    const cos = monthCat(m.monthKey, COST_OF_SALES, useActual)
    const oi = monthCat(m.monthKey, OTHER_INCOME, useActual)
    const opex = monthCat(m.monthKey, OPERATING_EXPENSES, useActual)
    const netProfit = revenue - cos + oi - opex
    return { month: m.label, monthKey: m.monthKey, netProfit }
  })

  const tradingIncome = accounts
    .filter((a) => a.category === REVENUE)
    .sort((a, b) => a.name.localeCompare(b.name))

  return {
    found: true,
    reportingMonth,
    // FY labels derived from the reporting month (AU FY ends in June, named by
    // the year it ends in): startYear 2025 → current FY2026, prior FY2025.
    fyLabel: `FY${startYear + 1}`,
    priorFyLabel: `FY${startYear}`,
    fyShort: `FY${String(startYear + 1).slice(-2)}`,
    priorFyShort: `FY${String(startYear).slice(-2)}`,
    hasBudget: budget.length > 0,
    hasForecast: forecast.length > 0,
    hasPriorFY,
    tradingIncome,
    actual: actualCol,
    forecast: forecastCol,
    budget: budgetCol,
    fy2025: fy2025Col,
    trend,
  }
}
