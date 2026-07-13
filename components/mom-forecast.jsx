"use client";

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
// Exact-to-the-cent amounts (2 dp), negatives in parentheses; currency for
// hero/KPI numbers. Shared so every dashboard formats identically.
import { fmtAmount as fmtNum, fmtCurrency as fmtDollar } from "@/lib/format";

const fmtPct = (v) => (v == null ? "—" : `${v >= 0 ? "+" : ""}${v.toFixed(1)}%`);

// Variance is favourable when income rises or expense falls.
const isFavourable = (variance, kind) => (kind === "expense" ? variance <= 0 : variance >= 0);

const badgeTone = {
  good: "bg-emerald-100 text-emerald-700",
  bad: "bg-red-100 text-red-700",
  neutral: "bg-slate-100 text-slate-500",
};

function monthLabel(ym) {
  if (!ym) return null;
  return new Date(ym + "-01").toLocaleDateString("en-AU", { month: "short", year: "numeric" });
}

// Account | Actual | Forecast | Variance | Var %.
function DataRow({ label, actual, forecast, variance, variancePct, kind = "income" }) {
  const varColor =
    variance == null
      ? "text-slate-400"
      : isFavourable(variance, kind)
        ? "text-emerald-600"
        : "text-red-600";
  return (
    <TableRow>
      <TableCell className="px-3 py-1 pl-5 text-xs">{label}</TableCell>
      <TableCell className="px-3 py-1 text-right text-xs tabular-nums">{fmtNum(actual)}</TableCell>
      <TableCell className="px-3 py-1 text-right text-xs text-slate-400 tabular-nums">
        {fmtNum(forecast)}
      </TableCell>
      <TableCell className={`px-3 py-1 text-right text-xs tabular-nums ${varColor}`}>
        {fmtNum(variance)}
      </TableCell>
      <TableCell className={`px-3 py-1 text-right text-xs tabular-nums ${varColor}`}>
        {fmtPct(variancePct)}
      </TableCell>
    </TableRow>
  );
}

function SectionRow({ label }) {
  return (
    <TableRow className="bg-indigo-50/60 hover:bg-indigo-50/60">
      <TableCell colSpan={5} className="px-3 py-1 text-[10px] font-bold uppercase tracking-wide text-indigo-900">
        {label}
      </TableCell>
    </TableRow>
  );
}

function TotalRow({ label, sub }) {
  return (
    <TableRow className="bg-emerald-50 text-xs font-bold text-emerald-800 hover:bg-emerald-50">
      <TableCell className="px-3 py-1.5">{label}</TableCell>
      <TableCell className="px-3 py-1.5 text-right tabular-nums">{fmtNum(sub.actual)}</TableCell>
      <TableCell className="px-3 py-1.5 text-right tabular-nums">{fmtNum(sub.forecast)}</TableCell>
      <TableCell className="px-3 py-1.5 text-right tabular-nums">{fmtNum(sub.variance)}</TableCell>
      <TableCell className="px-3 py-1.5 text-right tabular-nums">{fmtPct(sub.variancePct)}</TableCell>
    </TableRow>
  );
}

function EmptyState({ month }) {
  const label = monthLabel(month);
  return (
    <div className="h-svh space-y-4 overflow-y-auto p-4 pb-24">
      <div className="mx-auto max-w-3xl">
        <Card className="mt-12">
          <CardHeader>
            <CardTitle className="text-indigo-900">No data yet</CardTitle>
            <CardDescription>
              No Actual, Forecast, or Budget report has been uploaded
              {label ? ` for ${label}` : " for the selected month"} yet. Upload via Reference &rarr; Uploads,
              then return here.
            </CardDescription>
          </CardHeader>
        </Card>
      </div>
    </div>
  );
}

// KPI card badge tone: revenue/GP/NP favour higher; OpEx favours lower.
function kpiTone(vsBudgetPct, favourLower) {
  if (vsBudgetPct == null) return "neutral";
  const favourable = favourLower ? vsBudgetPct <= 0 : vsBudgetPct >= 0;
  return favourable ? "good" : "bad";
}

export default function MoMForecast({ data, month }) {
  if (!data) return <EmptyState month={month} />;

  const { subtotals, kpis, hero, missingPrincipals } = data;
  const label = monthLabel(data.reportingMonth);

  const kpiCards = [
    { key: "revenue", label: "Revenue", kpi: kpis.revenue, favourLower: false },
    { key: "grossProfit", label: "Gross Profit", kpi: kpis.grossProfit, favourLower: false },
    { key: "opex", label: "OpEx", kpi: kpis.opex, favourLower: true },
    { key: "netProfit", label: "Net Profit", kpi: kpis.netProfit, favourLower: false },
  ];

  const heroStats = [
    { label: "FORECAST", value: fmtDollar(hero.forecastNetProfit) },
    { label: "VARIANCE", value: fmtDollar(hero.variance) },
    { label: "NP MARGIN", value: hero.npMarginPct == null ? "—" : `${hero.npMarginPct.toFixed(1)}%` },
  ];

  const heroTone = kpiTone(hero.vsBudgetPct, false);

  // Data-completeness notes (CONSO omits principals with no upload for a type).
  const notes = [];
  if (!data.hasForecast) notes.push("No forecast uploaded for this month.");
  else if (missingPrincipals.forecast.length)
    notes.push(`Forecast CONSO excludes: ${missingPrincipals.forecast.join(", ")}.`);
  if (!data.hasBudget) notes.push("No budget uploaded — vs-Budget comparisons hidden.");
  else if (missingPrincipals.budget.length)
    notes.push(`Budget CONSO excludes: ${missingPrincipals.budget.join(", ")}.`);
  if (data.hasActual && missingPrincipals.actual.length)
    notes.push(`Actual CONSO excludes: ${missingPrincipals.actual.join(", ")}.`);

  return (
    <div className="h-svh space-y-4 overflow-y-auto p-4 pb-24">
      <div className="mx-auto max-w-7xl space-y-4">
        {/* Hero banner */}
        <div className="grid gap-3 lg:grid-cols-[2fr_1fr]">
          <div className="rounded-lg bg-linear-to-r from-indigo-950 to-blue-800 p-4 text-white shadow-sm">
            <p className="text-[10px] font-semibold uppercase tracking-wide text-indigo-200">
              {label} Net Profit
            </p>
            <p className="mt-0.5 text-xl font-bold tracking-tight">{fmtDollar(hero.netProfit)}</p>
            {hero.vsBudgetPct != null && (
              <span
                className={`mt-2 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[9px] font-semibold ${
                  heroTone === "good" ? "bg-emerald-500/20 text-emerald-300" : "bg-red-500/20 text-red-300"
                }`}
              >
                {hero.vsBudgetPct >= 0 ? "▲" : "▼"} {fmtPct(hero.vsBudgetPct)} vs Budget
              </span>
            )}
            <div className="mt-3 flex flex-wrap gap-5">
              {heroStats.map((s) => (
                <div key={s.label}>
                  <p className="text-[9px] font-semibold uppercase tracking-wide text-indigo-200">{s.label}</p>
                  <p className="text-xs font-bold">{s.value}</p>
                </div>
              ))}
            </div>
          </div>
          <Card className="justify-center py-2">
            <CardContent className="px-2">
              <NetProfitTrendChart trendData={data.monthlyTrend} className="aspect-auto h-32 w-full" />
            </CardContent>
          </Card>
        </div>

        {/* KPI cards */}
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {kpiCards.map(({ key, label: kpiLabel, kpi, favourLower }) => {
            const tone = kpiTone(kpi.vsBudgetPct, favourLower);
            return (
              <Card key={key} className="gap-0 py-2">
                <CardHeader className="px-3 pb-1">
                  <CardDescription className="text-[9px] font-semibold uppercase tracking-wide">
                    {kpiLabel}
                  </CardDescription>
                  <CardTitle className="text-base font-bold text-indigo-900">{fmtDollar(kpi.value)}</CardTitle>
                </CardHeader>
                <CardContent className="px-3">
                  <span className={`mt-1 inline-flex rounded-full px-2 py-0.5 text-[9px] font-semibold ${badgeTone[tone]}`}>
                    {kpi.vsBudgetPct == null ? "— vs Budget" : `${fmtPct(kpi.vsBudgetPct)} vs Budget`}
                  </span>
                  <div className="mt-2 flex items-center justify-between border-t border-dashed pt-1.5 text-[10px] text-muted-foreground">
                    <span>vs Forecast</span>
                    <span className="font-medium text-foreground">{fmtDollar(kpi.vsForecastValue)}</span>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>

        {/* Actual vs Forecast table */}
        <div className="rounded-xl bg-white p-3 shadow-sm ring-1 ring-slate-200">
          <header className="mb-3">
            <h1 className="text-sm font-bold tracking-wide text-indigo-900">
              {label ? label.toUpperCase() : ""} — ACTUAL VS FORECAST (CONSO)
            </h1>
            {notes.length > 0 && (
              <p className="mt-1 text-[11px] italic text-slate-500">{notes.join(" ")}</p>
            )}
          </header>

          <div className="rounded-lg ring-1 ring-slate-200">
            <Table>
              <TableHeader>
                <TableRow className="bg-slate-50 hover:bg-slate-50">
                  <TableHead className="h-8 px-3 text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                    Account
                  </TableHead>
                  {["Actual", "Forecast", "Variance", "Var %"].map((h) => (
                    <TableHead
                      key={h}
                      className="h-8 px-3 text-right text-[10px] font-semibold uppercase tracking-wide text-slate-500"
                    >
                      {h}
                    </TableHead>
                  ))}
                </TableRow>
              </TableHeader>

              <TableBody>
                <SectionRow label="Trading Income" />
                {data.tradingIncomeLineItems.map((r) => (
                  <DataRow
                    key={r.rowName}
                    label={r.rowName}
                    actual={r.actual}
                    forecast={r.forecast}
                    variance={r.variance}
                    variancePct={r.variancePct}
                    kind="income"
                  />
                ))}
                <TotalRow label="Total Trading Income" sub={subtotals.tradingIncome} />

                <SectionRow label="Cost of Sales" />
                <DataRow
                  label="Cost of Sales"
                  actual={subtotals.costOfSales.actual}
                  forecast={subtotals.costOfSales.forecast}
                  variance={subtotals.costOfSales.variance}
                  variancePct={subtotals.costOfSales.variancePct}
                  kind="expense"
                />
                <TotalRow label="Gross Profit" sub={subtotals.grossProfit} />

                <SectionRow label="Other Income" />
                <DataRow
                  label="Other Income"
                  actual={subtotals.otherIncome.actual}
                  forecast={subtotals.otherIncome.forecast}
                  variance={subtotals.otherIncome.variance}
                  variancePct={subtotals.otherIncome.variancePct}
                  kind="income"
                />

                <SectionRow label="Operating Expenses" />
                <DataRow
                  label="Operating Expenses"
                  actual={subtotals.operatingExpenses.actual}
                  forecast={subtotals.operatingExpenses.forecast}
                  variance={subtotals.operatingExpenses.variance}
                  variancePct={subtotals.operatingExpenses.variancePct}
                  kind="expense"
                />

                {/* Net Profit */}
                <TableRow className="bg-indigo-950 text-xs font-bold text-white hover:bg-indigo-950">
                  <TableCell className="px-3 py-2">Net Profit</TableCell>
                  <TableCell className="px-3 py-2 text-right tabular-nums">{fmtNum(subtotals.netProfit.actual)}</TableCell>
                  <TableCell className="px-3 py-2 text-right tabular-nums">{fmtNum(subtotals.netProfit.forecast)}</TableCell>
                  <TableCell className="px-3 py-2 text-right tabular-nums">{fmtNum(subtotals.netProfit.variance)}</TableCell>
                  <TableCell className="px-3 py-2 text-right tabular-nums">{fmtPct(subtotals.netProfit.variancePct)}</TableCell>
                </TableRow>
              </TableBody>
            </Table>
          </div>
        </div>
      </div>
    </div>
  );
}
