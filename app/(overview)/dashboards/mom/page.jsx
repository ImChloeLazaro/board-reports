import prisma from "@/lib/db"

const selectedMonth = "2025-07" // JUL 2025

// --- Board-report formatting (mirrors prototype Board_Report.html) ---
// Rounds, thousands-separated, negatives in parens, zero/null → em dash
// (unless dashZero is false, e.g. for KPI tiles that show a literal "0").
function fmtMoney(v, dashZero = true) {
  if (v == null) return "—"
  const r = Math.round(v)
  if (r === 0) return dashZero ? "—" : "0"
  if (r < 0) return "(" + Math.abs(r).toLocaleString() + ")"
  return r.toLocaleString()
}

function fmtPct(v) {
  if (v == null) return "—"
  const sign = v >= 0 ? "+" : ""
  return sign + (v * 100).toFixed(1) + "%"
}

// Revenue is favourable when actual >= forecast; expenses when actual <= forecast.
function isFavourable(variance, favDir) {
  return favDir === "lower" ? variance <= 0 : variance >= 0
}

// Ratio arranged so positive is always favourable; null hides the KPI pill when
// the comparator is zero/missing (matches the prototype's KPI behaviour).
function favRatio(numerator, denominator) {
  if (!denominator) return null
  const v = numerator / denominator
  return Number.isFinite(v) ? v : null
}

function fmtMargin(num, denom) {
  if (!denom) return "—"
  const v = (num / denom) * 100
  return Number.isFinite(v) ? v.toFixed(1) + "%" : "—"
}

function periodLabel(ym) {
  const d = new Date(ym + "-01")
  if (isNaN(d.getTime())) return ym
  return d.toLocaleDateString("en-US", { month: "short", year: "numeric" }).toUpperCase()
}

// --- Prisma report helpers ---
function monthAmountForRow(row, month) {
  if (!row) return 0
  return row.values.filter((v) => v.columnName === month).reduce((s, v) => s + Number(v.amount), 0)
}

function monthAmountForCategory(rows, category, month) {
  return rows
    .filter((r) => r.category === category)
    .reduce((sum, r) => sum + monthAmountForRow(r, month), 0)
}

// Per-account line items for a category: actual (P&L) vs forecast.
// Matched by rowName — P&L rows carry no rowCode, so a code-based join misses.
const normName = (s) => (s || "").toLowerCase().trim()
function categoryLineItems(plRows, fcRows, category, month) {
  return plRows
    .filter((r) => r.category === category)
    .map((r) => ({
      name: r.rowName,
      actual: monthAmountForRow(r, month),
      forecast: monthAmountForRow(
        fcRows.find((fr) => normName(fr.rowName) === normName(r.rowName)),
        month,
      ),
    }))
}

const cell = "px-3.5 py-[9px] border-b border-[#e5e7eb] tabular-nums"

function DataRow({ name, actual, forecast, favDir = "higher", variant = "item" }) {
  const variance = actual - forecast
  const varPct = forecast ? variance / forecast : 0
  const fav = isFavourable(variance, favDir)

  console.log({forecast})
  const rowClass = {
    item: "",
    subtotal: "font-bold bg-[#fafbfc] [&>td]:border-t [&>td]:border-t-[#0F1B6B]",
    gp: "font-extrabold bg-[#ecfdf5] text-[#065f46] text-[13.5px] [&>td]:border-t-2 [&>td]:border-b-2 [&>td]:border-[#059669]",
    np: "font-extrabold bg-[#0F1B6B] text-white text-[15px] tracking-[.2px]",
  }[variant]

  // Net Profit row keeps its white text; other rows colour the variance cells.
  const varColor =
    variant === "np" ? "" : fav ? "text-[#059669] font-bold" : "text-[#dc2626] font-bold"

  return (
    <tr className={rowClass}>
      <td className={`${cell} text-left text-[#1a1a1a]`}>{name}</td>
      <td className={`${cell} text-right`}>{fmtMoney(actual)}</td>
      <td className={`${cell} text-right`}>{fmtMoney(forecast)}</td>
      <td className={`${cell} text-right ${varColor}`}>{fmtMoney(variance)}</td>
      <td className={`${cell} text-right ${varColor}`}>{fmtPct(varPct)}</td>
    </tr>
  )
}

function KpiTile({ label, value, ratio, subLabel, subValue }) {
  const showPill = ratio != null
  const fav = ratio >= 0
  return (
    <div className="bg-white border border-[#e5e7eb] rounded-[10px] px-3.5 py-3 border-t-[3px] border-t-[#091FBE] shadow-[0_1px_4px_rgba(15,27,107,.04)]">
      <div className="text-[10px] uppercase tracking-[.6px] text-[#6b7280] font-bold mb-1">
        {label}
      </div>
      <div className="text-[22px] font-extrabold text-[#0F1B6B] leading-[1.05] tracking-[-.4px] tabular-nums">
        ${value}
      </div>
      {showPill && (
        <div
          className={`text-[11px] font-bold mt-1.5 inline-block px-2 py-0.5 rounded-full ${
            fav ? "text-[#065f46] bg-[#ecfdf5]" : "text-[#991b1b] bg-[#fef2f2]"
          }`}
        >
          {fmtPct(ratio)} vs Forecast
        </div>
      )}
      {subLabel && (
        <div className="flex justify-between text-[10px] text-[#6b7280] mt-1.5 border-t border-dashed border-[#e5e7eb] pt-[5px]">
          <span>{subLabel}</span>
          <strong className="text-[#0F1B6B] font-bold">{subValue}</strong>
        </div>
      )}
    </div>
  )
}

function SectionHead({ label }) {
  return (
    <tr>
      <td
        colSpan={5}
        className="px-3.5 pt-[13px] pb-[9px] font-extrabold uppercase text-[11px] tracking-wide text-[#091FBE] bg-[#eff1ff] border-t border-b border-[#c7d2fe]"
      >
        {label}
      </td>
    </tr>
  )
}

const MoMPage = async () => {
  const include = { rows: { include: { values: true } } }
  const [profitLoss, forecast] = await Promise.all([
    prisma.report.findFirst({ where: { type: "PROFIT_LOSS" }, orderBy: { createdAt: "desc" }, include }),
    prisma.report.findFirst({ where: { type: "FORECAST" }, orderBy: { createdAt: "desc" }, include }),
  ])

  console.log({ "forecast": forecast?.rows?.map(r => ({ rowCode: r.rowCode, rowName: r.rowName, values: r.values.map(v => ({ columnName: v.columnName, amount: v.amount })) })) })
  const plRows = profitLoss?.rows || []
  const fcRows = forecast?.rows || []

  // Grouped line items per category.
  const groups = {
    TRADING_INCOME: categoryLineItems(plRows, fcRows, "TRADING_INCOME", selectedMonth),
    COST_OF_SALES: categoryLineItems(plRows, fcRows, "COST_OF_SALES", selectedMonth),
    OTHER_INCOME: categoryLineItems(plRows, fcRows, "OTHER_INCOME", selectedMonth),
    OPERATING_EXPENSES: categoryLineItems(plRows, fcRows, "OPERATING_EXPENSES", selectedMonth),
    INCOME_TAX: categoryLineItems(plRows, fcRows, "INCOME_TAX", selectedMonth),
  }

  const revA = monthAmountForCategory(plRows, "TRADING_INCOME", selectedMonth)
  const revF = monthAmountForCategory(fcRows, "TRADING_INCOME", selectedMonth)
  const cosA = monthAmountForCategory(plRows, "COST_OF_SALES", selectedMonth)
  const cosF = monthAmountForCategory(fcRows, "COST_OF_SALES", selectedMonth)
  const oiA = monthAmountForCategory(plRows, "OTHER_INCOME", selectedMonth)
  const oiF = monthAmountForCategory(fcRows, "OTHER_INCOME", selectedMonth)
  const opexA = monthAmountForCategory(plRows, "OPERATING_EXPENSES", selectedMonth)
  const opexF = monthAmountForCategory(fcRows, "OPERATING_EXPENSES", selectedMonth)
  const taxA = monthAmountForCategory(plRows, "INCOME_TAX", selectedMonth)
  const taxF = monthAmountForCategory(fcRows, "INCOME_TAX", selectedMonth)

  const gpA = revA - cosA
  const gpF = revF - cosF
  const npA = gpA + oiA - opexA - taxA
  const npF = gpF + oiF - opexF - taxF

  return (
    <div className="p-6 overflow-auto h-full">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 mb-3.5">
        <KpiTile
          label="Total Revenue"
          value={fmtMoney(revA, false)}
          ratio={favRatio(revA - revF, revF)}
        />
        <KpiTile
          label="Gross Profit"
          value={fmtMoney(gpA, false)}
          ratio={favRatio(gpA - gpF, gpF)}
          subLabel="GP Margin"
          subValue={fmtMargin(gpA, revA)}
        />
        <KpiTile
          label="Operating Expenses"
          value={fmtMoney(opexA, false)}
          ratio={favRatio(opexF - opexA, opexF)}
        />
        <KpiTile
          label="Net Profit"
          value={fmtMoney(npA, false)}
          ratio={favRatio(npA - npF, npF)}
          subLabel="NP Margin"
          subValue={fmtMargin(npA, revA)}
        />
      </div>

      <div className="rounded-lg border border-[#e5e7eb] overflow-hidden bg-white">
        <h3 className="px-3.5 py-4 font-bold uppercase text-[13px] tracking-wide text-[#0F1B6B]">
          {periodLabel(selectedMonth)} — Actual vs Forecast
        </h3>
        <table className="w-full border-collapse text-[13px]">
          <thead>
            <tr>
              <th className="px-3.5 py-3 text-left border-b-2 border-[#0F1B6B] font-bold text-[#0F1B6B] text-[10.5px] uppercase tracking-wider">
                Account
              </th>
              {["Actual", "Forecast", "Variance", "VAR %"].map((h) => (
                <th
                  key={h}
                  className="px-3.5 py-3 text-right border-b-2 border-[#0F1B6B] font-bold text-[#0F1B6B] text-[10.5px] uppercase tracking-wider"
                >
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            <SectionHead label="Trading Income" />
            {groups.TRADING_INCOME.map((r) => (
              <DataRow key={r.name} {...r} favDir="higher" />
            ))}
            <DataRow
              name="Total Trading Income"
              actual={revA}
              forecast={revF}
              favDir="higher"
              variant="subtotal"
            />

            <SectionHead label="Cost of Sales" />
            {groups.COST_OF_SALES.map((r) => (
              <DataRow key={r.name} {...r} favDir="lower" />
            ))}
            <DataRow
              name="Gross Profit"
              actual={gpA}
              forecast={gpF}
              favDir="higher"
              variant="gp"
            />

            {groups.OTHER_INCOME.length > 0 && (
              <>
                <SectionHead label="Other Income" />
                {groups.OTHER_INCOME.map((r) => (
                  <DataRow key={r.name} {...r} favDir="higher" />
                ))}
              </>
            )}

            <SectionHead label="Operating Expenses" />
            {groups.OPERATING_EXPENSES.map((r) => (
              <DataRow key={r.name} {...r} favDir="lower" />
            ))}

            {groups.INCOME_TAX.length > 0 && (
              <>
                <SectionHead label="Income Tax" />
                {groups.INCOME_TAX.map((r) => (
                  <DataRow key={r.name} {...r} favDir="lower" />
                ))}
              </>
            )}

            <DataRow
              name="Net Profit"
              actual={npA}
              forecast={npF}
              favDir="higher"
              variant="np"
            />
          </tbody>
        </table>
      </div>
    </div>
  )
}

export default MoMPage
