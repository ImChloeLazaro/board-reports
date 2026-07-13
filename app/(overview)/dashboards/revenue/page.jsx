"use client";

import { useMemo } from "react";
import { getUpload } from "@/lib/local-store";
import { fmtMoney, fmtPct } from "@/lib/pnl-utils";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
  Legend,
  PieChart,
  Pie,
  Cell,
} from "recharts";

const REVENUE_GROUPS = [
  { key: "Admin Support", color: "#091FBE" },
  { key: "ATS", color: "#F29033" },
  { key: "Bookkeeping - Recurring", color: "#10B981" },
  { key: "Consulting", color: "#8B5CF6" },
  { key: "DMS - Other", color: "#EC4899" },
  { key: "DMS - POS Works", color: "#06B6D4" },
  { key: "Implementation and cleanup", color: "#F59E0B" },
  { key: "Write-offs", color: "#6366F1" },
  { key: "Other Revenue", color: "#14B8A6" },
];

const COLORS = REVENUE_GROUPS.map((g) => g.color);

function buildRevenueData(accounts) {
  const groups = {};
  for (const acc of accounts) {
    const name = acc.name;
    const val = acc.fy2026 ?? 0;

    const group = REVENUE_GROUPS.find(
      (g) => name.toLowerCase() === g.key.toLowerCase(),
    );
    if (!group) continue;

    if (!groups[group.key]) {
      groups[group.key] = { actual: 0, budget: 0, fy2025: 0 };
    }
    groups[group.key].actual += val;
    groups[group.key].budget += acc.budget ?? val;
    groups[group.key].fy2025 += acc.fy2025 ?? 0;
  }
  return groups;
}

// Fallback when no upload exists in local storage (e.g. during server
// prerender, where there is no localStorage). Empty → dashboard renders zeros
// until the client hydrates with any uploaded data.
const SAMPLE_ACCOUNTS = [];

export default function RevenuePage() {
  const { revenueData, revenueItems, totalRevenue, totalBudget } = useMemo(() => {
    const pnl = getUpload("pnl");
    const budgetUpload = getUpload("budget");

    const budgetMap = {};
    if (budgetUpload) {
      for (const s of Object.values(budgetUpload.sheets)) {
        for (const a of s.accounts) budgetMap[a.name.toLowerCase()] = a.fy2026;
      }
    }

    const accounts = [];
    if (pnl) {
      for (const s of Object.values(pnl.sheets)) {
        for (const a of s.accounts) {
          accounts.push({
            name: a.name,
            fy2026: a.fy2026,
            fy2025: a.fy2025,
            months: a.months || {},
            budget: budgetMap[a.name.toLowerCase()] ?? a.fy2026 ?? null,
          });
        }
      }
    } else {
      for (const a of SAMPLE_ACCOUNTS) {
        accounts.push({
          ...a,
          budget: budgetMap[a.name.toLowerCase()] ?? a.budget ?? a.fy2026,
        });
      }
    }

    const revenueData = buildRevenueData(accounts);
    const revenueItems = REVENUE_GROUPS.map((g) => ({
      name: g.key,
      actual: Math.round(revenueData[g.key]?.actual || 0),
      budget: Math.round(revenueData[g.key]?.budget || 0),
      fy2025: Math.round(revenueData[g.key]?.fy2025 || 0),
    }));
    const totalRevenue = revenueItems.reduce((s, i) => s + i.actual, 0);
    const totalBudget = revenueItems.reduce((s, i) => s + i.budget, 0);

    return { revenueData, revenueItems, totalRevenue, totalBudget };
  }, []);

  const variance = totalRevenue - totalBudget;
  const varPct = totalBudget ? variance / totalBudget : 0;

  return (
    <div className="h-full overflow-auto p-6">
      <div className="mx-auto max-w-6xl space-y-5">
        {/* Hero */}
        <div className="rounded-xl bg-gradient-to-br from-[#0F1B6B] to-[#091FBE] p-6 text-white shadow-lg">
          <p className="text-xs font-semibold uppercase tracking-wider opacity-80">
            Revenue Dashboard A+S
          </p>
          <p className="mt-1 text-3xl font-bold tracking-tight">
            ${fmtMoney(totalRevenue, false)}
          </p>
          <p className="text-sm opacity-80">Total Revenue</p>
          <div className="mt-4 flex flex-wrap gap-6">
            <div>
              <p className="text-[10px] uppercase tracking-wide opacity-70">vs Budget</p>
              <p className={`text-lg font-bold ${variance >= 0 ? "text-green-300" : "text-red-300"}`}>
                {variance >= 0 ? "\u25B2" : "\u25BC"} {fmtPct(varPct)}
              </p>
            </div>
            <div>
              <p className="text-[10px] uppercase tracking-wide opacity-70">Budget</p>
              <p className="text-lg font-bold">${fmtMoney(totalBudget, false)}</p>
            </div>
            <div>
              <p className="text-[10px] uppercase tracking-wide opacity-70">Service Lines</p>
              <p className="text-lg font-bold">{revenueItems.filter((i) => i.actual > 0).length}</p>
            </div>
          </div>
        </div>

        {/* KPI Row */}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {revenueItems.filter((i) => Math.abs(i.actual) > 0).slice(0, 4).map((item) => {
            const vs$ = item.actual - item.budget;
            const vsPct = item.budget ? vs$ / item.budget : 0;
            return (
              <div key={item.name} className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-gray-500">{item.name}</p>
                <p className="mt-1 text-2xl font-bold text-[#0F1B6B]">${fmtMoney(item.actual, false)}</p>
                <p className={`mt-1 text-xs font-semibold ${vs$ >= 0 ? "text-green-600" : "text-red-600"}`}>
                  {fmtPct(vsPct)} vs Bud
                </p>
              </div>
            );
          })}
        </div>

        {/* Charts */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
            <h4 className="text-xs font-bold uppercase tracking-wider text-[#0F1B6B]">
              Revenue by Service Line
            </h4>
            <p className="mb-3 text-xs italic text-gray-400">Actual vs Budget — Full Year</p>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={revenueItems}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                  <XAxis dataKey="name" tick={{ fontSize: 10 }} angle={-20} textAnchor="end" height={60} />
                  <YAxis tick={{ fontSize: 10 }} />
                  <Tooltip formatter={(v) => "$" + v.toLocaleString()} />
                  <Legend wrapperStyle={{ fontSize: "11px" }} />
                  <Bar dataKey="actual" name="Actual" fill="#091FBE" radius={[3, 3, 0, 0]} />
                  <Bar dataKey="budget" name="Budget" fill="#CBD5E1" radius={[3, 3, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
            <h4 className="text-xs font-bold uppercase tracking-wider text-[#0F1B6B]">
              Revenue Mix
            </h4>
            <p className="mb-3 text-xs italic text-gray-400">Share by service line</p>
            <div className="flex h-64 items-center justify-center">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={revenueItems.filter((i) => Math.abs(i.actual) > 0)}
                    dataKey="actual"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    outerRadius={80}
                    label={({ name, percent }) =>
                      `${name} ${(percent * 100).toFixed(0)}%`
                    }
                    labelLine={false}
                  >
                    {revenueItems
                      .filter((i) => Math.abs(i.actual) > 0)
                      .map((_, idx) => (
                        <Cell key={idx} fill={COLORS[idx % COLORS.length]} />
                      ))}
                  </Pie>
                  <Tooltip formatter={(v) => "$" + v.toLocaleString()} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>

        {/* Revenue Detail Table */}
        <div className="rounded-xl border border-gray-200 bg-white shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b-2 border-[#0F1B6B]">
                  <th className="px-4 py-3 text-left text-[10.5px] font-bold uppercase tracking-wider text-[#0F1B6B]">Service Line</th>
                  <th className="px-4 py-3 text-right text-[10.5px] font-bold uppercase tracking-wider text-[#0F1B6B]">Actual</th>
                  <th className="px-4 py-3 text-right text-[10.5px] font-bold uppercase tracking-wider text-[#0F1B6B]">Budget</th>
                  <th className="px-4 py-3 text-right text-[10.5px] font-bold uppercase tracking-wider text-[#0F1B6B]">Var $</th>
                  <th className="px-4 py-3 text-right text-[10.5px] font-bold uppercase tracking-wider text-[#0F1B6B]">Var %</th>
                  <th className="px-4 py-3 text-right text-[10.5px] font-bold uppercase tracking-wider text-[#0F1B6B]">Share</th>
                </tr>
              </thead>
              <tbody>
                {revenueItems.map((item) => {
                  const v$ = item.actual - item.budget;
                  const vP = item.budget ? v$ / item.budget : 0;
                  const share = totalRevenue ? item.actual / totalRevenue : 0;
                  return (
                    <tr key={item.name} className="border-b border-gray-100 hover:bg-gray-50">
                      <td className="px-4 py-2 font-medium text-gray-700">{item.name}</td>
                      <td className="px-4 py-2 text-right font-mono">${fmtMoney(item.actual)}</td>
                      <td className="px-4 py-2 text-right font-mono">${fmtMoney(item.budget)}</td>
                      <td className={`px-4 py-2 text-right font-mono font-semibold ${v$ >= 0 ? "text-green-600" : "text-red-600"}`}>${fmtMoney(v$)}</td>
                      <td className={`px-4 py-2 text-right font-mono font-semibold ${v$ >= 0 ? "text-green-600" : "text-red-600"}`}>{fmtPct(vP)}</td>
                      <td className="px-4 py-2 text-right font-mono text-gray-500">{fmtPct(share)}</td>
                    </tr>
                  );
                })}
                <tr className="border-t-2 border-[#0F1B6B] bg-[#0F1B6B] text-white font-bold">
                  <td className="px-4 py-4">Total Revenue</td>
                  <td className="px-4 py-4 text-right">${fmtMoney(totalRevenue, false)}</td>
                  <td className="px-4 py-4 text-right">${fmtMoney(totalBudget, false)}</td>
                  <td className="px-4 py-4 text-right">${fmtMoney(variance)}</td>
                  <td className="px-4 py-4 text-right">{fmtPct(varPct)}</td>
                  <td className="px-4 py-4 text-right">100%</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
