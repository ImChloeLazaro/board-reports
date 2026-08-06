import { aggregateRevenueHours } from "./revenue-hours"

const API_URL = process.env.REVENUE_API_URL

export function isRevenueApiEnabled() {
  return Boolean(API_URL)
}

// "Jul-2025" / "Jul 2025" → "2025-07". Fallback when a row omits monthKey.
const MONTHS = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 }
function monthYearToKey(v) {
  const m = String(v ?? "").trim().match(/^([A-Za-z]{3,})[-\s]?(\d{2,4})$/)
  if (!m) return null
  const mo = MONTHS[m[1].slice(0, 3).toLowerCase()]
  if (!mo) return null
  let y = Number(m[2])
  if (y < 100) y += 2000
  return `${y}-${String(mo).padStart(2, "0")}`
}

const keyOf = (r) => r.monthKey || monthYearToKey(r.monthYear)

// Fetch the live Revenue & Hours feed from the mock API and aggregate it into
// the same shape as getRevenueHours(). Returns null if the API is not
// configured or unreachable, so the caller can fall back to the database.
export async function getRevenueHoursFromApi(reportingMonth) {
  if (!API_URL) return null

  // Scope the request to one month when we know it (the common case from the
  // selector); only pull the full feed when we must resolve the latest month.
  const qs = reportingMonth ? `?month=${encodeURIComponent(reportingMonth)}` : ""
  let json
  try {
    const res = await fetch(`${API_URL}/api/revenue-hours${qs}`, { cache: "no-store" })
    if (!res.ok) return null
    json = await res.json()
  } catch {
    // Server not running / network error → fall back to the DB.
    return null
  }
  const rows = json?.rows ?? []

  if (reportingMonth) {
    if (!rows.length) return null
    return aggregateRevenueHours(rows, reportingMonth, "api")
  }

  // No month given: the response carries every row plus a `months` list, so we
  // pick the latest and aggregate it from the same payload (no second request).
  const months = json?.months?.length
    ? [...json.months].sort()
    : [...new Set(rows.map(keyOf).filter(Boolean))].sort()
  const latest = months[months.length - 1]
  if (!latest) return null
  const monthRows = rows.filter((r) => keyOf(r) === latest)
  if (!monthRows.length) return null

  return aggregateRevenueHours(monthRows, latest, "api")
}

// All months the API currently exposes (for the upload "Sync from API" flow).
export async function getRevenueApiMonths() {
  if (!API_URL) return []
  try {
    const res = await fetch(`${API_URL}/api/revenue-hours`, { cache: "no-store" })
    if (!res.ok) return []
    const json = await res.json()
    return json?.months ?? []
  } catch {
    return []
  }
}

// Raw API rows mapped to the RevenueHour import shape, for syncing into the DB.
// Scoped to one month when given, otherwise the whole feed.
export async function fetchRevenueApiRows(reportingMonth) {
  if (!API_URL) return []
  const qs = reportingMonth ? `?month=${encodeURIComponent(reportingMonth)}` : ""
  try {
    const res = await fetch(`${API_URL}/api/revenue-hours${qs}`, { cache: "no-store" })
    if (!res.ok) return []
    const json = await res.json()
    return (json?.rows ?? []).map((r) => ({
      reportingMonth: keyOf(r),
      fiscalYear: r.fiscalYear ?? null,
      principal: r.principal || "UNASSIGNED",
      businessStream: r.businessStream,
      actualHrs: r.actualHrs ?? null,
      billableHrs: r.billableHrs ?? null,
      revenue: r.revenue ?? null,
    }))
  } catch {
    return []
  }
}
