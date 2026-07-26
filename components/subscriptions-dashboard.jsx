"use client";

import { useState, Fragment } from "react";
import { ChevronRight } from "lucide-react";
import {
  LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, CartesianGrid,
} from "recharts";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { fmtCurrency, fmtAmount, fmtMonthYear } from "@/lib/format";

const COLORS = ["#091FBE", "#F29033", "#10B981", "#8B5CF6", "#EC4899", "#06B6D4", "#F59E0B", "#6366F1", "#14B8A6", "#ef4444", "#94a3b8"];

function EmptyState({ month }) {
  return (
    <div className="mx-auto max-w-3xl">
      <Card className="mt-12">
        <CardHeader>
          <CardTitle className="text-indigo-900">No subscription data yet</CardTitle>
          <CardDescription>
            No subscription worksheet has been uploaded{month ? ` for ${fmtMonthYear(month)}` : ""} yet.
            Upload one via Reference &rarr; Uploads &rarr; Subscriptions to populate this view.
          </CardDescription>
        </CardHeader>
      </Card>
    </div>
  );
}

const pctStr = (p) => (p > 0 && p < 1 ? "<1%" : `${Math.round(p)}%`);

export default function SubscriptionsDashboard({ data, month }) {
  const [expanded, setExpanded] = useState(() => new Set());
  const toggleVendor = (v) =>
    setExpanded((prev) => {
      const next = new Set(prev);
      next.has(v) ? next.delete(v) : next.add(v);
      return next;
    });

  if (!data?.found) {
    return (
      <div className="h-svh space-y-4 overflow-y-auto p-4 pb-24">
        <div className="mx-auto max-w-7xl">
          <EmptyState month={month} />
        </div>
      </div>
    );
  }

  const { cards, trend, vendorShare, vendorBreakdown, fyLabel, monthLabel } = data;

  // Vendor pie: top 10 + aggregated "Other" so the donut/legend stay readable.
  const TOP = 10;
  const top = vendorShare.slice(0, TOP);
  const otherVal = vendorShare.slice(TOP).reduce((s, v) => s + v.value, 0);
  const pie = otherVal > 0 ? [...top, { vendor: "Other", value: otherVal, pct: cards.totalAnnual ? (otherVal / cards.totalAnnual) * 100 : 0 }] : top;

  const kpis = [
    { label: "Total Annual Spend", value: fmtCurrency(cards.totalAnnual), meta: fyLabel },
    { label: "Monthly Run-Rate", value: fmtCurrency(cards.runRate), meta: monthLabel },
    { label: "Vendors", value: cards.vendorCount, meta: null },
    { label: "Subscription Lines", value: cards.lineCount, meta: null },
  ];

  return (
    <div className="h-svh space-y-4 overflow-y-auto p-4 pb-24 text-xs">
      <div className="mx-auto max-w-7xl space-y-4">
        {/* Hero */}
        <div className="grid gap-3 lg:grid-cols-[2fr_1fr]">
          <div className="rounded-lg bg-linear-to-r from-indigo-950 to-blue-800 p-4 text-white shadow-sm">
            <p className="text-[10px] font-semibold uppercase tracking-wide text-indigo-200">
              Total Subscription Spend — {fyLabel}
            </p>
            <p className="mt-0.5 text-2xl font-bold tracking-tight">{fmtCurrency(cards.totalAnnual)}</p>
            <div className="mt-3 flex flex-wrap gap-6">
              <div>
                <p className="text-[9px] uppercase tracking-wide text-indigo-200">Monthly Run-Rate</p>
                <p className="text-sm font-bold">{fmtCurrency(cards.runRate)}</p>
              </div>
              <div>
                <p className="text-[9px] uppercase tracking-wide text-indigo-200">Vendors</p>
                <p className="text-sm font-bold">{cards.vendorCount}</p>
              </div>
              <div>
                <p className="text-[9px] uppercase tracking-wide text-indigo-200">Subscriptions</p>
                <p className="text-sm font-bold">{cards.lineCount}</p>
              </div>
            </div>
          </div>
          <Card className="justify-center py-2">
            <CardContent className="px-2">
              <div className="h-32">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={trend} margin={{ left: 4, right: 12, top: 8 }}>
                    <XAxis dataKey="month" tick={{ fontSize: 9 }} tickLine={false} axisLine={false} />
                    <YAxis tick={{ fontSize: 8 }} tickFormatter={(v) => `$${Math.round(v / 1000)}k`} width={40} />
                    <Tooltip formatter={(v) => fmtCurrency(v)} />
                    <Line type="monotone" dataKey="value" stroke="#f59e0b" strokeWidth={2} dot={false} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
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

        {/* Charts */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <Card className="py-4">
            <CardHeader className="px-4">
              <CardTitle className="text-xs font-bold uppercase tracking-wide text-indigo-900">Monthly Spend — Trend</CardTitle>
              <CardDescription className="text-[11px] italic">Total subscription cost by month (AUD)</CardDescription>
            </CardHeader>
            <CardContent className="px-4">
              <div className="h-52">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={trend}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#eef2f7" />
                    <XAxis dataKey="month" tick={{ fontSize: 10 }} />
                    <YAxis tick={{ fontSize: 9 }} tickFormatter={(v) => `$${Math.round(v / 1000)}k`} />
                    <Tooltip formatter={(v) => fmtCurrency(v)} />
                    <Line type="monotone" dataKey="value" name="Spend" stroke="#2f45c5" strokeWidth={2} dot={{ r: 2 }} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </CardContent>
          </Card>

          <Card className="py-4">
            <CardHeader className="px-4">
              <CardTitle className="text-xs font-bold uppercase tracking-wide text-indigo-900">Spend by Vendor</CardTitle>
              <CardDescription className="text-[11px] italic">Share of subscription spend (top 10 + other)</CardDescription>
            </CardHeader>
            <CardContent className="px-4">
              <div className="flex h-52 items-center gap-3">
                <div className="h-full min-w-0 flex-1">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie data={pie} dataKey="value" nameKey="vendor" cx="50%" cy="50%" innerRadius={38} outerRadius={72} paddingAngle={1}>
                        {pie.map((_, idx) => (
                          <Cell key={idx} fill={COLORS[idx % COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip formatter={(v) => fmtCurrency(v)} />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
                <ul className="max-h-full w-40 shrink-0 space-y-1 overflow-y-auto pr-1 text-[10px]">
                  {pie.map((s, idx) => (
                    <li key={s.vendor} className="flex items-center gap-1.5">
                      <span className="size-2 shrink-0 rounded-sm" style={{ background: COLORS[idx % COLORS.length] }} />
                      <span className="min-w-0 flex-1 truncate text-slate-600" title={s.vendor}>{s.vendor}</span>
                      <span className="shrink-0 font-medium tabular-nums text-slate-800">{pctStr(s.pct)}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Spend by Vendor */}
        <div className="rounded-xl bg-white p-3 shadow-sm ring-1 ring-slate-200">
          <header className="mb-3">
            <h1 className="text-sm font-bold tracking-wide text-indigo-900">Spend by Vendor</h1>
            <p className="text-[11px] italic text-slate-500">Annual subscription spend per vendor ({fyLabel})</p>
          </header>
          <div className="max-h-105 overflow-auto rounded-lg ring-1 ring-slate-200">
            <table className="w-full">
              <thead className="sticky top-0">
                <tr className="bg-slate-50">
                  <th className="border-b px-3 py-2 text-left text-[10px] font-semibold uppercase tracking-wide text-slate-500">Vendor</th>
                  <th className="border-b px-3 py-2 text-right text-[10px] font-semibold uppercase tracking-wide text-slate-500">Annual Spend</th>
                  <th className="border-b px-3 py-2 text-right text-[10px] font-semibold uppercase tracking-wide text-slate-500">Share</th>
                </tr>
              </thead>
              <tbody>
                {vendorShare.map((v) => {
                  const items = vendorBreakdown[v.vendor] || [];
                  const canExpand = items.length > 1;
                  const isOpen = expanded.has(v.vendor);
                  return (
                    <Fragment key={v.vendor}>
                      <tr
                        className={`border-b border-gray-100 ${canExpand ? "cursor-pointer hover:bg-blue-50/50" : "hover:bg-gray-50"}`}
                        onClick={canExpand ? () => toggleVendor(v.vendor) : undefined}
                        aria-expanded={canExpand ? isOpen : undefined}
                      >
                        <td className="px-3 py-1.5 text-left font-medium text-slate-800">
                          <span className="inline-flex items-center gap-1">
                            {canExpand ? (
                              <ChevronRight className={`size-3.5 shrink-0 text-slate-400 transition-transform ${isOpen ? "rotate-90" : ""}`} />
                            ) : (
                              <span className="inline-block w-3.5 shrink-0" />
                            )}
                            {v.vendor}
                          </span>
                        </td>
                        <td className="px-3 py-1.5 text-right font-mono tabular-nums">{fmtAmount(v.value)}</td>
                        <td className="px-3 py-1.5 text-right tabular-nums text-slate-500">{pctStr(v.pct)}</td>
                      </tr>
                      {isOpen &&
                        items.map((it, i) => (
                          <tr key={`${v.vendor}-${i}`} className="bg-slate-50/50 text-slate-600">
                            <td className="px-3 py-1 pl-10 text-left">{it.label}</td>
                            <td className="px-3 py-1 text-right font-mono tabular-nums">{fmtAmount(it.total)}</td>
                            <td className="px-3 py-1 text-right tabular-nums text-slate-400">
                              {v.value ? `${Math.round((it.total / v.value) * 100)}%` : "—"}
                            </td>
                          </tr>
                        ))}
                    </Fragment>
                  );
                })}
                <tr className="bg-emerald-50 font-bold text-emerald-800">
                  <td className="px-3 py-2">Total</td>
                  <td className="px-3 py-2 text-right font-mono tabular-nums">{fmtAmount(cards.totalAnnual)}</td>
                  <td className="px-3 py-2 text-right">100%</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
