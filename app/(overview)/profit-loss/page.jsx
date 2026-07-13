"use client";

import { useMemo } from "react";
import { getUpload } from "@/lib/local-store";
import { bucketTotals, fmtMoney, fmtPct, inferGroup } from "@/lib/pnl-utils";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, PieChart, Pie, Cell } from "recharts";

const REVENUE_GROUPS = ["Admin Support", "ATS", "Bookkeeping - Recurring", "Consulting", "DMS - Other", "DMS - POS Works", "Implementation and cleanup", "Write-offs", "Other Revenue"];

const COLORS = ["#091FBE", "#F29033", "#10B981", "#8B5CF6", "#EC4899", "#06B6D4", "#F59E0B", "#6366F1", "#14B8A6"];

function buildDetailedBuckets(accounts) {
  const buckets = {};
  for (const acc of accounts) {
    const group = inferGroup(acc.name);
    if (!group) continue;
    if (!buckets[group]) buckets[group] = { actual: 0, budget: 0, accounts: [] };
    const actual = acc.fy2026 ?? 0;
    const budget = acc.budget ?? (acc.fy2026 ?? 0);
    buckets[group].actual += actual;
    buckets[group].budget += budget;
    buckets[group].accounts.push({ name: acc.name, actual, budget });
  }
  return buckets;
}

// Fallback when no upload exists in local storage (e.g. during server
// prerender, where there is no localStorage). Empty → dashboard renders zeros
// until the client hydrates with any uploaded data.
const SAMPLE_ACCOUNTS = [];

export default function ProfitLossPage() {
  const { buckets, totals, revenueItems } = useMemo(() => {
    const pnl = getUpload("pnl");
    const budget = getUpload("budget");

    const budgetMap = {};
    if (budget) {
      for (const s of Object.values(budget.sheets)) {
        for (const a of s.accounts) budgetMap[a.name.toLowerCase()] = a.fy2026;
      }
    }

    const accounts = [];
    if (pnl) {
      for (const s of Object.values(pnl.sheets)) {
        for (const a of s.accounts) {
          const key = a.name.toLowerCase();
          accounts.push({
            name: a.name,
            fy2026: a.fy2026,
            fy2025: a.fy2025,
            months: a.months || {},
            budget: budgetMap[key] ?? a.fy2026 ?? null,
          });
        }
      }
    } else {
      for (const a of SAMPLE_ACCOUNTS) {
        accounts.push({ ...a, budget: a.budget ?? a.fy2026 });
      }
    }

    const buckets = buildDetailedBuckets(accounts);
    const totals = bucketTotals(buckets);

    const revenueItems = [];
    for (const g of REVENUE_GROUPS) {
      if (buckets[g]) {
        revenueItems.push({ name: g, actual: buckets[g].actual, budget: buckets[g].budget });
      }
    }

    return { buckets, totals, revenueItems };
  }, []);

  const variance = totals.revenue - totals.revenueBud;
  const varPct = totals.revenueBud ? variance / totals.revenueBud : 0;

  const heroItems = [
    { label: "Revenue", value: totals.revenue, color: "text-blue-900", bg: "bg-blue-50" },
    { label: "Gross Profit", value: totals.gp, color: "text-green-900", bg: "bg-green-50" },
    { label: "OpEx", value: totals.opex, color: "text-orange-900", bg: "bg-orange-50" },
    { label: "Net Profit", value: totals.np, color: "text-purple-900", bg: "bg-purple-50" },
  ];

  return (
    <div className="h-full overflow-auto p-6">
      <div className="mx-auto max-w-6xl space-y-5">
        {/* Hero */}
        <div className="rounded-xl bg-gradient-to-br from-[#0F1B6B] to-[#091FBE] p-6 text-white shadow-lg">
          <p className="text-xs font-semibold uppercase tracking-wider opacity-80">FY2026 P&amp;L Summary</p>
          <p className="mt-1 text-3xl font-bold tracking-tight">${totals.np.toLocaleString()}</p>
          <p className="text-sm opacity-80">Net Profit</p>
          <div className="mt-4 flex flex-wrap gap-6">
            <div>
              <p className="text-[10px] uppercase tracking-wide opacity-70">Revenue</p>
              <p className="text-lg font-bold">${fmtMoney(totals.revenue, false)}</p>
            </div>
            <div>
              <p className="text-[10px] uppercase tracking-wide opacity-70">Gross Profit</p>
              <p className="text-lg font-bold">${fmtMoney(totals.gp, false)}</p>
            </div>
            <div>
              <p className="text-[10px] uppercase tracking-wide opacity-70">Gross Margin</p>
              <p className="text-lg font-bold">{fmtPct(totals.grossMargin)}</p>
            </div>
            <div className="self-center rounded-full bg-white/20 px-3 py-1 text-xs font-semibold backdrop-blur-sm">
              {variance >= 0 ? "\u25B2" : "\u25BC"} Rev vs Bud: {fmtPct(varPct)}
            </div>
          </div>
        </div>

        {/* KPI Row */}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {heroItems.map((item) => (
            <div key={item.label} className={`rounded-xl border border-gray-200 bg-white p-4 shadow-sm ${item.bg}`}>
              <p className="text-[10px] font-semibold uppercase tracking-wider text-gray-500">{item.label}</p>
              <p className={`mt-1 text-2xl font-bold ${item.color}`}>${fmtMoney(item.value, false)}</p>
            </div>
          ))}
        </div>

        {/* Charts */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
            <h4 className="text-xs font-bold uppercase tracking-wider text-[#0F1B6B]">Revenue by Service Line</h4>
            <p className="mb-3 text-xs italic text-gray-400">Actual vs Budget</p>
            <div className="h-52">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={revenueItems}>
                  <XAxis dataKey="name" tick={{ fontSize: 10 }} angle={-20} textAnchor="end" height={60} />
                  <YAxis tick={{ fontSize: 10 }} />
                  <Tooltip formatter={(v) => "$" + v.toLocaleString()} />
                  <Bar dataKey="actual" name="Actual" fill="#091FBE" radius={[3, 3, 0, 0]} />
                  <Bar dataKey="budget" name="Budget" fill="#CBD5E1" radius={[3, 3, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
            <h4 className="text-xs font-bold uppercase tracking-wider text-[#0F1B6B]">Revenue Mix</h4>
            <p className="mb-3 text-xs italic text-gray-400">Share by service line</p>
            <div className="flex h-52 items-center justify-center">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={revenueItems.filter((i) => Math.abs(i.actual) > 0)}
                    dataKey="actual"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    outerRadius={80}
                    label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
                    labelLine={false}
                  >
                    {revenueItems.filter((i) => Math.abs(i.actual) > 0).map((_, idx) => (
                      <Cell key={idx} fill={COLORS[idx % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip formatter={(v) => "$" + v.toLocaleString()} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>

        {/* P&L Table */}
        <div className="rounded-xl border border-gray-200 bg-white shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b-2 border-[#0F1B6B]">
                  <th className="px-4 py-3 text-left text-[10.5px] font-bold uppercase tracking-wider text-[#0F1B6B]">Account</th>
                  <th className="px-4 py-3 text-right text-[10.5px] font-bold uppercase tracking-wider text-[#0F1B6B]">Actual</th>
                  <th className="px-4 py-3 text-right text-[10.5px] font-bold uppercase tracking-wider text-[#0F1B6B]">Budget</th>
                  <th className="px-4 py-3 text-right text-[10.5px] font-bold uppercase tracking-wider text-[#0F1B6B]">Var $</th>
                  <th className="px-4 py-3 text-right text-[10.5px] font-bold uppercase tracking-wider text-[#0F1B6B]">Var %</th>
                </tr>
              </thead>
              <tbody>
                {/* Trading Income */}
                <tr className="bg-blue-50">
                  <td className="px-4 py-3 text-xs font-bold uppercase tracking-wider text-[#091FBE]" colSpan={5}>Trading Income</td>
                </tr>
                {REVENUE_GROUPS.map((g) => {
                  const b = buckets[g];
                  if (!b) return null;
                  const v$ = b.actual - b.budget;
                  const vP = b.budget ? v$ / b.budget : 0;
                  return (
                    <tr key={g} className="border-b border-gray-100 hover:bg-gray-50">
                      <td className="px-4 py-2 text-gray-700">{g}</td>
                      <td className={`px-4 py-2 text-right font-mono ${b.actual < 0 ? "text-red-600" : ""}`}>${fmtMoney(b.actual)}</td>
                      <td className="px-4 py-2 text-right font-mono">${fmtMoney(b.budget)}</td>
                      <td className={`px-4 py-2 text-right font-mono font-semibold ${v$ >= 0 ? "text-green-600" : "text-red-600"}`}>${fmtMoney(v$)}</td>
                      <td className={`px-4 py-2 text-right font-mono font-semibold ${v$ >= 0 ? "text-green-600" : "text-red-600"}`}>{fmtPct(vP)}</td>
                    </tr>
                  );
                })}

                {/* Cost of Sales */}
                <tr className="bg-blue-50">
                  <td className="px-4 py-3 text-xs font-bold uppercase tracking-wider text-[#091FBE]" colSpan={5}>Cost of Sales</td>
                </tr>
                {(buckets["Cost of Sales"]?.accounts || []).map((a, i) => (
                  <tr key={`cos-${i}`} className="border-b border-gray-100 hover:bg-gray-50">
                    <td className="px-4 py-2 pl-8 text-gray-600">{a.name}</td>
                    <td className="px-4 py-2 text-right font-mono">${fmtMoney(a.actual)}</td>
                    <td className="px-4 py-2 text-right font-mono">${fmtMoney(a.budget)}</td>
                    <td className="px-4 py-2 text-right font-mono">${fmtMoney(a.actual - a.budget)}</td>
                    <td className="px-4 py-2 text-right font-mono">{fmtPct(a.budget ? (a.actual - a.budget) / a.budget : 0)}</td>
                  </tr>
                ))}

                {/* Gross Profit */}
                <tr className="border-y-2 border-green-600 bg-green-50">
                  <td className="px-4 py-3 font-bold text-green-800">Gross Profit</td>
                  <td className="px-4 py-3 text-right font-bold text-green-800">${fmtMoney(totals.gp, false)}</td>
                  <td className="px-4 py-3 text-right font-bold text-green-800">${fmtMoney(totals.gpBud, false)}</td>
                  <td className="px-4 py-3 text-right font-bold text-green-800">${fmtMoney(totals.gp - totals.gpBud)}</td>
                  <td className="px-4 py-3 text-right font-bold text-green-800">{fmtPct((totals.gp - totals.gpBud) / (totals.gpBud || 1))}</td>
                </tr>
                <tr className="border-b border-gray-200 bg-gray-50">
                  <td className="px-4 py-2 pl-8 text-xs italic text-gray-500" colSpan={5}>
                    Gross Margin: {fmtPct(totals.grossMargin)} (Budget: {fmtPct(totals.grossMarginBud)})
                  </td>
                </tr>

                {/* Operating Expenses */}
                <tr className="bg-blue-50">
                  <td className="px-4 py-3 text-xs font-bold uppercase tracking-wider text-[#091FBE]" colSpan={5}>Operating Expenses</td>
                </tr>
                {(buckets["Operating Expenses"]?.accounts || []).map((a, i) => (
                  <tr key={`opex-${i}`} className="border-b border-gray-100 hover:bg-gray-50">
                    <td className="px-4 py-2 pl-8 text-gray-600">{a.name}</td>
                    <td className="px-4 py-2 text-right font-mono">${fmtMoney(a.actual)}</td>
                    <td className="px-4 py-2 text-right font-mono">${fmtMoney(a.budget)}</td>
                    <td className="px-4 py-2 text-right font-mono">${fmtMoney(a.actual - a.budget)}</td>
                    <td className="px-4 py-2 text-right font-mono">{fmtPct(a.budget ? (a.actual - a.budget) / a.budget : 0)}</td>
                  </tr>
                ))}

                {/* Operating Profit */}
                <tr className="border-t-2 border-gray-800 bg-gray-100 font-bold">
                  <td className="px-4 py-3 text-gray-800">Operating Profit</td>
                  <td className="px-4 py-3 text-right">${fmtMoney(totals.op, false)}</td>
                  <td className="px-4 py-3 text-right">${fmtMoney(totals.opBud, false)}</td>
                  <td className="px-4 py-3 text-right">${fmtMoney(totals.op - totals.opBud)}</td>
                  <td className="px-4 py-3 text-right">{fmtPct((totals.op - totals.opBud) / (totals.opBud || 1))}</td>
                </tr>

                {/* Other Income */}
                {buckets["Other Income"] && (
                  <tr className="border-b border-gray-100">
                    <td className="px-4 py-2 text-gray-700">Other Income</td>
                    <td className="px-4 py-2 text-right font-mono">${fmtMoney(buckets["Other Income"].actual)}</td>
                    <td className="px-4 py-2 text-right font-mono">${fmtMoney(buckets["Other Income"].budget)}</td>
                    <td className="px-4 py-2 text-right font-mono">${fmtMoney(buckets["Other Income"].actual - buckets["Other Income"].budget)}</td>
                    <td className="px-4 py-2 text-right font-mono">{fmtPct(buckets["Other Income"].budget ? (buckets["Other Income"].actual - buckets["Other Income"].budget) / buckets["Other Income"].budget : 0)}</td>
                  </tr>
                )}

                {/* Income Tax */}
                {buckets["Income Tax"] && (
                  <>
                    <tr className="bg-blue-50">
                      <td className="px-4 py-3 text-xs font-bold uppercase tracking-wider text-[#091FBE]" colSpan={5}>Income Tax</td>
                    </tr>
                    <tr className="border-b border-gray-100">
                      <td className="px-4 py-2 pl-8 text-gray-600">Income Tax Expense</td>
                      <td className="px-4 py-2 text-right font-mono">${fmtMoney(buckets["Income Tax"].actual)}</td>
                      <td className="px-4 py-2 text-right font-mono">${fmtMoney(buckets["Income Tax"].budget)}</td>
                      <td className="px-4 py-2 text-right font-mono">${fmtMoney(buckets["Income Tax"].actual - buckets["Income Tax"].budget)}</td>
                      <td className="px-4 py-2 text-right font-mono">{fmtPct(buckets["Income Tax"].budget ? (buckets["Income Tax"].actual - buckets["Income Tax"].budget) / buckets["Income Tax"].budget : 0)}</td>
                    </tr>
                  </>
                )}

                {/* Net Profit */}
                <tr className="border-y-2 border-[#0F1B6B] bg-[#0F1B6B] text-white">
                  <td className="px-4 py-4 font-bold">Net Profit</td>
                  <td className="px-4 py-4 text-right font-bold">${fmtMoney(totals.np, false)}</td>
                  <td className="px-4 py-4 text-right font-bold">${fmtMoney(totals.npBud, false)}</td>
                  <td className="px-4 py-4 text-right font-bold">${fmtMoney(totals.np - totals.npBud)}</td>
                  <td className="px-4 py-4 text-right font-bold">{fmtPct((totals.np - totals.npBud) / (totals.npBud || 1))}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
