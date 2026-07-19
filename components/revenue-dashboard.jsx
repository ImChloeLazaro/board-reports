"use client";

import {
  AreaChart, Area, BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, PieChart, Pie, Cell,
} from "recharts";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { fmtCurrency, fmtPct, fmtMonthYear } from "@/lib/format";

const COLORS = ["#091FBE", "#F29033", "#10B981", "#8B5CF6", "#EC4899", "#06B6D4", "#F59E0B", "#6366F1", "#14B8A6"];
const BLUES = ["#1e3a8a", "#1d4ed8", "#2563eb", "#3b82f6", "#60a5fa"]; // darkest = largest

function EmptyState({ month }) {
  return (
    <div className="mx-auto max-w-3xl">
      <Card className="mt-12">
        <CardHeader>
          <CardTitle className="text-indigo-900">No P&amp;L data yet</CardTitle>
          <CardDescription>
            No P&amp;L report has been uploaded{month ? ` for ${fmtMonthYear(month)}` : ""} yet.
            Upload Actual / Budget via Reference &rarr; Uploads to populate this view.
          </CardDescription>
        </CardHeader>
      </Card>
    </div>
  );
}

export default function RevenueDashboard({ data, month }) {
  if (!data?.found) {
    return (
      <div className="h-svh space-y-4 overflow-y-auto p-4 pb-24">
        <div className="mx-auto max-w-7xl">
          <EmptyState month={month} />
        </div>
      </div>
    );
  }

  const { tradingIncome, actual, budget, monthLabel } = data;
  const totalRevenue = actual.revenue;

  // Positive service lines, largest first, with % share.
  const lines = tradingIncome
    .map((a) => ({ name: a.name, actual: a.actual, budget: a.budget || 0 }))
    .filter((l) => l.actual > 0)
    .sort((a, b) => b.actual - a.actual)
    .map((l) => ({ ...l, pct: totalRevenue ? (l.actual / totalRevenue) * 100 : 0 }));

  const top = lines[0] || null;
  const share = top && totalRevenue ? (top.actual / totalRevenue) * 100 : null;
  const top5 = lines.slice(0, 5);
  const revVsBudget = budget?.revenue ? (totalRevenue - budget.revenue) / Math.abs(budget.revenue) : null;

  // Cumulative revenue (Jul → reporting month) for the hero chart.
  const cumulative = data.revenueTrend.map((m, i) => ({
    month: m.month,
    monthKey: m.monthKey,
    value: data.revenueTrend.slice(0, i + 1).reduce((s, x) => s + x.revenue, 0),
  }));

  const pctStr = (p) => (p > 0 && p < 1 ? "<1%" : `${Math.round(p)}%`);

  return (
    <div className="h-svh space-y-4 overflow-y-auto p-4 pb-24 text-xs">
      <div className="mx-auto max-w-7xl space-y-4">
        {/* Hero */}
        <div className="grid gap-3 lg:grid-cols-[2fr_1fr]">
          <div className="rounded-lg bg-linear-to-r from-indigo-950 to-blue-800 p-4 text-white shadow-sm">
            <p className="text-[10px] font-semibold uppercase tracking-wide text-indigo-200">Total Revenue — {monthLabel}</p>
            <p className="mt-0.5 text-2xl font-bold tracking-tight">{fmtCurrency(totalRevenue)}</p>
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
                <p className="text-[9px] uppercase tracking-wide text-indigo-200">Top Service</p>
                <p className="text-sm font-bold">{top ? top.name : "—"}</p>
              </div>
              <div>
                <p className="text-[9px] uppercase tracking-wide text-indigo-200">Top Service Revenue</p>
                <p className="text-sm font-bold">{top ? fmtCurrency(top.actual) : "—"}</p>
              </div>
              <div>
                <p className="text-[9px] uppercase tracking-wide text-indigo-200">Share of Total</p>
                <p className="text-sm font-bold">{share == null ? "—" : `${Math.round(share)}%`}</p>
              </div>
            </div>
          </div>
          <Card className="justify-center py-2">
            <CardContent className="px-2">
              <div className="h-32">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={cumulative} margin={{ left: 4, right: 12, top: 8 }}>
                    <defs>
                      <linearGradient id="rev-fill" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#f59e0b" stopOpacity={0.35} />
                        <stop offset="95%" stopColor="#f59e0b" stopOpacity={0.03} />
                      </linearGradient>
                    </defs>
                    <XAxis dataKey="month" tick={{ fontSize: 9 }} tickLine={false} axisLine={false} />
                    <YAxis tick={{ fontSize: 8 }} tickFormatter={(v) => `$${Math.round(v / 1000)}k`} width={40} />
                    <Tooltip formatter={(v) => fmtCurrency(v)} />
                    <Area type="monotone" dataKey="value" stroke="#f59e0b" fill="url(#rev-fill)" strokeWidth={2} />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Charts */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {/* Revenue mix donut + legend */}
          <Card className="py-4">
            <CardHeader className="px-4">
              <CardTitle className="text-xs font-bold uppercase tracking-wide text-indigo-900">Revenue Mix</CardTitle>
              <CardDescription className="text-[11px] italic">Share of revenue by service line</CardDescription>
            </CardHeader>
            <CardContent className="px-4">
              <div className="flex h-52 items-center gap-3">
                <div className="h-full min-w-0 flex-1">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie data={lines} dataKey="actual" nameKey="name" cx="50%" cy="50%" innerRadius={38} outerRadius={72} paddingAngle={1}>
                        {lines.map((_, idx) => (
                          <Cell key={idx} fill={COLORS[idx % COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip formatter={(v) => fmtCurrency(v)} />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
                <ul className="max-h-full w-36 shrink-0 space-y-1 overflow-y-auto pr-1 text-[10px]">
                  {lines.map((s, idx) => (
                    <li key={s.name} className="flex items-center gap-1.5">
                      <span className="size-2 shrink-0 rounded-sm" style={{ background: COLORS[idx % COLORS.length] }} />
                      <span className="min-w-0 flex-1 truncate text-slate-600" title={s.name}>{s.name}</span>
                      <span className="shrink-0 font-medium tabular-nums text-slate-800">{pctStr(s.pct)}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </CardContent>
          </Card>

          {/* Top 5 service lines */}
          <Card className="py-4">
            <CardHeader className="px-4">
              <CardTitle className="text-xs font-bold uppercase tracking-wide text-indigo-900">Top 5 Service Lines</CardTitle>
              <CardDescription className="text-[11px] italic">Largest revenue contributors this period</CardDescription>
            </CardHeader>
            <CardContent className="px-4">
              <div className="h-52">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={top5} layout="vertical" margin={{ left: 8, right: 16 }}>
                    <XAxis type="number" tick={{ fontSize: 8 }} tickFormatter={(v) => `$${Math.round(v / 1000)}k`} />
                    <YAxis type="category" dataKey="name" tick={{ fontSize: 9 }} width={120} />
                    <Tooltip formatter={(v) => fmtCurrency(v)} />
                    <Bar dataKey="actual" name="Revenue" radius={[0, 3, 3, 0]}>
                      {top5.map((_, i) => (
                        <Cell key={i} fill={BLUES[i % BLUES.length]} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
