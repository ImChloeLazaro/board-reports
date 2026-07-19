"use client";

import { AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer } from "recharts";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { fmtAmount, fmtCurrency, fmtPct, fmtMonthYear } from "@/lib/format";

function varClass(v, expense) {
  if (v == null || v === 0) return "text-slate-400";
  const favourable = expense ? v < 0 : v > 0;
  return favourable ? "text-emerald-600" : "text-red-600";
}

function EmptyState({ month }) {
  return (
    <div className="mx-auto max-w-3xl">
      <Card className="mt-12">
        <CardHeader>
          <CardTitle className="text-indigo-900">No P&amp;L data yet</CardTitle>
          <CardDescription>
            No P&amp;L report has been uploaded{month ? ` for ${fmtMonthYear(month)}` : ""} yet.
            Upload Actual and Budget via Reference &rarr; Uploads to populate this view.
          </CardDescription>
        </CardHeader>
      </Card>
    </div>
  );
}

function CumulativeArea({ data, color }) {
  return (
    <div className="h-52">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ left: 4, right: 12, top: 8 }}>
          <defs>
            <linearGradient id={`fill-${color.replace("#", "")}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor={color} stopOpacity={0.35} />
              <stop offset="95%" stopColor={color} stopOpacity={0.03} />
            </linearGradient>
          </defs>
          <XAxis dataKey="month" tick={{ fontSize: 10 }} tickLine={false} axisLine={false} />
          <YAxis tick={{ fontSize: 9 }} tickFormatter={(v) => `$${Math.round(v / 1000)}k`} width={44} />
          <Tooltip formatter={(v) => fmtCurrency(v)} />
          <Area type="monotone" dataKey="value" stroke={color} fill={`url(#fill-${color.replace("#", "")})`} strokeWidth={2} />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

// A YTD P&L line: Account | Actual | Budget | Fav/Unfav | Fav/Unfav % | FY2025 | Inc/Dec | Inc/Dec %.
function Row({ label, actual, budget, fy2025, expense = false, variant }) {
  const favUnfav = budget == null ? null : actual - budget;
  const favPct = budget ? (actual - budget) / Math.abs(budget) : null;
  const incDec = fy2025 == null ? null : actual - fy2025;
  const incDecPct = fy2025 ? (actual - fy2025) / Math.abs(fy2025) : null;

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
      <td className={`${pad} border-l text-right font-mono tabular-nums`}>{money(fy2025)}</td>
      <td className={`${pad} text-right font-mono tabular-nums ${vc(incDec)}`}>{money(incDec)}</td>
      <td className={`${pad} text-right font-mono tabular-nums ${vc(incDec)}`}>{incDecPct == null ? dash : fmtPct(incDecPct * 100, { sign: true })}</td>
    </tr>
  );
}

function SectionRow({ label }) {
  return (
    <tr className="bg-indigo-50/70">
      <td colSpan={8} className="px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider text-indigo-800">
        {label}
      </td>
    </tr>
  );
}

export default function YTDDashboard({ data, month }) {
  if (!data?.found) {
    return (
      <div className="h-svh space-y-4 overflow-y-auto p-4 pb-24">
        <div className="mx-auto max-w-7xl">
          <EmptyState month={month} />
        </div>
      </div>
    );
  }

  const { actual, budget, fy2025, tradingIncome, rangeLabel, priorFyLabel, priorFyShort } = data;
  const pick = (col, f) => (col ? col[f] : null);
  const pct = (a, b) => (b ? (a - b) / Math.abs(b) : null);

  const revenue = actual.revenue;
  const gpMargin = revenue ? actual.grossProfit / revenue : null;
  const npMargin = revenue ? actual.netProfit / revenue : null;
  const revVsBudget = pct(revenue, budget?.revenue);

  const kpis = [
    { label: "Total Revenue", value: fmtCurrency(revenue), meta: null },
    { label: "Gross Profit", value: fmtCurrency(actual.grossProfit), meta: gpMargin == null ? null : `GP margin ${(gpMargin * 100).toFixed(1)}%` },
    { label: "Operating Expenses", value: fmtCurrency(actual.opex), meta: null },
    { label: "Net Profit", value: fmtCurrency(actual.netProfit), meta: npMargin == null ? null : `NP margin ${(npMargin * 100).toFixed(1)}%` },
  ];

  return (
    <div className="h-svh space-y-4 overflow-y-auto p-4 pb-24 text-xs">
      <div className="mx-auto max-w-7xl space-y-4">
        {/* Hero */}
        <div className="grid gap-3 lg:grid-cols-[2fr_1fr]">
          <div className="rounded-lg bg-linear-to-r from-indigo-950 to-blue-800 p-4 text-white shadow-sm">
            <p className="text-[10px] font-semibold uppercase tracking-wide text-indigo-200">YTD Revenue</p>
            <p className="mt-0.5 text-2xl font-bold tracking-tight">{fmtCurrency(revenue)}</p>
            {revVsBudget != null && (
              <span
                className={`mt-2 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                  revVsBudget >= 0 ? "bg-emerald-500/20 text-emerald-300" : "bg-red-500/20 text-red-300"
                }`}
              >
                {revVsBudget >= 0 ? "▲" : "▼"} {fmtPct(revVsBudget * 100, { sign: true })} vs Budget
              </span>
            )}
            <div className="mt-3 flex flex-wrap gap-6">
              <div>
                <p className="text-[9px] uppercase tracking-wide text-indigo-200">YTD Gross Profit</p>
                <p className="text-sm font-bold">{fmtCurrency(actual.grossProfit)}</p>
              </div>
              <div>
                <p className="text-[9px] uppercase tracking-wide text-indigo-200">YTD Net Profit</p>
                <p className="text-sm font-bold">{fmtCurrency(actual.netProfit)}</p>
              </div>
              <div>
                <p className="text-[9px] uppercase tracking-wide text-indigo-200">GP Margin</p>
                <p className="text-sm font-bold">{gpMargin == null ? "—" : `${(gpMargin * 100).toFixed(1)}%`}</p>
              </div>
            </div>
          </div>
          <Card className="justify-center py-2">
            <CardContent className="px-2">
              <CumulativeArea data={data.revenueCumulative} color="#f59e0b" />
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
              {kpi.meta && <CardContent className="px-4 text-[10px] text-muted-foreground">{kpi.meta}</CardContent>}
            </Card>
          ))}
        </div>

        {/* Cumulative charts */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <Card className="py-4">
            <CardHeader className="px-4">
              <CardTitle className="text-xs font-bold uppercase tracking-wide text-indigo-900">YTD Revenue — Cumulative</CardTitle>
              <CardDescription className="text-[11px] italic">Running total through the FY</CardDescription>
            </CardHeader>
            <CardContent className="px-4">
              <CumulativeArea data={data.revenueCumulative} color="#2f45c5" />
            </CardContent>
          </Card>
          <Card className="py-4">
            <CardHeader className="px-4">
              <CardTitle className="text-xs font-bold uppercase tracking-wide text-indigo-900">YTD Net Profit — Cumulative</CardTitle>
              <CardDescription className="text-[11px] italic">Running total through the FY</CardDescription>
            </CardHeader>
            <CardContent className="px-4">
              <CumulativeArea data={data.npCumulative} color="#2f45c5" />
            </CardContent>
          </Card>
        </div>

        {/* YTD P&L table */}
        <div className="rounded-xl bg-white p-3 shadow-sm ring-1 ring-slate-200">
          <header className="mb-3">
            <h1 className="text-sm font-bold tracking-wide text-indigo-900">YEAR-TO-DATE P&amp;L · {rangeLabel}</h1>
            <p className="text-[11px] italic text-slate-500">
              All figures are YTD (Jul 1 through the reporting month). {priorFyLabel} column is the same YTD window for the prior FY.
            </p>
          </header>
          <div className="overflow-x-auto rounded-lg ring-1 ring-slate-200">
            <table className="w-full whitespace-nowrap">
              <thead>
                <tr className="bg-slate-50">
                  {["Account", "Actual", "Budget", "Fav/Unfav", "Fav/Unfav %", priorFyLabel, `Inc/Dec vs ${priorFyShort}`, "Inc/Dec %"].map((h, i) => (
                    <th
                      key={h}
                      className={`border-b px-3 py-2 text-[10px] font-semibold uppercase tracking-wide text-slate-500 ${
                        i === 0 ? "text-left" : "text-right"
                      } ${i === 5 ? "border-l" : ""}`}
                    >
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                <SectionRow label="Trading Income" />
                {tradingIncome.map((a) => (
                  <Row key={a.name} label={a.name} actual={a.actual} budget={a.budget} fy2025={a.fy2025} />
                ))}
                <Row label="Total Trading Income" actual={actual.revenue} budget={pick(budget, "revenue")} fy2025={pick(fy2025, "revenue")} variant="total" />

                <SectionRow label="Cost of Sales" />
                <Row label="Cost of Sales" actual={actual.cos} budget={pick(budget, "cos")} fy2025={pick(fy2025, "cos")} expense />
                <Row label="Gross Profit" actual={actual.grossProfit} budget={pick(budget, "grossProfit")} fy2025={pick(fy2025, "grossProfit")} variant="total" />

                {(actual.otherIncome !== 0 || (budget?.otherIncome ?? 0) !== 0) && (
                  <>
                    <SectionRow label="Other Income" />
                    <Row label="Other Income" actual={actual.otherIncome} budget={pick(budget, "otherIncome")} fy2025={pick(fy2025, "otherIncome")} />
                  </>
                )}

                <SectionRow label="Operating Expenses" />
                <Row label="Operating Expenses" actual={actual.opex} budget={pick(budget, "opex")} fy2025={pick(fy2025, "opex")} expense />
                <Row label="Operating Profit" actual={actual.operatingProfit} budget={pick(budget, "operatingProfit")} fy2025={pick(fy2025, "operatingProfit")} variant="total" />
                <Row label="Net Profit" actual={actual.netProfit} budget={pick(budget, "netProfit")} fy2025={pick(fy2025, "netProfit")} variant="net" />
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
