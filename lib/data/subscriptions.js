import prisma from "@/lib/db"

const MONTH_LABELS = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
]

function fyStartYear(monthId) {
  const [year, m] = monthId.split("-").map(Number)
  return m >= 7 ? year : year - 1
}

// 12 FY month keys (Jul → Jun) for a fiscal year starting in `startYear`.
function fyKeys(startYear) {
  const out = []
  for (let i = 0; i < 12; i++) {
    const mm = ((6 + i) % 12) + 1
    const yr = mm >= 7 ? startYear : startYear + 1
    out.push({ monthKey: `${yr}-${String(mm).padStart(2, "0")}`, label: MONTH_LABELS[mm - 1] })
  }
  return out
}

export async function getLatestSubscriptionMonth() {
  const latest = await prisma.subscription.findFirst({
    orderBy: { month: "desc" },
    select: { month: true },
  })
  return latest?.month ?? null
}

// Aggregate the subscription model for the fiscal year containing `reportingMonth`.
export async function getSubscriptions(reportingMonth) {
  if (!reportingMonth) reportingMonth = await getLatestSubscriptionMonth()
  if (!reportingMonth) return { found: false }

  const fy = fyKeys(fyStartYear(reportingMonth))
  const keys = fy.map((f) => f.monthKey)

  const rows = await prisma.subscription.findMany({ where: { month: { in: keys } } })
  if (!rows.length) return { found: false, reportingMonth }

  const num = (v) => Number(v) || 0

  // Monthly trend (total AUD per FY month).
  const trend = fy.map((f) => ({
    month: f.label,
    monthKey: f.monthKey,
    value: rows.filter((r) => r.month === f.monthKey).reduce((s, r) => s + num(r.amount), 0),
  }))

  // Vendor share (annual total across the FY), largest first.
  const vendorMap = {}
  const areaMap = {}
  let opex = 0
  let cos = 0
  const lineSet = new Set()
  for (const r of rows) {
    const amt = num(r.amount)
    vendorMap[r.vendor] = (vendorMap[r.vendor] || 0) + amt
    areaMap[r.area] = (areaMap[r.area] || 0) + amt
    lineSet.add(`${r.area}|${r.vendor}|${r.description ?? ""}`)
    const cls = (r.plClassification || "").toLowerCase()
    if (cls.includes("cost of sales") || cls === "cos") cos += amt
    else opex += amt
  }

  const totalAnnual = Object.values(vendorMap).reduce((s, v) => s + v, 0)
  const runRate = trend.find((t) => t.monthKey === reportingMonth)?.value ?? 0

  const vendorShare = Object.entries(vendorMap)
    .map(([vendor, value]) => ({ vendor, value, pct: totalAnnual ? (value / totalAnnual) * 100 : 0 }))
    .sort((a, b) => b.value - a.value)

  // Per-vendor breakdown by description (fallback to Area), annual totals — for
  // the expandable rows.
  const bd = {}
  for (const r of rows) {
    const label = (r.description && String(r.description).trim()) || r.area || "—"
    ;(bd[r.vendor] ??= {})
    bd[r.vendor][label] = (bd[r.vendor][label] || 0) + num(r.amount)
  }
  const vendorBreakdown = {}
  for (const [vendor, m] of Object.entries(bd)) {
    vendorBreakdown[vendor] = Object.entries(m)
      .map(([label, total]) => ({ label, total }))
      .sort((a, b) => b.total - a.total)
  }

  const areaBreakdown = Object.entries(areaMap)
    .map(([area, value]) => ({ area, value }))
    .sort((a, b) => b.value - a.value)

  const startYear = fyStartYear(reportingMonth)
  return {
    found: true,
    reportingMonth,
    fyLabel: `FY${startYear + 1}`,
    monthLabel: `${MONTH_LABELS[Number(reportingMonth.split("-")[1]) - 1]} ${reportingMonth.split("-")[0]}`,
    trend,
    vendorShare,
    vendorBreakdown,
    areaBreakdown,
    cards: {
      totalAnnual,
      runRate,
      vendorCount: Object.keys(vendorMap).length,
      lineCount: lineSet.size,
      opex,
      cos,
    },
  }
}
