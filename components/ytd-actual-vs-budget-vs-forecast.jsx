"use client";

import Link from "next/link";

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

// Negatives are red (per spec) for amount cells.
const numClass = (n) => (n != null && n < 0 ? "text-red-600" : "");

// Variance % colour, following the accountant's favourable/unfavourable view.
// Revenue/profit: beating budget/forecast (positive variance) is favourable → green.
// Costs/expenses (`expense`): spending above budget/forecast (positive variance)
// is unfavourable → red; coming in under is favourable → green.
const pctClass = (v, expense = false) => {
  if (v == null || v === 0) return "text-slate-400";
  const favourable = expense ? v < 0 : v > 0;
  return favourable ? "text-emerald-600" : "text-red-600";
};

function monthLabel(ym) {
  if (!ym) return null;
  return new Date(ym + "-01").toLocaleDateString("en-AU", { month: "short", year: "numeric" });
}

// The five value cells (Actual | Budget | Forecast | vs Budget | vs Forecast).
// `colored` applies sign-based colours (line items only; totals inherit).
// `expense` flips variance colours for cost/expense rows (accountant's view).
function ValueCells({ v, hasBudget, hasForecast, pad, colored, expense }) {
  const budgetMissing = !hasBudget;
  const forecastMissing = !hasForecast;
  return (
    <>
      <TableCell className={`${pad} text-right tabular-nums ${colored ? numClass(v.ytdActual) : ""}`}>
        {fmtNum(v.ytdActual)}
      </TableCell>
      <TableCell className={`${pad} text-right tabular-nums ${budgetMissing ? "text-slate-400" : colored ? numClass(v.ytdBudget) : ""}`}>
        {budgetMissing ? "—" : fmtNum(v.ytdBudget)}
      </TableCell>
      <TableCell className={`${pad} text-right tabular-nums ${forecastMissing ? "text-slate-400" : colored ? numClass(v.ytdForecast) : ""}`}>
        {forecastMissing ? "—" : fmtNum(v.ytdForecast)}
      </TableCell>
      <TableCell className={`${pad} text-right tabular-nums ${budgetMissing ? "text-slate-400" : colored ? pctClass(v.vsBudgetPct, expense) : ""}`}>
        {budgetMissing ? "—" : fmtPct(v.vsBudgetPct)}
      </TableCell>
      <TableCell className={`${pad} text-right tabular-nums ${forecastMissing ? "text-slate-400" : colored ? pctClass(v.vsForecastPct, expense) : ""}`}>
        {forecastMissing ? "—" : fmtPct(v.vsForecastPct)}
      </TableCell>
    </>
  );
}

function DataRow({ label, v, hasBudget, hasForecast, expense }) {
  return (
    <TableRow>
      <TableCell className="px-3 py-1 pl-5 text-xs">{label}</TableCell>
      <ValueCells v={v} hasBudget={hasBudget} hasForecast={hasForecast} pad="px-3 py-1 text-xs" colored expense={expense} />
    </TableRow>
  );
}

function SectionRow({ label }) {
  return (
    <TableRow className="bg-indigo-50/60 hover:bg-indigo-50/60">
      <TableCell colSpan={6} className="px-3 py-1 text-[10px] font-bold uppercase tracking-wide text-indigo-900">
        {label}
      </TableCell>
    </TableRow>
  );
}

function TotalRow({ label, v, hasBudget, hasForecast }) {
  return (
    <TableRow className="bg-emerald-50 text-xs font-bold text-emerald-800 hover:bg-emerald-50">
      <TableCell className="px-3 py-1.5">{label}</TableCell>
      <ValueCells v={v} hasBudget={hasBudget} hasForecast={hasForecast} pad="px-3 py-1.5" colored={false} />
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
            <CardTitle className="text-indigo-900">No Actual data yet</CardTitle>
            <CardDescription>
              No P&amp;L (Actual) report has been uploaded for the financial year
              {label ? ` through ${label}` : ""} yet. Once Actuals exist, this page compares them to
              Budget and Forecast.{" "}
              <Link href="/upload/pl" className="font-medium text-indigo-600 underline">
                Upload a P&amp;L report
              </Link>
              .
            </CardDescription>
          </CardHeader>
        </Card>
      </div>
    </div>
  );
}

// KPI "vs Budget" chip: sign-based colour, or a muted "No budget" chip.
function budgetChip(vsBudgetPct, hasBudget) {
  if (!hasBudget) return { text: "No budget", cls: "bg-slate-100 text-slate-500" };
  if (vsBudgetPct == null) return { text: "— vs Budget", cls: "bg-slate-100 text-slate-500" };
  const cls =
    vsBudgetPct > 0
      ? "bg-emerald-100 text-emerald-700"
      : vsBudgetPct < 0
        ? "bg-red-100 text-red-700"
        : "bg-slate-100 text-slate-500";
  return { text: `${fmtPct(vsBudgetPct)} vs Budget`, cls };
}

export default function YTDActualVsBudgetVsForecast({ data, month }) {
  if (!data || !data.hasActual) return <EmptyState month={data?.reportingMonth ?? month} />;

  const { subtotals, kpis, hero, hasBudget, hasForecast, monthsWithMissingPrincipals } = data;

  const kpiCards = [
    { key: "revenue", label: "YTD Revenue", kpi: kpis.revenue, metaLabel: "YTD Forecast", meta: hasForecast ? fmtDollar(kpis.revenue.ytdForecast) : "—" },
    { key: "grossProfit", label: "YTD Gross Profit", kpi: kpis.grossProfit, metaLabel: "GP Margin", meta: kpis.grossProfit.gpMarginPct == null ? "—" : `${kpis.grossProfit.gpMarginPct.toFixed(1)}%` },
    { key: "opex", label: "YTD OpEx", kpi: kpis.opex, metaLabel: "YTD Forecast", meta: hasForecast ? fmtDollar(kpis.opex.ytdForecast) : "—" },
    { key: "netProfit", label: "YTD Net Profit", kpi: kpis.netProfit, metaLabel: "YTD Forecast", meta: hasForecast ? fmtDollar(kpis.netProfit.ytdForecast) : "—" },
  ];

  const heroStats = [
    { label: "BUDGET", value: hasBudget ? fmtDollar(hero.ytdBudgetNetProfit) : "—" },
    { label: "FORECAST", value: hasForecast ? fmtDollar(hero.ytdForecastNetProfit) : "—" },
    { label: "NP MARGIN", value: hero.npMarginPct == null ? "—" : `${hero.npMarginPct.toFixed(1)}%` },
  ];

  const heroChip = budgetChip(hero.vsBudgetPct, hasBudget);

  // Partial-data banner: months where Actual CONSO is missing principals.
  const actualGaps = monthsWithMissingPrincipals.actual;
  const gapDetail = actualGaps
    .map((g) => `${monthLabel(g.month)}: ${g.missing.join(", ")}`)
    .join(" · ");

  const showOtherIncome =
    (subtotals.otherIncome.ytdActual || 0) !== 0 ||
    (subtotals.otherIncome.ytdBudget || 0) !== 0 ||
    (subtotals.otherIncome.ytdForecast || 0) !== 0;

  return (
    <div className="h-svh space-y-4 overflow-y-auto p-4 pb-24">
      <div className="mx-auto max-w-7xl space-y-4">
        {/* Data-completeness banner */}
        {actualGaps.length > 0 && (
          <div
            className="rounded-md border border-amber-300 bg-amber-50 px-3 py-1.5 text-[11px] font-medium text-amber-700"
            title={gapDetail}
          >
            {actualGaps.length} month{actualGaps.length > 1 ? "s" : ""} have missing principal reports. YTD
            totals treat missing principals as 0. ({gapDetail})
          </div>
        )}
        {!hasBudget && (
          <div className="rounded-md border border-slate-300 bg-slate-50 px-3 py-1.5 text-[11px] font-medium text-slate-600">
            No Budget uploaded for this range — vs-Budget comparisons are hidden.
          </div>
        )}

        {/* Hero banner */}
        <div className="grid gap-3 lg:grid-cols-[2fr_1fr]">
          <div className="rounded-lg bg-linear-to-r from-indigo-950 to-blue-800 p-4 text-white shadow-sm">
            <p className="text-[10px] font-semibold uppercase tracking-wide text-indigo-200">YTD Net Profit</p>
            <p className="mt-0.5 text-xl font-bold tracking-tight">{fmtDollar(hero.ytdNetProfit)}</p>
            <span
              className={`mt-2 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[9px] font-semibold ${
                !hasBudget || hero.vsBudgetPct == null
                  ? "bg-white/15 text-indigo-100"
                  : hero.vsBudgetPct >= 0
                    ? "bg-emerald-500/20 text-emerald-300"
                    : "bg-red-500/20 text-red-300"
              }`}
            >
              {hasBudget && hero.vsBudgetPct != null
                ? `${hero.vsBudgetPct >= 0 ? "▲" : "▼"} ${fmtPct(hero.vsBudgetPct)} vs Budget`
                : "No budget"}
            </span>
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
          {kpiCards.map(({ key, label, kpi, metaLabel, meta }) => {
            const chip = budgetChip(kpi.vsBudgetPct, hasBudget);
            return (
              <Card key={key} className="gap-0 py-2">
                <CardHeader className="px-3 pb-1">
                  <CardDescription className="text-[9px] font-semibold uppercase tracking-wide">
                    {label}
                  </CardDescription>
                  <CardTitle className="text-base font-bold text-indigo-900">{fmtDollar(kpi.ytdActual)}</CardTitle>
                </CardHeader>
                <CardContent className="px-3">
                  <span className={`mt-1 inline-flex rounded-full px-2 py-0.5 text-[9px] font-semibold ${chip.cls}`}>
                    {chip.text}
                  </span>
                  <div className="mt-2 flex items-center justify-between border-t border-dashed pt-1.5 text-[10px] text-muted-foreground">
                    <span>{metaLabel}</span>
                    <span className="font-medium text-foreground">{meta}</span>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>

        {/* YTD Actual vs Budget vs Forecast table */}
        <div className="rounded-xl bg-white p-3 shadow-sm ring-1 ring-slate-200">
          <header className="mb-3">
            <h1 className="text-sm font-bold tracking-wide text-indigo-900">
              YTD ACTUAL VS BUDGET VS FORECAST
            </h1>
            <p className="text-[11px] italic text-slate-500">{data.fyRangeLabel}</p>
          </header>

          <div className="rounded-lg ring-1 ring-slate-200">
            <Table>
              <TableHeader>
                <TableRow className="bg-slate-50 hover:bg-slate-50">
                  <TableHead className="h-8 px-3 text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                    Account
                  </TableHead>
                  {["YTD Actual", "YTD Budget", "YTD Forecast", "vs Budget", "vs Forecast"].map((h) => (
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
                  <DataRow key={r.rowName} label={r.rowName} v={r} hasBudget={hasBudget} hasForecast={hasForecast} />
                ))}
                <TotalRow label="Total Trading Income" v={subtotals.tradingIncome} hasBudget={hasBudget} hasForecast={hasForecast} />

                <SectionRow label="Cost of Sales" />
                <DataRow label="Cost of Sales" v={subtotals.costOfSales} hasBudget={hasBudget} hasForecast={hasForecast} expense />
                <TotalRow label="Gross Profit" v={subtotals.grossProfit} hasBudget={hasBudget} hasForecast={hasForecast} />

                {showOtherIncome && (
                  <>
                    <SectionRow label="Other Income" />
                    <DataRow label="Other Income" v={subtotals.otherIncome} hasBudget={hasBudget} hasForecast={hasForecast} />
                  </>
                )}

                <SectionRow label="Operating Expenses" />
                <DataRow label="Operating Expenses" v={subtotals.operatingExpenses} hasBudget={hasBudget} hasForecast={hasForecast} expense />

                {/* Net Profit */}
                <TableRow className="bg-indigo-950 text-xs font-bold text-white hover:bg-indigo-950">
                  <TableCell className="px-3 py-2">Net Profit</TableCell>
                  <ValueCells
                    v={subtotals.netProfit}
                    hasBudget={hasBudget}
                    hasForecast={hasForecast}
                    pad="px-3 py-2"
                    colored={false}
                  />
                </TableRow>
              </TableBody>
            </Table>
          </div>
        </div>
      </div>
    </div>
  );
}
