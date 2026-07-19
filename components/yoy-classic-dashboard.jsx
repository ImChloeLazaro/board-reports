"use client";

import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, PieChart, Pie, Cell } from "recharts";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { fmtCurrency, fmtAmount, fmtPct, fmtMonthYear } from "@/lib/format";

const COLORS = ["#091FBE", "#F29033", "#10B981", "#8B5CF6", "#EC4899", "#06B6D4", "#F59E0B", "#6366F1", "#14B8A6"];

// Variance colour: favourable green / unfavourable red (expenses inverted).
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

// A P&L line: Account | Actual | Budget | Var $ | Var %.
function Row({ label, actual, budget, expense = false, variant }) {
  const varDollar = budget == null ? null : actual - budget;
  const varPct = budget ? (actual - budget) / Math.abs(budget) : null;
  const rowClass =
    variant === "total"
      ? "bg-emerald-50 font-bold text-emerald-800"
      : variant === "net"
        ? "bg-indigo-950 font-bold text-white"
        : "border-b border-gray-100 hover:bg-gray-50";
  const pad = variant ? "px-4 py-3" : "px-4 py-2";
  const muted = variant === "net" ? "text-indigo-200" : "text-slate-400";

  return (
    <tr className={rowClass}>
      <td className={`${pad} text-left ${variant ? "" : "text-gray-700"}`}>{label}</td>
      <td className={`${pad} text-right font-mono tabular-nums`}>{fmtCurrency(actual)}</td>
      <td className={`${pad} text-right font-mono tabular-nums`}>
        {budget == null ? <span className={muted}>—</span> : fmtCurrency(budget)}
      </td>
      <td className={`${pad} text-right font-mono tabular-nums ${variant ? "" : varClass(varDollar, expense)}`}>
        {varDollar == null ? <span className={muted}>—</span> : fmtCurrency(varDollar)}
      </td>
      <td className={`${pad} text-right font-mono tabular-nums ${variant ? "" : varClass(varDollar, expense)}`}>
        {varPct == null ? <span className={muted}>—</span> : fmtPct(varPct * 100, { sign: true })}
      </td>
    </tr>
  );
}

function SectionRow({ label }) {
  return (
    <tr className="bg-indigo-50/70">
      <td colSpan={5} className="px-4 py-2 text-[10px] font-bold uppercase tracking-wider text-indigo-800">
        {label}
      </td>
    </tr>
  );
}

export default function YoYClassicDashboard({ data, month }) {
  if (!data?.found) {
    return (
      <div className="h-svh space-y-4 overflow-y-auto p-4 pb-24">
        <div className="mx-auto max-w-7xl">
          <EmptyState month={month} />
        </div>
      </div>
    );
  }

  const { actual, budget, tradingIncome, fyLabel } = data;
  const pick = (col, field) => (col ? col[field] : null);

  const revenue = actual.revenue;
  const gpMargin = revenue ? actual.grossProfit / revenue : null;
  const revVarPct = budget?.revenue ? (revenue - budget.revenue) / Math.abs(budget.revenue) : null;

  const serviceLines = tradingIncome.map((a) => ({
    name: a.name,
    actual: a.actual,
    budget: a.budget || 0,
  }));
  // Revenue mix: positive revenue only, largest first, with a % label — shown
  // as a legend list (not radial labels) to avoid overlap on small slices.
  const mixTotal = serviceLines.reduce((s, x) => s + (x.actual > 0 ? x.actual : 0), 0);
  const mix = serviceLines
    .filter((s) => s.actual > 0)
    .sort((a, b) => b.actual - a.actual)
    .map((s) => {
      const p = mixTotal ? (s.actual / mixTotal) * 100 : 0;
      return { ...s, pct: p > 0 && p < 1 ? "<1%" : `${Math.round(p)}%` };
    });

  const otherIncomeShown = actual.otherIncome !== 0 || (budget?.otherIncome ?? 0) !== 0;

  const kpis = [
    { label: "Revenue", value: fmtCurrency(revenue) },
    { label: "Gross Profit", value: fmtCurrency(actual.grossProfit) },
    { label: "Operating Expenses", value: fmtCurrency(actual.opex) },
    { label: "Net Profit", value: fmtCurrency(actual.netProfit) },
  ];

  return (
    <div className="h-svh space-y-4 overflow-y-auto p-4 pb-24 text-xs">
      <div className="mx-auto max-w-7xl space-y-4">
        {/* Hero */}
        <div className="rounded-xl bg-linear-to-br from-indigo-950 to-blue-800 p-5 text-white shadow-sm">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-indigo-200">
            {fyLabel} P&amp;L Summary — {fmtMonthYear(data.reportingMonth)}
          </p>
          <p className="mt-1 text-2xl font-bold tracking-tight">{fmtCurrency(actual.netProfit)}</p>
          <p className="text-[11px] text-indigo-200">Net Profit (Actual)</p>
          <div className="mt-3 flex flex-wrap items-center gap-6">
            <div>
              <p className="text-[9px] uppercase tracking-wide text-indigo-200">Revenue</p>
              <p className="text-sm font-bold">{fmtCurrency(revenue)}</p>
            </div>
            <div>
              <p className="text-[9px] uppercase tracking-wide text-indigo-200">Gross Profit</p>
              <p className="text-sm font-bold">{fmtCurrency(actual.grossProfit)}</p>
            </div>
            <div>
              <p className="text-[9px] uppercase tracking-wide text-indigo-200">Gross Margin</p>
              <p className="text-sm font-bold">{gpMargin == null ? "—" : `${(gpMargin * 100).toFixed(1)}%`}</p>
            </div>
            {revVarPct != null && (
              <span className="self-center rounded-full bg-white/15 px-3 py-1 text-[10px] font-semibold">
                {revVarPct >= 0 ? "▲" : "▼"} Rev vs Bud: {fmtPct(revVarPct * 100, { sign: true })}
              </span>
            )}
          </div>
        </div>

        {/* KPI row */}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {kpis.map((kpi) => (
            <Card key={kpi.label} className="gap-0 py-3">
              <CardHeader className="px-4 pb-1">
                <CardDescription className="text-[10px] font-semibold uppercase tracking-wide">{kpi.label}</CardDescription>
                <CardTitle className="text-base font-bold text-indigo-900">{kpi.value}</CardTitle>
              </CardHeader>
            </Card>
          ))}
        </div>

        {/* Charts */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <Card className="py-4">
            <CardHeader className="px-4">
              <CardTitle className="text-xs font-bold uppercase tracking-wide text-indigo-900">Revenue by Service Line</CardTitle>
              <CardDescription className="text-[11px] italic">Actual vs Budget</CardDescription>
            </CardHeader>
            <CardContent className="px-4">
              <div className="h-52">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={serviceLines}>
                    <XAxis dataKey="name" tick={{ fontSize: 9 }} angle={-20} textAnchor="end" height={60} interval={0} />
                    <YAxis tick={{ fontSize: 9 }} tickFormatter={(v) => `$${Math.round(v / 1000)}k`} />
                    <Tooltip formatter={(v) => fmtCurrency(v)} />
                    <Bar dataKey="actual" name="Actual" fill="#2f45c5" radius={[3, 3, 0, 0]} />
                    <Bar dataKey="budget" name="Budget" fill="#CBD5E1" radius={[3, 3, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </CardContent>
          </Card>

          <Card className="py-4">
            <CardHeader className="px-4">
              <CardTitle className="text-xs font-bold uppercase tracking-wide text-indigo-900">Revenue Mix</CardTitle>
              <CardDescription className="text-[11px] italic">Share by service line (Actual)</CardDescription>
            </CardHeader>
            <CardContent className="px-4">
              <div className="flex h-52 items-center gap-3">
                <div className="h-full min-w-0 flex-1">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie data={mix} dataKey="actual" nameKey="name" cx="50%" cy="50%" innerRadius={38} outerRadius={72} paddingAngle={1}>
                        {mix.map((_, idx) => (
                          <Cell key={idx} fill={COLORS[idx % COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip formatter={(v) => fmtCurrency(v)} />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
                <ul className="max-h-full w-36 shrink-0 space-y-1 overflow-y-auto pr-1 text-[10px]">
                  {mix.map((s, idx) => (
                    <li key={s.name} className="flex items-center gap-1.5">
                      <span className="size-2 shrink-0 rounded-sm" style={{ background: COLORS[idx % COLORS.length] }} />
                      <span className="min-w-0 flex-1 truncate text-slate-600" title={s.name}>{s.name}</span>
                      <span className="shrink-0 font-medium tabular-nums text-slate-800">{s.pct}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* P&L table */}
        <div className="rounded-xl bg-white p-3 shadow-sm ring-1 ring-slate-200">
          <header className="mb-3">
            <h1 className="text-sm font-bold tracking-wide text-indigo-900">{fyLabel} P&amp;L — ACTUAL VS BUDGET</h1>
          </header>
          <div className="overflow-x-auto rounded-lg ring-1 ring-slate-200">
            <table className="w-full">
              <thead>
                <tr className="bg-slate-50">
                  {["Account", "Actual", "Budget", "Var $", "Var %"].map((h, i) => (
                    <th
                      key={h}
                      className={`border-b px-4 py-2 text-[10px] font-semibold uppercase tracking-wide text-slate-500 ${
                        i === 0 ? "text-left" : "text-right"
                      }`}
                    >
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                <SectionRow label="Trading Income" />
                {tradingIncome.map((a) => (
                  <Row key={a.name} label={a.name} actual={a.actual} budget={a.budget} />
                ))}
                <Row label="Total Trading Income" actual={actual.revenue} budget={pick(budget, "revenue")} variant="total" />

                <SectionRow label="Cost of Sales" />
                <Row label="Cost of Sales" actual={actual.cos} budget={pick(budget, "cos")} expense />
                <Row label="Gross Profit" actual={actual.grossProfit} budget={pick(budget, "grossProfit")} variant="total" />

                {otherIncomeShown && (
                  <>
                    <SectionRow label="Other Income" />
                    <Row label="Other Income" actual={actual.otherIncome} budget={pick(budget, "otherIncome")} />
                  </>
                )}

                <SectionRow label="Operating Expenses" />
                <Row label="Operating Expenses" actual={actual.opex} budget={pick(budget, "opex")} expense />
                <Row label="Operating Profit" actual={actual.operatingProfit} budget={pick(budget, "operatingProfit")} variant="total" />
                <Row label="Net Profit" actual={actual.netProfit} budget={pick(budget, "netProfit")} variant="net" />
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
