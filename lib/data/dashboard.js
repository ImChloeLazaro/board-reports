import prisma from "@/lib/db"

const MONTH_NAME_MAP = {
  Jan: "01", Feb: "02", Mar: "03", Apr: "04", May: "05", Jun: "06",
  Jul: "07", Aug: "08", Sep: "09", Oct: "10", Nov: "11", Dec: "12",
}

function columnNameToMonthId(header) {
  if (!header) return null
  const m = header.match(/^(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\s+(\d{4})$/i)
  if (m) return `${m[2]}-${MONTH_NAME_MAP[m[1]]}`
  return null
}

function getNameKey(name) {
  return name?.toLowerCase().trim() ?? ""
}

function buildAccountMap(report) {
  if (!report) return {}
  const map = {}
  for (const row of report.rows) {
    const key = getNameKey(row.rowName)
    let total = 0
    const months = {}
    for (const v of row.values) {
      const amt = Number(v.amount)
      const mid = columnNameToMonthId(v.columnName)
      if (mid) {
        months[mid] = amt
        total += amt
      }
    }
    map[key] = { total, months, name: row.rowName }
  }
  return map
}

export async function getYoYData(reportingMonth) {
  if (!reportingMonth) {
    const latest = await prisma.report.findFirst({
      where: { type: "PROFIT_LOSS" },
      orderBy: { createdAt: "desc" },
      select: { reportingMonth: true },
    })
    reportingMonth = latest?.reportingMonth
  }

  const [plReport, budgetReport, forecastReport] = await Promise.all(
    ["PROFIT_LOSS", "BUDGET", "FORECAST"].map((type) =>
      prisma.report.findFirst({
        where: { type, reportingMonth },
        include: { rows: { include: { values: true } } },
        orderBy: { createdAt: "desc" },
      })
    )
  )

  if (!plReport) {
    return { found: false, message: `No Profit & Loss data found${reportingMonth ? ` for ${reportingMonth}` : ""}. Upload P&L data first.` }
  }

  const plMap = buildAccountMap(plReport)
  const budgetMap = buildAccountMap(budgetReport)
  const forecastMap = buildAccountMap(forecastReport)

  const accounts = []
  for (const row of plReport.rows) {
    const key = getNameKey(row.rowName)
    const plData = plMap[key] || { total: 0, months: {} }
    const budgetData = budgetMap[key]
    const forecastData = forecastMap[key]

    accounts.push({
      name: row.rowName,
      category: row.category,
      fy2026: plData.total,
      fy2025: 0,
      months: plData.months,
      budget: budgetData?.total ?? null,
      forecast: forecastData?.total ?? null,
    })
  }

  return {
    found: true,
    reportingMonth,
    accounts,
    hasBudget: !!budgetReport,
    hasForecast: !!forecastReport,
    plReport: { fileName: plReport.companyName },
    budgetReport: budgetReport ? { fileName: budgetReport.companyName } : null,
    forecastReport: forecastReport ? { fileName: forecastReport.companyName } : null,
  }
}
