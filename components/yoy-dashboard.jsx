import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { NetProfitTrendChart } from "@/components/charts";
import { fmtAmount, fmtCurrency, fmtPct, fmtMonthYear } from "@/lib/format";

const COLSPAN = 8;

function EmptyState({ month }) {
  return (
    <div className="mx-auto max-w-3xl">
      <Card className="mt-12">
        <CardHeader>
          <CardTitle className="text-indigo-900">No P&amp;L data yet</CardTitle>
          <CardDescription>
            No P&amp;L report has been uploaded{month ? ` for ${fmtMonthYear(month)}` : ""} yet.
            Upload Actual / Budget / Forecast via Reference &rarr; Uploads to populate the
            YoY view.
          </CardDescription>
        </CardHeader>
      </Card>
    </div>
  );
}

// Colour a variance: favourable = green, unfavourable = red. For expenses,
// higher-than-comparator is unfavourable (inverted).
function varClass(v, expense) {
  if (v == null || v === 0) return "text-slate-400";
  const favourable = expense ? v < 0 : v > 0;
  return favourable ? "text-emerald-600" : "text-red-600";
}

// A P&L line across all 8 columns: Forecast | Budget | Fav/Unfav $ | Fav/Unfav % |
// FY2025 | Inc/Dec $ | Inc/Dec %.
function Row({ label, forecast, budget, fy2025, expense = false, variant }) {
  const favUnfav = budget == null ? null : forecast - budget;
  const favUnfavPct = budget ? (forecast - budget) / Math.abs(budget) : null;
  const incDec = fy2025 == null ? null : forecast - fy2025;
  const incDecPct = fy2025 ? (forecast - fy2025) / Math.abs(fy2025) : null;

  const rowClass =
    variant === "total"
      ? "bg-emerald-50 font-bold text-emerald-800 hover:bg-emerald-50"
      : variant === "net"
        ? "bg-indigo-950 font-bold text-white hover:bg-indigo-950"
        : "";
  const pad = variant ? "px-3 py-2" : "px-3 py-1.5";
  const muted = variant === "net" ? "text-indigo-200" : "text-slate-400";

  return (
    <TableRow className={rowClass}>
      <TableCell className={`${pad} ${variant ? "" : "pl-5"}`}>{label}</TableCell>
      <TableCell className={`${pad} border-l text-right tabular-nums`}>{fmtAmount(forecast)}</TableCell>
      <TableCell className={`${pad} text-right tabular-nums`}>
        {budget == null ? <span className={muted}>—</span> : fmtAmount(budget)}
      </TableCell>
      <TableCell className={`${pad} text-right tabular-nums ${variant ? "" : varClass(favUnfav, expense)}`}>
        {favUnfav == null ? <span className={muted}>—</span> : fmtAmount(favUnfav)}
      </TableCell>
      <TableCell className={`${pad} text-right tabular-nums ${variant ? "" : varClass(favUnfav, expense)}`}>
        {favUnfavPct == null ? <span className={muted}>—</span> : fmtPct(favUnfavPct * 100, { sign: true })}
      </TableCell>
      <TableCell className={`${pad} border-l text-right tabular-nums`}>
        {fy2025 == null ? <span className={muted}>—</span> : fmtAmount(fy2025)}
      </TableCell>
      <TableCell className={`${pad} text-right tabular-nums ${variant ? "" : varClass(incDec, expense)}`}>
        {incDec == null ? <span className={muted}>—</span> : fmtAmount(incDec)}
      </TableCell>
      <TableCell className={`${pad} text-right tabular-nums ${variant ? "" : varClass(incDec, expense)}`}>
        {incDecPct == null ? <span className={muted}>—</span> : fmtPct(incDecPct * 100, { sign: true })}
      </TableCell>
    </TableRow>
  );
}

function SectionHeader({ label }) {
  return (
    <TableRow className="bg-indigo-50/60 hover:bg-indigo-50/60">
      <TableCell colSpan={COLSPAN} className="px-3 py-1 text-[10px] font-bold uppercase tracking-wide text-indigo-900">
        {label}
      </TableCell>
    </TableRow>
  );
}

export default function YoYDashboard({ data, month }) {
  if (!data?.found) {
    return (
      <div className="h-svh space-y-4 overflow-y-auto p-4 pb-24">
        <div className="mx-auto max-w-7xl">
          <EmptyState month={month} />
        </div>
      </div>
    );
  }

  const { forecast, budget, fy2025, tradingIncome, trend } = data;
  const pick = (colObj, field) => (colObj ? colObj[field] : null);

  const revenue = forecast.revenue;
  const netProfit = forecast.netProfit;
  const vsBudgetPct = budget?.netProfit ? (netProfit - budget.netProfit) / Math.abs(budget.netProfit) : null;
  const gpMargin = revenue ? forecast.grossProfit / revenue : null;
  const npMargin = revenue ? netProfit / revenue : null;

  const otherIncomeShown =
    forecast.otherIncome !== 0 || (budget?.otherIncome ?? 0) !== 0 || (fy2025?.otherIncome ?? 0) !== 0;

  const kpis = [
    { label: "Total Revenue", value: fmtCurrency(revenue), meta: null },
    { label: "Gross Profit", value: fmtCurrency(forecast.grossProfit), meta: gpMargin == null ? "—" : `${(gpMargin * 100).toFixed(1)}% GP margin` },
    { label: "Operating Expenses", value: fmtCurrency(forecast.opex), meta: null },
    { label: "Net Profit", value: fmtCurrency(netProfit), meta: npMargin == null ? "—" : `${(npMargin * 100).toFixed(1)}% NP margin` },
  ];

  return (
    <div className="h-svh space-y-4 overflow-y-auto p-4 pb-24 text-xs">
      <div className="mx-auto max-w-7xl space-y-4">
        {/* Hero */}
        <div className="grid gap-3 lg:grid-cols-[2fr_1fr]">
          <div className="rounded-lg bg-linear-to-r from-indigo-950 to-blue-800 p-4 text-white shadow-sm">
            <p className="text-[10px] font-semibold uppercase tracking-wide text-indigo-200">Full-Year Net Profit</p>
            <p className="mt-0.5 text-lg font-bold tracking-tight">{fmtCurrency(netProfit)}</p>
            {vsBudgetPct != null && (
              <span
                className={`mt-2 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                  vsBudgetPct >= 0 ? "bg-emerald-500/20 text-emerald-300" : "bg-red-500/20 text-red-300"
                }`}
              >
                {vsBudgetPct >= 0 ? "▲" : "▼"} {fmtPct(vsBudgetPct * 100, { sign: true })} vs Budget
              </span>
            )}
            <div className="mt-3 flex flex-wrap gap-6">
              <div>
                <p className="text-[9px] font-semibold uppercase tracking-wide text-indigo-200">Revenue</p>
                <p className="text-sm font-bold">{fmtCurrency(revenue)}</p>
              </div>
              <div>
                <p className="text-[9px] font-semibold uppercase tracking-wide text-indigo-200">Gross Profit</p>
                <p className="text-sm font-bold">{fmtCurrency(forecast.grossProfit)}</p>
              </div>
              <div>
                <p className="text-[9px] font-semibold uppercase tracking-wide text-indigo-200">NP Margin</p>
                <p className="text-sm font-bold">{npMargin == null ? "—" : `${(npMargin * 100).toFixed(1)}%`}</p>
              </div>
            </div>
          </div>
          <Card className="justify-center py-2">
            <CardContent className="px-2">
              <NetProfitTrendChart trendData={trend} className="aspect-auto h-32 w-full" />
            </CardContent>
          </Card>
        </div>

        {/* KPI cards */}
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {kpis.map((kpi) => (
            <Card key={kpi.label} className="gap-0 py-3">
              <CardHeader className="px-4 pb-1">
                <CardDescription className="text-[10px] font-semibold uppercase tracking-wide">{kpi.label}</CardDescription>
                <CardTitle className="text-sm font-bold text-indigo-900">{kpi.value}</CardTitle>
              </CardHeader>
              {kpi.meta && (
                <CardContent className="px-4 text-[11px] text-muted-foreground">{kpi.meta}</CardContent>
              )}
            </Card>
          ))}
        </div>

        {/* Table */}
        <div className="rounded-xl bg-white p-3 text-[11px] shadow-sm ring-1 ring-slate-200">
          <header className="mb-3">
            <h1 className="text-sm font-bold tracking-wide text-indigo-900">
              {data.fyLabel} P&amp;L — ACTUAL + FORECAST VS FULL-YEAR BUDGET
            </h1>
            <p className="text-[11px] italic text-slate-500">
              Forecast = elapsed Actual + remaining-month Forecast · Budget = full-year ·{" "}
              {data.priorFyLabel} = prior full year
            </p>
          </header>

          <div className="rounded-lg ring-1 ring-slate-200">
            <Table className="text-[11px]">
              <TableHeader>
                <TableRow className="bg-slate-50 hover:bg-slate-50">
                  {["Account", "Forecast", "Budget", "Fav/Unfav", "Fav/Unfav %", data.priorFyLabel, `Inc/Dec vs ${data.priorFyShort}`, "Inc/Dec %"].map(
                    (h, i) => (
                      <TableHead
                        key={h}
                        className={`border-b px-3 text-[10px] font-semibold uppercase tracking-wide text-slate-500 ${
                          i === 0 ? "text-left" : "text-right"
                        } ${i === 1 || i === 5 ? "border-l" : ""}`}
                      >
                        {h}
                      </TableHead>
                    )
                  )}
                </TableRow>
              </TableHeader>
              <TableBody>
                <SectionHeader label="Trading Income" />
                {tradingIncome.map((a) => (
                  <Row key={a.name} label={a.name} forecast={a.forecast} budget={a.budget} fy2025={a.fy2025} />
                ))}
                <Row
                  label="Total Trading Income"
                  forecast={forecast.revenue}
                  budget={pick(budget, "revenue")}
                  fy2025={pick(fy2025, "revenue")}
                  variant="total"
                />

                <SectionHeader label="Cost of Sales" />
                <Row label="Cost of Sales" forecast={forecast.cos} budget={pick(budget, "cos")} fy2025={pick(fy2025, "cos")} expense />
                <Row
                  label="Gross Profit"
                  forecast={forecast.grossProfit}
                  budget={pick(budget, "grossProfit")}
                  fy2025={pick(fy2025, "grossProfit")}
                  variant="total"
                />

                {otherIncomeShown && (
                  <>
                    <SectionHeader label="Other Income" />
                    <Row label="Other Income" forecast={forecast.otherIncome} budget={pick(budget, "otherIncome")} fy2025={pick(fy2025, "otherIncome")} />
                  </>
                )}

                <SectionHeader label="Operating Expenses" />
                <Row label="Operating Expenses" forecast={forecast.opex} budget={pick(budget, "opex")} fy2025={pick(fy2025, "opex")} expense />
                <Row
                  label="Operating Profit"
                  forecast={forecast.operatingProfit}
                  budget={pick(budget, "operatingProfit")}
                  fy2025={pick(fy2025, "operatingProfit")}
                  variant="total"
                />
                <Row
                  label="Net Profit Before Tax"
                  forecast={forecast.netProfit}
                  budget={pick(budget, "netProfit")}
                  fy2025={pick(fy2025, "netProfit")}
                  variant="total"
                />
                <Row
                  label="Net Profit"
                  forecast={forecast.netProfit}
                  budget={pick(budget, "netProfit")}
                  fy2025={pick(fy2025, "netProfit")}
                  variant="net"
                />
              </TableBody>
            </Table>
          </div>
        </div>
      </div>
    </div>
  );
}
