import prisma from "@/lib/db"

const selectedMonth = "2025-07" // JUL 2025

const LINE_ITEMS = [
  { key: "revenue", label: "Revenue" },
  { key: "costOfSales", label: "Cost of Sales" },
  { key: "grossProfit", label: "Gross Profit", strong: true },
  { key: "opex", label: "Operating Expenses" },
  { key: "netProfit", label: "Net Profit", strong: true },
]

const SOURCES = ["Actual", "Forecast", "Budget"]

function monthAmountForRow(row, month) {
  if (!row) return 0
  return row.values.filter((v) => v.columnName === month).reduce((s, v) => s + Number(v.amount), 0)
}

function monthAmountForCategory(rows, category, month) {
  return rows
    .filter((r) => r.category === category)
    .reduce((sum, r) => sum + monthAmountForRow(r, month), 0)
}

function variancePct(diff, base) {
  return base ? diff / Math.abs(base) : 0
}

// Per-month P&L line items for a set of report rows, aligned to a shared month axis.
function monthlySeries(rows, months) {
  return months.map((m) => {
    const revenue = monthAmountForCategory(rows, "TRADING_INCOME", m)
    const costOfSales = monthAmountForCategory(rows, "COST_OF_SALES", m)
    const opex = monthAmountForCategory(rows, "OPERATING_EXPENSES", m)
    const grossProfit = revenue - costOfSales
    const netProfit = grossProfit - opex
    return { revenue, costOfSales, grossProfit, opex, netProfit }
  })
}

function fmt(n) {
  if (!n) return "—"
  const rounded = Math.round(n)
  const abs = Math.abs(rounded).toLocaleString()
  return rounded < 0 ? `(${abs})` : abs
}

function fmtPct(n) {
  const p = (n * 100).toFixed(1)
  return n > 0 ? `+${p}%` : `${p}%`
}

function fmtMonth(ym) {
  const d = new Date(ym + "-01")
  if (isNaN(d.getTime())) return ym
  return d.toLocaleDateString("en-US", { month: "short", year: "2-digit" })
}

function fmtMonthLong(ym) {
  const d = new Date(ym + "-01")
  if (isNaN(d.getTime())) return ym
  return d.toLocaleDateString("en-US", { month: "short", year: "numeric" })
}

const MoMPage = async () => {
  const include = { rows: { include: { values: true } } }
  const [profitLoss, forecast, budget] = await Promise.all([
    prisma.report.findFirst({ where: { type: "PROFIT_LOSS" }, orderBy: { createdAt: "desc" }, include }),
    prisma.report.findFirst({ where: { type: "FORECAST" }, orderBy: { createdAt: "desc" }, include }),
    prisma.report.findFirst({ where: { type: "BUDGET" }, orderBy: { createdAt: "desc" }, include }),
  ])

  const plRows = profitLoss?.rows || []
  const fcRows = forecast?.rows || []
  const bgRows = budget?.rows || []

  // Shared, chronologically-sorted month axis (YYYY-MM columns only).
  const months = Array.from(
    new Set(
      [...plRows, ...fcRows, ...bgRows]
        .flatMap((r) => r.values.map((v) => v.columnName))
        .filter((c) => /^\d{4}-\d{2}$/.test(c))
    )
  ).sort()

  const series = {
    Actual: monthlySeries(plRows, months),
    Forecast: monthlySeries(fcRows, months),
    Budget: monthlySeries(bgRows, months),
  }

  // --- Single-month detail (selectedMonth): Actual vs Forecast ---
  const revenue = monthAmountForCategory(plRows, "TRADING_INCOME", selectedMonth)
  const revenueFc = monthAmountForCategory(fcRows, "TRADING_INCOME", selectedMonth)
  const cos = monthAmountForCategory(plRows, "COST_OF_SALES", selectedMonth)
  const cosFc = monthAmountForCategory(fcRows, "COST_OF_SALES", selectedMonth)
  const opex = monthAmountForCategory(plRows, "OPERATING_EXPENSES", selectedMonth)
  const opexFc = monthAmountForCategory(fcRows, "OPERATING_EXPENSES", selectedMonth)
  const grossProfit = revenue - cos
  const grossProfitFc = revenueFc - cosFc
  const netProfit = grossProfit - opex
  const netProfitFc = grossProfitFc - opexFc

  const revenueBg = monthAmountForCategory(bgRows, "TRADING_INCOME", selectedMonth)
  const cosBg = monthAmountForCategory(bgRows, "COST_OF_SALES", selectedMonth)
  const opexBg = monthAmountForCategory(bgRows, "OPERATING_EXPENSES", selectedMonth)
  const netProfitBg = revenueBg - cosBg - opexBg

  const npMargin = revenue ? netProfit / revenue : 0
  const netProfitVsForecast = netProfit - netProfitFc
  const netProfitVsBudgetPct = variancePct(netProfit - netProfitBg, netProfitBg)

  const tradingIncomeRows = plRows
    .filter((r) => r.category === "TRADING_INCOME")
    .map((r) => {
      const actual = monthAmountForRow(r, selectedMonth)
      const fc = monthAmountForRow(fcRows.find((fr) => fr.rowCode === r.rowCode), selectedMonth)
      const v = actual - fc
      return { name: r.rowName, actual, forecast: fc, variance: v, variancePct: variancePct(v, fc) }
    })

  // Favourable direction: income up = green, expenses down = green.
  const incomeClass = (v) => (v >= 0 ? "text-emerald-600" : "text-red-600")
  const expenseClass = (v) => (v <= 0 ? "text-emerald-600" : "text-red-600")

  return (
    <div className="p-4 space-y-6 overflow-auto h-full">
      {/* Net Profit hero card */}
      <div className="bg-linear-to-r from-indigo-900 to-indigo-700 rounded-xl p-6 text-white">
        <div className="text-xs opacity-70 uppercase">{fmtMonthLong(selectedMonth)} Net Profit</div>
        <div className="text-3xl font-bold mt-1">${Math.round(netProfit).toLocaleString()}</div>
        <span
          className={`inline-block mt-2 text-xs rounded-full px-2 py-0.5 ${
            netProfitVsBudgetPct >= 0 ? "bg-emerald-500/20 text-emerald-300" : "bg-red-500/20 text-red-300"
          }`}
        >
          {netProfitVsBudgetPct >= 0 ? "▲" : "▼"} {fmtPct(netProfitVsBudgetPct)} vs Budget
        </span>
        <div className="flex gap-8 mt-4 text-xs opacity-70">
          <div>FORECAST<div className="text-white text-sm font-semibold">${Math.round(netProfitFc).toLocaleString()}</div></div>
          <div>VARIANCE<div className="text-white text-sm font-semibold">${Math.round(netProfitVsForecast).toLocaleString()}</div></div>
          <div>NP MARGIN<div className="text-white text-sm font-semibold">{(npMargin * 100).toFixed(1)}%</div></div>
        </div>
      </div>

      <div>
        <h2 className="text-sm font-bold mb-2">MONTH-OVER-MONTH — ACTUAL VS FORECAST VS BUDGET</h2>
        {months.length === 0 ? (
          <p className="text-sm text-slate-500">No monthly data available.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm border-collapse">
              <thead>
                <tr className="text-xs text-slate-500 border-b">
                  <th className="text-left py-2 pr-4 sticky left-0 bg-white">LINE ITEM</th>
                  <th className="text-left py-2 pr-4">SOURCE</th>
                  {months.map((m) => (
                    <th key={m} className="text-right py-2 px-3 whitespace-nowrap">{fmtMonth(m)}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {LINE_ITEMS.map((li) =>
                  SOURCES.map((src, idx) => (
                    <tr
                      key={`${li.key}-${src}`}
                      className={`${idx === 0 ? "border-t" : ""} ${li.strong ? "bg-emerald-50" : ""}`}
                    >
                      {idx === 0 && (
                        <td
                          rowSpan={SOURCES.length}
                          className={`py-1 pr-4 align-top sticky left-0 ${li.strong ? "bg-emerald-50 font-bold" : "bg-white font-medium"}`}
                        >
                          {li.label}
                        </td>
                      )}
                      <td className="py-1 pr-4 text-xs text-slate-500">{src}</td>
                      {months.map((m, i) => (
                        <td key={m} className="py-1 px-3 text-right font-mono whitespace-nowrap">
                          {fmt(series[src][i][li.key])}
                        </td>
                      ))}
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Single-month detail: Trading Income accounts + subtotals */}
      <div>
        <h2 className="text-sm font-bold mb-2">{fmtMonthLong(selectedMonth).toUpperCase()} — ACTUAL VS FORECAST</h2>
        <table className="w-full text-sm">
          <thead>
            <tr className="text-xs text-slate-500 text-left border-b">
              <th className="py-2">ACCOUNT</th>
              <th className="text-right py-2">ACTUAL</th>
              <th className="text-right py-2">FORECAST</th>
              <th className="text-right py-2">VARIANCE</th>
              <th className="text-right py-2">VAR %</th>
            </tr>
          </thead>
          <tbody>
            <tr><td colSpan={5} className="text-xs font-semibold text-slate-500 pt-3">TRADING INCOME</td></tr>
            {tradingIncomeRows.map((r) => (
              <tr key={r.name}>
                <td className="py-1">{r.name}</td>
                <td className="text-right font-mono">{fmt(r.actual)}</td>
                <td className="text-right font-mono">{fmt(r.forecast)}</td>
                <td className={`text-right font-mono ${incomeClass(r.variance)}`}>{fmt(r.variance)}</td>
                <td className={`text-right font-mono ${incomeClass(r.variancePct)}`}>{fmtPct(r.variancePct)}</td>
              </tr>
            ))}
            <tr className="bg-emerald-50 font-bold">
              <td className="py-1">Total Trading Income</td>
              <td className="text-right font-mono">{fmt(revenue)}</td>
              <td className="text-right font-mono">{fmt(revenueFc)}</td>
              <td className="text-right font-mono">{fmt(revenue - revenueFc)}</td>
              <td className="text-right font-mono">{fmtPct(variancePct(revenue - revenueFc, revenueFc))}</td>
            </tr>

            <tr><td colSpan={5} className="text-xs font-semibold text-slate-500 pt-3">COST OF SALES</td></tr>
            <tr>
              <td className="py-1">Cost of Sales</td>
              <td className="text-right font-mono">{fmt(cos)}</td>
              <td className="text-right font-mono">{fmt(cosFc)}</td>
              <td className={`text-right font-mono ${expenseClass(cos - cosFc)}`}>{fmt(cos - cosFc)}</td>
              <td className={`text-right font-mono ${expenseClass(cos - cosFc)}`}>{fmtPct(variancePct(cos - cosFc, cosFc))}</td>
            </tr>
            <tr className="bg-emerald-50 font-bold">
              <td className="py-1">Gross Profit</td>
              <td className="text-right font-mono">{fmt(grossProfit)}</td>
              <td className="text-right font-mono">{fmt(grossProfitFc)}</td>
              <td className="text-right font-mono">{fmt(grossProfit - grossProfitFc)}</td>
              <td className="text-right font-mono">{fmtPct(variancePct(grossProfit - grossProfitFc, grossProfitFc))}</td>
            </tr>

            <tr><td colSpan={5} className="text-xs font-semibold text-slate-500 pt-3">OPERATING EXPENSES</td></tr>
            <tr>
              <td className="py-1">Operating Expenses</td>
              <td className="text-right font-mono">{fmt(opex)}</td>
              <td className="text-right font-mono">{fmt(opexFc)}</td>
              <td className={`text-right font-mono ${expenseClass(opex - opexFc)}`}>{fmt(opex - opexFc)}</td>
              <td className={`text-right font-mono ${expenseClass(opex - opexFc)}`}>{fmtPct(variancePct(opex - opexFc, opexFc))}</td>
            </tr>
            <tr className="bg-emerald-50 font-bold">
              <td className="py-1">Net Profit</td>
              <td className="text-right font-mono">{fmt(netProfit)}</td>
              <td className="text-right font-mono">{fmt(netProfitFc)}</td>
              <td className="text-right font-mono">{fmt(netProfit - netProfitFc)}</td>
              <td className="text-right font-mono">{fmtPct(variancePct(netProfit - netProfitFc, netProfitFc))}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  )
}

export default MoMPage
