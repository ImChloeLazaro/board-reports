"use client";

import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Legend, Cell } from "recharts";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { NetProfitTrendChart } from "@/components/charts";
import { fmtAmount, fmtCurrency, fmtPct, fmtMonthYear } from "@/lib/format";

const COLORS = ["#091FBE", "#F29033", "#10B981", "#8B5CF6", "#EC4899", "#06B6D4", "#F59E0B", "#6366F1", "#14B8A6"];
const IMPROVE = "#2f45c5"; // month improved on prior
const SLIP = "#f59e0b"; // month slipped vs prior

function varClass(v, expense) {
  if (v == null || v === 0) return "text-slate-400";
  const favourable = expense ? v < 0 : v > 0;
  return favourable ? "text-emerald-600" : "text-red-600";
}

// Compact tooltip for the stacked revenue chart: only non-zero lines (sorted),
// plus a total — avoids the giant default tooltip listing every service line.
function StackTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null;
  const items = payload.filter((p) => p.value).sort((a, b) => b.value - a.value);
  const total = payload.reduce((s, p) => s + (p.value || 0), 0);
  return (
    <div className="max-w-55 rounded-md border border-slate-200 bg-white/95 p-2 text-[10px] shadow-md">
      <div className="mb-1 font-semibold text-slate-700">{label}</div>
      <ul className="space-y-0.5">
        {items.map((p) => (
          <li key={p.name} className="flex items-center gap-1.5">
            <span className="size-2 shrink-0 rounded-sm" style={{ background: p.color || p.fill }} />
            <span className="truncate text-slate-600">{p.name}</span>
            <span className="ml-auto shrink-0 font-medium tabular-nums text-slate-800">{fmtCurrency(p.value)}</span>
          </li>
        ))}
      </ul>
      <div className="mt-1 flex justify-between border-t border-slate-100 pt-1 font-semibold text-slate-800">
        <span>Total</span>
        <span className="tabular-nums">{fmtCurrency(total)}</span>
      </div>
    </div>
  );
}

function EmptyState({ month }) {
  return (
    <div className="mx-auto max-w-3xl">
      <Card className="mt-12">
        <CardHeader>
          <CardTitle className="text-indigo-900">No P&amp;L data yet</CardTitle>
          <CardDescription>
            No P&amp;L report has been uploaded{month ? ` for ${fmtMonthYear(month)}` : ""} yet.
            Upload Actual / Budget / Forecast via Reference &rarr; Uploads to populate this view.
          </CardDescription>
        </CardHeader>
      </Card>
    </div>
  );
}

// A P&L line across the MoM comparison columns.
function Row({ label, actual, budget, forecast, priorYear, expense = false, variant }) {
  const favUnfav = budget == null ? null : actual - budget;
  const favPct = budget ? (actual - budget) / Math.abs(budget) : null;
  const variance = forecast == null ? null : actual - forecast;
  const varPct = forecast ? (actual - forecast) / Math.abs(forecast) : null;
  const incDec = priorYear == null ? null : actual - priorYear;
  const incDecPct = priorYear ? (actual - priorYear) / Math.abs(priorYear) : null;

  const rowClass =
    variant === "total"
      ? "bg-emerald-50 font-bold text-emerald-800"
      : variant === "net"
        ? "bg-indigo-950 font-bold text-white"
        : "border-b border-gray-100 hover:bg-gray-50";
  const pad = variant ? "px-3 py-2" : "px-3 py-1.5";
  const muted = variant === "net" ? "text-indigo-200" : "text-slate-400";
  const dash = <span className={muted}>—</span>;
  const money = (v) => (v == null ? dash : fmtAmount(v));
  const vc = (v) => (variant ? "" : varClass(v, expense));

  return (
    <tr className={rowClass}>
      <td className={`${pad} text-left ${variant ? "" : "text-gray-700"}`}>{label}</td>
      <td className={`${pad} text-right font-mono tabular-nums`}>{money(actual)}</td>
      <td className={`${pad} text-right font-mono tabular-nums`}>{money(budget)}</td>
      <td className={`${pad} text-right font-mono tabular-nums ${vc(favUnfav)}`}>{money(favUnfav)}</td>
      <td className={`${pad} text-right font-mono tabular-nums ${vc(favUnfav)}`}>{favPct == null ? dash : fmtPct(favPct * 100, { sign: true })}</td>
      <td className={`${pad} border-l text-right font-mono tabular-nums`}>{money(forecast)}</td>
      <td className={`${pad} text-right font-mono tabular-nums ${vc(variance)}`}>{money(variance)}</td>
      <td className={`${pad} text-right font-mono tabular-nums ${vc(variance)}`}>{varPct == null ? dash : fmtPct(varPct * 100, { sign: true })}</td>
      <td className={`${pad} border-l text-right font-mono tabular-nums`}>{money(priorYear)}</td>
      <td className={`${pad} text-right font-mono tabular-nums ${vc(incDec)}`}>{money(incDec)}</td>
      <td className={`${pad} text-right font-mono tabular-nums ${vc(incDec)}`}>{incDecPct == null ? dash : fmtPct(incDecPct * 100, { sign: true })}</td>
      <td className={`${pad} border-l text-left ${muted}`}>—</td>
    </tr>
  );
}

function SectionRow({ label, span }) {
  return (
    <tr className="bg-indigo-50/70">
      <td colSpan={span} className="px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider text-indigo-800">
        {label}
      </td>
    </tr>
  );
}

export default function MoMDashboard({ data, month }) {
  if (!data?.found) {
    return (
      <div className="h-svh space-y-4 overflow-y-auto p-4 pb-24">
        <div className="mx-auto max-w-7xl">
          <EmptyState month={month} />
        </div>
      </div>
    );
  }

  const { actual, budget, forecast, priorYear, tradingIncome, serviceLines, monthLabel, priorMonthLabel, priorFyLabel, fyShort, priorFyShort } = data;
  const pick = (col, f) => (col ? col[f] : null);
  const pct = (a, b) => (b ? (a - b) / Math.abs(b) : null);

  const revenue = actual.revenue;
  const gpMargin = revenue ? actual.grossProfit / revenue : null;
  const npMargin = revenue ? actual.netProfit / revenue : null;
  const npVsBudget = pct(actual.netProfit, budget?.netProfit);

  const SPAN = 12;

  const kpis = [
    { label: "Total Revenue", value: fmtCurrency(revenue), vs: pct(revenue, budget?.revenue), meta: null },
    { label: "Gross Profit", value: fmtCurrency(actual.grossProfit), vs: pct(actual.grossProfit, budget?.grossProfit), meta: gpMargin == null ? null : `GP margin ${(gpMargin * 100).toFixed(1)}%` },
    { label: "Operating Expenses", value: fmtCurrency(actual.opex), vs: pct(actual.opex, budget?.opex), expense: true, meta: null },
    { label: "Net Profit", value: fmtCurrency(actual.netProfit), vs: npVsBudget, meta: npMargin == null ? null : `NP margin ${(npMargin * 100).toFixed(1)}%` },
  ];

  // Colour MoM revenue bars: improve (darker) vs slip (orange) relative to prior month.
  const barFill = (i) => (i === 0 || data.revenueTrend[i].revenue >= data.revenueTrend[i - 1].revenue ? IMPROVE : SLIP);

  return (
    <div className="h-svh space-y-4 overflow-y-auto p-4 pb-24 text-xs">
      <div className="mx-auto max-w-7xl space-y-4">
        {/* Hero */}
        <div className="grid gap-3 lg:grid-cols-[2fr_1fr]">
          <div className="rounded-lg bg-linear-to-r from-indigo-950 to-blue-800 p-4 text-white shadow-sm">
            <p className="text-[10px] font-semibold uppercase tracking-wide text-indigo-200">Net Profit — {monthLabel}</p>
            <p className="mt-0.5 text-2xl font-bold tracking-tight">{fmtCurrency(actual.netProfit)}</p>
            {npVsBudget != null && (
              <span
                className={`mt-2 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                  npVsBudget >= 0 ? "bg-emerald-500/20 text-emerald-300" : "bg-red-500/20 text-red-300"
                }`}
              >
                {npVsBudget >= 0 ? "▲" : "▼"} {fmtPct(npVsBudget * 100, { sign: true })} vs Budget
              </span>
            )}
            <div className="mt-3 flex flex-wrap gap-6">
              <div>
                <p className="text-[9px] uppercase tracking-wide text-indigo-200">Revenue</p>
                <p className="text-sm font-bold">{fmtCurrency(revenue)}</p>
              </div>
              <div>
                <p className="text-[9px] uppercase tracking-wide text-indigo-200">Gross Profit</p>
                <p className="text-sm font-bold">{fmtCurrency(actual.grossProfit)}</p>
              </div>
              <div>
                <p className="text-[9px] uppercase tracking-wide text-indigo-200">GP Margin</p>
                <p className="text-sm font-bold">{gpMargin == null ? "—" : `${(gpMargin * 100).toFixed(1)}%`}</p>
              </div>
            </div>
          </div>
          <Card className="justify-center py-2">
            <CardContent className="px-2">
              <NetProfitTrendChart trendData={data.npTrend} className="aspect-auto h-32 w-full" />
            </CardContent>
          </Card>
        </div>

        {/* KPI cards */}
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {kpis.map((kpi) => (
            <Card key={kpi.label} className="gap-0 py-3">
              <CardHeader className="px-4 pb-1">
                <CardDescription className="text-[10px] font-semibold uppercase tracking-wide">{kpi.label}</CardDescription>
                <CardTitle className="text-base font-bold text-indigo-900">{kpi.value}</CardTitle>
              </CardHeader>
              <CardContent className="px-4">
                {kpi.vs != null && (
                  <span
                    className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                      varClass(kpi.expense ? -kpi.vs : kpi.vs, false) === "text-emerald-600"
                        ? "bg-emerald-100 text-emerald-700"
                        : "bg-red-100 text-red-700"
                    }`}
                  >
                    {fmtPct(kpi.vs * 100, { sign: true })} vs Budget
                  </span>
                )}
                {kpi.meta && <p className="mt-1 text-[10px] text-muted-foreground">{kpi.meta}</p>}
              </CardContent>
            </Card>
          ))}
        </div>

        {/* Charts */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <Card className="py-4">
            <CardHeader className="px-4">
              <CardTitle className="text-xs font-bold uppercase tracking-wide text-indigo-900">Revenue — Month-on-Month</CardTitle>
              <CardDescription className="text-[11px] italic">Bars darken when the month improves; orange when it slips</CardDescription>
            </CardHeader>
            <CardContent className="px-4">
              <div className="h-52">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.revenueTrend}>
                    <XAxis dataKey="month" tick={{ fontSize: 10 }} />
                    <YAxis tick={{ fontSize: 9 }} tickFormatter={(v) => `$${Math.round(v / 1000)}k`} />
                    <Tooltip formatter={(v) => fmtCurrency(v)} />
                    <Bar dataKey="revenue" name="Revenue" radius={[3, 3, 0, 0]}>
                      {data.revenueTrend.map((_, i) => (
                        <Cell key={i} fill={barFill(i)} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </CardContent>
          </Card>

          <Card className="py-4">
            <CardHeader className="px-4">
              <CardTitle className="text-xs font-bold uppercase tracking-wide text-indigo-900">Revenue Mix — Monthly Stack</CardTitle>
              <CardDescription className="text-[11px] italic">Stacked monthly revenue by service line</CardDescription>
            </CardHeader>
            <CardContent className="px-4">
              <div className="h-52">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.mixStack}>
                    <XAxis dataKey="month" tick={{ fontSize: 10 }} />
                    <YAxis tick={{ fontSize: 9 }} tickFormatter={(v) => `$${Math.round(v / 1000)}k`} />
                    <Tooltip content={<StackTooltip />} />
                    <Legend wrapperStyle={{ fontSize: 9 }} />
                    {serviceLines.map((name, i) => (
                      <Bar key={name} dataKey={name} stackId="rev" fill={COLORS[i % COLORS.length]} />
                    ))}
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* P&L table */}
        <div className="rounded-xl bg-white p-3 shadow-sm ring-1 ring-slate-200">
          <header className="mb-3">
            <h1 className="text-sm font-bold tracking-wide text-indigo-900">{monthLabel} P&amp;L</h1>
            <p className="text-[11px] italic text-slate-500">
              Actual vs Budget vs Forecast vs Same Month {priorFyLabel} — single-month figures
            </p>
          </header>
          <div className="overflow-x-auto rounded-lg ring-1 ring-slate-200">
            <table className="w-full whitespace-nowrap">
              <thead>
                <tr className="bg-slate-50">
                  {[
                    "Account", "Actual", "Budget", "Fav/Unfav", "Fav/Unfav %",
                    "Forecast", "Var (Act vs Fcst)", "Var %",
                    `${priorMonthLabel} (${priorFyLabel})`, `Inc/Dec ${fyShort} vs ${priorFyShort}`, "Inc/Dec %", "Remarks",
                  ].map((h, i) => (
                    <th
                      key={h}
                      className={`border-b px-3 py-2 text-[10px] font-semibold uppercase tracking-wide text-slate-500 ${
                        i === 0 ? "text-left" : "text-right"
                      } ${i === 5 || i === 8 || i === 11 ? "border-l" : ""}`}
                    >
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                <SectionRow label="Trading Income" span={SPAN} />
                {tradingIncome.map((a) => (
                  <Row key={a.name} label={a.name} actual={a.actual} budget={a.budget} forecast={a.forecast} priorYear={a.priorYear} />
                ))}
                <Row label="Total Trading Income" actual={actual.revenue} budget={pick(budget, "revenue")} forecast={pick(forecast, "revenue")} priorYear={pick(priorYear, "revenue")} variant="total" />

                <SectionRow label="Cost of Sales" span={SPAN} />
                <Row label="Cost of Sales" actual={actual.cos} budget={pick(budget, "cos")} forecast={pick(forecast, "cos")} priorYear={pick(priorYear, "cos")} expense />
                <Row label="Gross Profit" actual={actual.grossProfit} budget={pick(budget, "grossProfit")} forecast={pick(forecast, "grossProfit")} priorYear={pick(priorYear, "grossProfit")} variant="total" />

                {(actual.otherIncome !== 0 || (budget?.otherIncome ?? 0) !== 0) && (
                  <>
                    <SectionRow label="Other Income" span={SPAN} />
                    <Row label="Other Income" actual={actual.otherIncome} budget={pick(budget, "otherIncome")} forecast={pick(forecast, "otherIncome")} priorYear={pick(priorYear, "otherIncome")} />
                  </>
                )}

                <SectionRow label="Operating Expenses" span={SPAN} />
                <Row label="Operating Expenses" actual={actual.opex} budget={pick(budget, "opex")} forecast={pick(forecast, "opex")} priorYear={pick(priorYear, "opex")} expense />
                <Row label="Operating Profit" actual={actual.operatingProfit} budget={pick(budget, "operatingProfit")} forecast={pick(forecast, "operatingProfit")} priorYear={pick(priorYear, "operatingProfit")} variant="total" />
                <Row label="Net Profit" actual={actual.netProfit} budget={pick(budget, "netProfit")} forecast={pick(forecast, "netProfit")} priorYear={pick(priorYear, "netProfit")} variant="net" />
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
