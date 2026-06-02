"use client";

import { useMemo } from "react";
import { getUpload } from "@/lib/local-store";
import { bucketTotals, fmtMoney, fmtPct, inferGroup, SAMPLE_ACCOUNTS } from "@/lib/pnl-utils";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
  Legend,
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

function buildMoMBuckets(accounts, budgetMap) {
  const buckets = {};
  for (const acc of accounts) {
    const group = inferGroup(acc.name);
    if (!group) continue;
    if (!buckets[group]) {
      buckets[group] = { actual: 0, budget: 0, accounts: [], months: {} };
    }
    const actual = acc.fy2026 ?? 0;
    const budget = budgetMap[acc.name.toLowerCase()] ?? actual;
    buckets[group].actual += actual;
    buckets[group].budget += budget;
    buckets[group].accounts.push({ name: acc.name, actual, budget });

    const months = acc.months || {};
    for (const [mid, val] of Object.entries(months)) {
      if (!buckets[group].months[mid]) buckets[group].months[mid] = { actual: 0, budget: 0 };
      buckets[group].months[mid].actual += val;
      const key = acc.name.toLowerCase();
      const monthlyBudget = budgetMap[key] ? budgetMap[key] / 12 : 0;
      buckets[group].months[mid].budget += monthlyBudget;
    }
  }
  return buckets;
}

function getCurrentMonthIndex() {
  const now = new Date();
  const m = now.getMonth();
  return m >= 6 ? m - 6 : m + 6;
}

export default function MoMPage() {
  const { buckets, totals, revenueItems, monthlyComparison, currentMonth, prevMonth, currentMonthLabel } = useMemo(() => {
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

    const buckets = buildMoMBuckets(accounts, budgetMap);
    const totals = bucketTotals(buckets);

    const cmIdx = getCurrentMonthIndex();
    const pmIdx = cmIdx > 0 ? cmIdx - 1 : 0;
    const currentMonth = MONTH_IDS[cmIdx];
    const prevMonth = MONTH_IDS[pmIdx];
    const currentMonthLabel = MONTHS_LABEL[cmIdx];
    const prevMonthLabel = MONTHS_LABEL[pmIdx];

    const revenueItems = [];
    for (const g of REVENUE_GROUPS) {
      const b = buckets[g];
      if (!b) continue;
      const cm = b.months[currentMonth] || { actual: 0, budget: 0 };
      const pm = b.months[prevMonth] || { actual: 0, budget: 0 };
      revenueItems.push({
        name: g,
        currentActual: Math.round(cm.actual),
        currentBudget: Math.round(cm.budget),
        prevActual: Math.round(pm.actual),
      });
    }

    const monthlyComparison = MONTH_IDS.map((mid, i) => {
      let actual = 0, budget = 0;
      for (const g of REVENUE_GROUPS) {
        const b = buckets[g];
        if (!b) continue;
        const m = b.months[mid] || { actual: 0, budget: 0 };
        actual += m.actual;
        budget += m.budget;
      }
      return { month: MONTHS_LABEL[i], actual: Math.round(actual), budget: Math.round(budget) };
    });

    return { buckets, totals, revenueItems, monthlyComparison, currentMonth, prevMonth, currentMonthLabel };
  }, []);

  return (
    <div className="h-full overflow-auto p-6">
      <div className="mx-auto max-w-6xl space-y-5">
        {/* Hero */}
        <div className="rounded-xl bg-gradient-to-br from-[#0F1B6B] to-[#091FBE] p-6 text-white shadow-lg">
          <p className="text-xs font-semibold uppercase tracking-wider opacity-80">
            Month-on-Month — {currentMonthLabel}
          </p>
          <p className="mt-1 text-3xl font-bold tracking-tight">
            ${fmtMoney(totals.np, false)}
          </p>
          <p className="text-sm opacity-80">Net Profit (MTD)</p>
          <div className="mt-4 flex flex-wrap gap-6">
            <div>
              <p className="text-[10px] uppercase tracking-wide opacity-70">Revenue</p>
              <p className="text-lg font-bold">${fmtMoney(totals.revenue, false)}</p>
            </div>
            <div>
              <p className="text-[10px] uppercase tracking-wide opacity-70">Gross Margin</p>
              <p className="text-lg font-bold">{fmtPct(totals.grossMargin)}</p>
            </div>
            <div>
              <p className="text-[10px] uppercase tracking-wide opacity-70">OpEx</p>
              <p className="text-lg font-bold">${fmtMoney(totals.opex, false)}</p>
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
                <p className="text-[10px] font-semibold uppercase tracking-wider text-gray-500">
                  {item.label}
                </p>
                <p className="mt-1 text-2xl font-bold text-[#0F1B6B]">
                  ${fmtMoney(item.value, false)}
                </p>
                <p className={`mt-1 text-xs font-semibold ${vs >= 0 ? "text-green-600" : "text-red-600"}`}>
                  vs Bud: {fmtPct(vsPct)}
                </p>
              </div>
            );
          })}
        </div>

        {/* Monthly Trend */}
        <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
          <h4 className="text-xs font-bold uppercase tracking-wider text-[#0F1B6B]">
            Monthly Revenue Trend
          </h4>
          <p className="mb-3 text-xs italic text-gray-400">Actual vs Budget — FY2026</p>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={monthlyComparison}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 10 }} />
                <Tooltip formatter={(v) => "$" + v.toLocaleString()} />
                <Legend wrapperStyle={{ fontSize: "11px" }} />
                <Bar dataKey="actual" name="Actual" fill="#091FBE" radius={[3, 3, 0, 0]} />
                <Bar dataKey="budget" name="Budget" fill="#CBD5E1" radius={[3, 3, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Revenue by Service Line — Current Month */}
        <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
          <h4 className="text-xs font-bold uppercase tracking-wider text-[#0F1B6B]">
            Revenue by Service Line — {currentMonthLabel}
          </h4>
          <p className="mb-3 text-xs italic text-gray-400">Current Month Actual vs Budget</p>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={revenueItems}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                <XAxis dataKey="name" tick={{ fontSize: 10 }} angle={-20} textAnchor="end" height={60} />
                <YAxis tick={{ fontSize: 10 }} />
                <Tooltip formatter={(v) => "$" + v.toLocaleString()} />
                <Legend wrapperStyle={{ fontSize: "11px" }} />
                <Bar dataKey="currentActual" name="Actual" fill="#091FBE" radius={[3, 3, 0, 0]} />
                <Bar dataKey="currentBudget" name="Budget" fill="#CBD5E1" radius={[3, 3, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* P&L Table */}
        <div className="rounded-xl border border-gray-200 bg-white shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b-2 border-[#0F1B6B]">
                  <th className="px-4 py-3 text-left text-[10.5px] font-bold uppercase tracking-wider text-[#0F1B6B]">Account</th>
                  <th className="px-4 py-3 text-right text-[10.5px] font-bold uppercase tracking-wider text-[#0F1B6B]">FY2026</th>
                  <th className="px-4 py-3 text-right text-[10.5px] font-bold uppercase tracking-wider text-[#0F1B6B]">Budget</th>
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
                  <td className="px-4 py-2 pl-8 text-xs italic text-gray-500" colSpan={5}>
                    Gross Margin: {fmtPct(totals.grossMargin)} (Budget: {fmtPct(totals.grossMarginBud)})
                  </td>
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
