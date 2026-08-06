// Local mock "Revenue API" — a simulation of an external system feeding the
// Revenue & Hours dashboard, so that feed can be read live instead of uploaded
// manually. Zero-dependency Node HTTP server (CommonJS; run directly with node).
//
//   Run:  npm run mock-api      (reads REVENUE_API_PORT from .env)
//   Then: set REVENUE_API_URL in .env and open the Revenue & Hours dashboard.
//
// Endpoints:
//   GET /api/revenue-hours            → all FY26 rows
//   GET /api/revenue-hours?month=YYYY-MM → rows for one month
//   GET /health                       → { ok: true }
//
// Each row carries: Fiscal Year, Month Year, Principal, Business Stream,
// Actual Hrs, Billable Hrs, Revenue, Productivity Hrs, Utilization, Recovery Rate.

const http = require("node:http")

const PORT = Number(process.env.REVENUE_API_PORT) || 4000

const PRINCIPALS = ["CK", "ADE", "DAS"]
const STREAMS = ["Admin", "ATS", "Bookkeeping", "BSS", "CFO", "Consulting"]
const ABBR = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]

// Relative size per principal / stream so the mock looks plausible.
const PRINCIPAL_WEIGHT = { CK: 1.0, ADE: 0.7, DAS: 0.5 }
const STREAM_WEIGHT = { Admin: 0.4, ATS: 0.6, Bookkeeping: 1.2, BSS: 0.9, CFO: 0.3, Consulting: 0.8 }
const STANDARD_RATE = 200 // notional standard charge-out rate ($/hr)

const round = (n, dp = 2) => Math.round(n * 10 ** dp) / 10 ** dp

// Deterministic 0..1 from a string key (FNV-1a) so values are stable across
// refreshes — a live API changing numbers every reload would look like a bug.
function seed(...parts) {
  let h = 2166136261
  const s = parts.join("|")
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return (h >>> 0) % 10000 / 10000
}

// FY26 = Jul 2025 → Jun 2026.
function fyMonths() {
  const out = []
  for (let i = 0; i < 12; i++) {
    const mm = ((6 + i) % 12) + 1
    const yr = mm >= 7 ? 2025 : 2026
    out.push({
      key: `${yr}-${String(mm).padStart(2, "0")}`,
      label: `${ABBR[mm - 1]}-${yr}`,
      fiscalYear: "FY26",
    })
  }
  return out
}

function buildRows() {
  const rows = []
  for (const m of fyMonths()) {
    // Mild seasonal swing so the monthly trend isn't flat.
    const season = 0.9 + seed("season", m.key) * 0.2
    for (const principal of PRINCIPALS) {
      for (const stream of STREAMS) {
        const actualHrs = round((120 + seed("act", m.key, principal, stream) * 80) * PRINCIPAL_WEIGHT[principal] * STREAM_WEIGHT[stream] * season)
        const utilization = round(0.6 + seed("util", m.key, principal, stream) * 0.35, 4)
        const billableHrs = round(actualHrs * utilization)
        const productivityHrs = round(actualHrs * (0.85 + seed("prod", m.key, principal, stream) * 0.1))
        const achievedRate = 160 + seed("rate", m.key, principal, stream) * 80
        const revenue = round(billableHrs * achievedRate)
        const recoveryRate = round(achievedRate / STANDARD_RATE, 4)
        rows.push({
          fiscalYear: m.fiscalYear,
          monthYear: m.label,
          monthKey: m.key,
          principal,
          businessStream: stream,
          actualHrs,
          billableHrs,
          revenue,
          productivityHrs,
          utilization,
          recoveryRate,
        })
      }
    }
  }
  return rows
}

const ALL_ROWS = buildRows()
const ALL_MONTHS = [...new Set(ALL_ROWS.map((r) => r.monthKey))]

const server = http.createServer((req, res) => {
  const url = new URL(req.url, `http://localhost:${PORT}`)
  res.setHeader("Access-Control-Allow-Origin", "*")
  res.setHeader("Content-Type", "application/json")

  if (url.pathname === "/health") {
    res.writeHead(200)
    return res.end(JSON.stringify({ ok: true, months: ALL_MONTHS.length, rows: ALL_ROWS.length }))
  }

  if (url.pathname === "/api/revenue-hours") {
    const month = url.searchParams.get("month")
    const rows = month ? ALL_ROWS.filter((r) => r.monthKey === month) : ALL_ROWS
    res.writeHead(200)
    return res.end(
      JSON.stringify({
        generatedAt: new Date().toISOString(),
        source: "mock-revenue-api",
        months: ALL_MONTHS,
        count: rows.length,
        rows,
      }),
    )
  }

  res.writeHead(404)
  res.end(JSON.stringify({ error: "Not found" }))
})

server.listen(PORT, () => {
  console.log(`Revenue mock API listening on http://localhost:${PORT}`)
  console.log(`  GET http://localhost:${PORT}/api/revenue-hours`)
})
