"use client";

import { useMemo } from "react";
import { getUpload } from "@/lib/local-store";
import { bucketTotals, fmtMoney, fmtPct, inferGroup } from "@/lib/pnl-utils";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
  Legend,
  AreaChart,
  Area,
} from "recharts";

const REVENUE_GROUPS = [
  "Admin Support",
  "ATS",
  "Bookkeeping - Recurring",
  "Consulting",
  "DMS - Other",
  "DMS - POS Works",
  "Implementation and cleanup",
  "Write-offs",
  "Other Revenue",
];

const MONTHS_LABEL = [
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
];

const MONTH_IDS = [
  "2025-07", "2025-08", "2025-09", "2025-10", "2025-11", "2025-12",
  "2026-01", "2026-02", "2026-03", "2026-04", "2026-05", "2026-06",
];

function getYTDMonthIds() {
  const now = new Date();
  const m = now.getMonth();
  const currentIdx = m >= 6 ? m - 6 : m + 6;
  return MONTH_IDS.slice(0, currentIdx + 1);
}

function buildYTDData(accounts, budgetMap) {
  const ytdIds = getYTDMonthIds();
  const ytdBuckets = {};
  for (const acc of accounts) {
    const group = inferGroup(acc.name);
    if (!group) continue;
    if (!ytdBuckets[group]) ytdBuckets[group] = { actual: 0, budget: 0, accounts: [] };
    const months = acc.months || {};
    let actTotal = 0, budTotal = 0;
    for (const mid of ytdIds) {
      if (months[mid] != null) actTotal += months[mid];
    }
    const monthlyBud = budgetMap[acc.name.toLowerCase()]
      ? budgetMap[acc.name.toLowerCase()] / 12
      : 0;
    budTotal += monthlyBud * ytdIds.length;
    ytdBuckets[group].actual += actTotal;
    ytdBuckets[group].budget += budTotal;
    ytdBuckets[group].accounts.push({ name: acc.name, actual: actTotal, budget: budTotal });
  }
  return ytdBuckets;
}

function buildCumulativeMonthly(accounts, budgetMap) {
  const ytdIds = getYTDMonthIds();
  return ytdIds.map((mid, i) => {
    let actual = 0, budget = 0;
    for (const acc of accounts) {
      const months = acc.months || {};
      if (months[mid] != null) actual += months[mid];
      const monthlyBud = budgetMap[acc.name.toLowerCase()]
        ? budgetMap[acc.name.toLowerCase()] / 12
        : 0;
      budget += monthlyBud;
    }
    return {
      month: MONTHS_LABEL[i],
      actual: Math.round(actual),
      budget: Math.round(budget),
    };
  });
}

// Fallback when no upload exists in local storage (e.g. during server
// prerender, where there is no localStorage). Empty → dashboard renders zeros
// until the client hydrates with any uploaded data.
const SAMPLE_ACCOUNTS = [];

export default function YTDPage() {
  const { buckets, totals, revenueItems, cumulativeData } = useMemo(() => {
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
            months: a.months || {},
            budget: budgetMap[a.name.toLowerCase()] ?? a.fy2026 ?? null,
          });
        }
      }
    } else {
      for (const a of SAMPLE_ACCOUNTS) {
        accounts.push({ ...a, budget: budgetMap[a.name.toLowerCase()] ?? a.budget ?? a.fy2026, months: a.months || {} });
      }
    }

    const buckets = buildYTDData(accounts, budgetMap);
    const totals = bucketTotals(buckets);

    const revenueItems = [];
    for (const g of REVENUE_GROUPS) {
      const b = buckets[g];
      if (!b) continue;
      revenueItems.push({ name: g, actual: Math.round(b.actual), budget: Math.round(b.budget) });
    }

    const cumulativeData = buildCumulativeMonthly(accounts, budgetMap);

    return { buckets, totals, revenueItems, cumulativeData };
  }, []);

  const variance = totals.revenue - totals.revenueBud;
  const varPct = totals.revenueBud ? variance / totals.revenueBud : 0;

  return (
    <div className="h-full overflow-auto p-6">
      <div className="mx-auto max-w-6xl space-y-5">
        {/* Hero */}
        <div className="rounded-xl bg-gradient-to-br from-[#0F1B6B] to-[#091FBE] p-6 text-white shadow-lg">
          <p className="text-xs font-semibold uppercase tracking-wider opacity-80">
            Year-to-Date — Actuals vs Budget
          </p>
          <p className="mt-1 text-3xl font-bold tracking-tight">
            ${fmtMoney(totals.np, false)}
          </p>
          <p className="text-sm opacity-80">Net Profit (YTD)</p>
          <div className="mt-4 flex flex-wrap gap-6">
            <div>
              <p className="text-[10px] uppercase tracking-wide opacity-70">YTD Revenue</p>
              <p className="text-lg font-bold">${fmtMoney(totals.revenue, false)}</p>
            </div>
            <div>
              <p className="text-[10px] uppercase tracking-wide opacity-70">vs Budget</p>
              <p className={`text-lg font-bold ${variance >= 0 ? "text-green-300" : "text-red-300"}`}>
                {variance >= 0 ? "\u25B2" : "\u25BC"} {fmtPct(varPct)}
              </p>
            </div>
            <div>
              <p className="text-[10px] uppercase tracking-wide opacity-70">Gross Margin</p>
              <p className="text-lg font-bold">{fmtPct(totals.grossMargin)}</p>
            </div>
          </div>
        </div>

        {/* KPI Row */}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[
            { label: "Net Profit", value: totals.np, bud: totals.npBud },
            { label: "Revenue", value: totals.revenue, bud: totals.revenueBud },
            { label: "Gross Profit", value: totals.gp, bud: totals.gpBud },
            { label: "OpEx", value: totals.opex, bud: totals.opexBud },
          ].map((item) => {
            const vs = item.value - item.bud;
            const vsPct = item.bud ? vs / item.bud : 0;
            return (
              <div key={item.label} className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-gray-500">{item.label}</p>
                <p className="mt-1 text-2xl font-bold text-[#0F1B6B]">${fmtMoney(item.value, false)}</p>
                <p className={`mt-1 text-xs font-semibold ${vs >= 0 ? "text-green-600" : "text-red-600"}`}>
                  vs Bud: {fmtPct(vsPct)}
                </p>
              </div>
            );
          })}
        </div>

        {/* Cumulative Charts */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
            <h4 className="text-xs font-bold uppercase tracking-wider text-[#0F1B6B]">
              YTD Revenue — Cumulative
            </h4>
            <p className="mb-3 text-xs italic text-gray-400">Running total through current month</p>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={cumulativeData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                  <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 10 }} />
                  <Tooltip formatter={(v) => "$" + v.toLocaleString()} />
                  <Legend wrapperStyle={{ fontSize: "11px" }} />
                  <Area type="monotone" dataKey="actual" name="Actual" stroke="#091FBE" fill="#091FBE" fillOpacity={0.15} strokeWidth={2} />
                  <Area type="monotone" dataKey="budget" name="Budget" stroke="#CBD5E1" fill="#CBD5E1" fillOpacity={0.15} strokeWidth={2} strokeDasharray="4 4" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
            <h4 className="text-xs font-bold uppercase tracking-wider text-[#0F1B6B]">
              YTD Revenue by Service Line
            </h4>
            <p className="mb-3 text-xs italic text-gray-400">Actual vs Budget</p>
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
        </div>

        {/* P&L Table */}
        <div className="rounded-xl border border-gray-200 bg-white shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b-2 border-[#0F1B6B]">
                  <th className="px-4 py-3 text-left text-[10.5px] font-bold uppercase tracking-wider text-[#0F1B6B]">Account</th>
                  <th className="px-4 py-3 text-right text-[10.5px] font-bold uppercase tracking-wider text-[#0F1B6B]">YTD Actual</th>
                  <th className="px-4 py-3 text-right text-[10.5px] font-bold uppercase tracking-wider text-[#0F1B6B]">YTD Budget</th>
                  <th className="px-4 py-3 text-right text-[10.5px] font-bold uppercase tracking-wider text-[#0F1B6B]">Var $</th>
                  <th className="px-4 py-3 text-right text-[10.5px] font-bold uppercase tracking-wider text-[#0F1B6B]">Var %</th>
                </tr>
              </thead>
              <tbody>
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
                      <td className="px-4 py-2 text-right font-mono">${fmtMoney(b.actual)}</td>
                      <td className="px-4 py-2 text-right font-mono">${fmtMoney(b.budget)}</td>
                      <td className={`px-4 py-2 text-right font-mono font-semibold ${v$ >= 0 ? "text-green-600" : "text-red-600"}`}>${fmtMoney(v$)}</td>
                      <td className={`px-4 py-2 text-right font-mono font-semibold ${v$ >= 0 ? "text-green-600" : "text-red-600"}`}>{fmtPct(vP)}</td>
                    </tr>
                  );
                })}

                <tr className="bg-blue-50">
                  <td className="px-4 py-3 text-xs font-bold uppercase tracking-wider text-[#091FBE]" colSpan={5}>Cost of Sales</td>
                </tr>
                {(buckets["Cost of Sales"]?.accounts || []).map((a, i) => {
                  const v$ = a.actual - a.budget;
                  const vP = a.budget ? v$ / a.budget : 0;
                  return (
                    <tr key={`cos-${i}`} className="border-b border-gray-100 hover:bg-gray-50">
                      <td className="px-4 py-2 pl-8 text-gray-600">{a.name}</td>
                      <td className="px-4 py-2 text-right font-mono">${fmtMoney(a.actual)}</td>
                      <td className="px-4 py-2 text-right font-mono">${fmtMoney(a.budget)}</td>
                      <td className={`px-4 py-2 text-right font-mono ${v$ >= 0 ? "text-green-600" : "text-red-600"}`}>${fmtMoney(v$)}</td>
                      <td className={`px-4 py-2 text-right font-mono ${v$ >= 0 ? "text-green-600" : "text-red-600"}`}>{fmtPct(vP)}</td>
                    </tr>
                  );
                })}

                <tr className="border-y-2 border-green-600 bg-green-50">
                  <td className="px-4 py-3 font-bold text-green-800">Gross Profit</td>
                  <td className="px-4 py-3 text-right font-bold text-green-800">${fmtMoney(totals.gp, false)}</td>
                  <td className="px-4 py-3 text-right font-bold text-green-800">${fmtMoney(totals.gpBud, false)}</td>
                  <td className={`px-4 py-3 text-right font-bold ${totals.gp - totals.gpBud >= 0 ? "text-green-800" : "text-red-600"}`}>${fmtMoney(totals.gp - totals.gpBud)}</td>
                  <td className={`px-4 py-3 text-right font-bold ${totals.gp - totals.gpBud >= 0 ? "text-green-800" : "text-red-600"}`}>{fmtPct((totals.gp - totals.gpBud) / (totals.gpBud || 1))}</td>
                </tr>
                <tr className="border-b border-gray-200 bg-gray-50">
                  <td className="px-4 py-2 pl-8 text-xs italic text-gray-500" colSpan={5}>Gross Margin: {fmtPct(totals.grossMargin)} (Budget: {fmtPct(totals.grossMarginBud)})</td>
                </tr>

                <tr className="bg-blue-50">
                  <td className="px-4 py-3 text-xs font-bold uppercase tracking-wider text-[#091FBE]" colSpan={5}>Operating Expenses</td>
                </tr>
                {(buckets["Operating Expenses"]?.accounts || []).map((a, i) => {
                  const v$ = a.actual - a.budget;
                  const vP = a.budget ? v$ / a.budget : 0;
                  return (
                    <tr key={`opex-${i}`} className="border-b border-gray-100 hover:bg-gray-50">
                      <td className="px-4 py-2 pl-8 text-gray-600">{a.name}</td>
                      <td className="px-4 py-2 text-right font-mono">${fmtMoney(a.actual)}</td>
                      <td className="px-4 py-2 text-right font-mono">${fmtMoney(a.budget)}</td>
                      <td className={`px-4 py-2 text-right font-mono ${v$ >= 0 ? "text-green-600" : "text-red-600"}`}>${fmtMoney(v$)}</td>
                      <td className={`px-4 py-2 text-right font-mono ${v$ >= 0 ? "text-green-600" : "text-red-600"}`}>{fmtPct(vP)}</td>
                    </tr>
                  );
                })}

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
