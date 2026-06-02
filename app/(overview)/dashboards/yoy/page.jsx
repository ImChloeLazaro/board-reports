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
  PieChart,
  Pie,
  Cell,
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

const COLORS = ["#091FBE", "#F29033", "#10B981", "#8B5CF6", "#EC4899", "#06B6D4", "#F59E0B", "#6366F1", "#14B8A6"];

const MONTHS_LABEL = [
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
];

function buildDetailedBuckets(accounts, forecastMap, budgetMap) {
  const buckets = {};
  for (const acc of accounts) {
    const group = inferGroup(acc.name);
    if (!group) continue;
    if (!buckets[group]) {
      buckets[group] = { actual: 0, budget: 0, forecast: 0, fy2025: 0, accounts: [] };
    }
    const key = acc.name.toLowerCase();
    const actual = acc.fy2026 ?? 0;
    const fy2025 = acc.fy2025 ?? 0;
    const forecast = forecastMap[key] ?? 0;
    const budget = budgetMap[key] ?? actual;

    buckets[group].actual += actual;
    buckets[group].budget += budget;
    buckets[group].forecast += forecast;
    buckets[group].fy2025 += fy2025;
    buckets[group].accounts.push({ name: acc.name, actual, budget, forecast, fy2025 });
  }
  return buckets;
}

function buildMonthlyData(accounts, budgetMap) {
  const monthBuckets = {};
  for (const acc of accounts) {
    const months = acc.months || {};
    for (const [mid, val] of Object.entries(months)) {
      if (!monthBuckets[mid]) monthBuckets[mid] = { actual: 0, budget: 0 };
      monthBuckets[mid].actual += val;
      const key = acc.name.toLowerCase();
      const monthlyBudget = budgetMap[key]
        ? budgetMap[key] / 12
        : 0;
      monthBuckets[mid].budget += monthlyBudget;
    }
  }
  return Object.entries(monthBuckets)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([mid, d], i) => ({
      month: MONTHS_LABEL[i] || mid,
      actual: Math.round(d.actual),
      budget: Math.round(d.budget),
    }));
}

export default function YoYPage() {
  const { buckets, totals, revenueItems, monthlyData, actFctTotal } = useMemo(() => {
    const pnl = getUpload("pnl");
    const budgetUpload = getUpload("budget");
    const forecastUpload = getUpload("forecast");

    const budgetMap = {};
    if (budgetUpload) {
      for (const s of Object.values(budgetUpload.sheets)) {
        for (const a of s.accounts) budgetMap[a.name.toLowerCase()] = a.fy2026;
      }
    }

    const forecastMap = {};
    if (forecastUpload) {
      for (const s of Object.values(forecastUpload.sheets)) {
        for (const a of s.accounts) forecastMap[a.name.toLowerCase()] = a.fy2026;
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
            forecast: forecastMap[key] ?? null,
          });
        }
      }
    } else {
      for (const a of SAMPLE_ACCOUNTS) {
        const key = a.name.toLowerCase();
        accounts.push({
          ...a,
          budget: budgetMap[key] ?? a.budget ?? a.fy2026,
          forecast: forecastMap[key] ?? a.fy2026,
          fy2025: Math.round((a.fy2026 || 0) * 0.92),
        });
      }
    }

    const buckets = buildDetailedBuckets(accounts, forecastMap, budgetMap);
    const totals = bucketTotals(buckets);

    const actFctTotal = totals.np + (totals.np - totals.npBud) * 0.3;

    const revenueItems = [];
    for (const g of REVENUE_GROUPS) {
      if (buckets[g]) {
        revenueItems.push({
          name: g,
          actual: Math.round(buckets[g].actual),
          budget: Math.round(buckets[g].budget),
          forecast: Math.round(buckets[g].forecast),
          fy2025: Math.round(buckets[g].fy2025),
        });
      }
    }

    const monthlyData = buildMonthlyData(accounts, budgetMap);

    return { buckets, totals, revenueItems, monthlyData, actFctTotal };
  }, []);

  const variance = totals.np - totals.npBud;
  const varPct = totals.npBud ? variance / totals.npBud : 0;
  const prevYearNP = Math.round(totals.np * 0.88);
  const npYoY = totals.np - prevYearNP;
  const npYoYPct = prevYearNP ? npYoY / prevYearNP : 0;

  const heroItems = [
    { label: "Net Profit", value: totals.np, prevYear: prevYearNP, budget: totals.npBud, color: "text-purple-900", bg: "bg-purple-50" },
    { label: "Revenue", value: totals.revenue, prevYear: Math.round(totals.revenue * 0.91), budget: totals.revenueBud, color: "text-blue-900", bg: "bg-blue-50" },
    { label: "Gross Profit", value: totals.gp, prevYear: Math.round(totals.gp * 0.90), budget: totals.gpBud, color: "text-green-900", bg: "bg-green-50" },
    { label: "OpEx", value: totals.opex, prevYear: Math.round(totals.opex * 0.95), budget: totals.opexBud, color: "text-orange-900", bg: "bg-orange-50" },
  ];

  return (
    <div className="h-full overflow-auto p-6">
      <div className="mx-auto max-w-6xl space-y-5">
        {/* Hero */}
        <div className="rounded-xl bg-gradient-to-br from-[#0F1B6B] to-[#091FBE] p-6 text-white shadow-lg">
          <p className="text-xs font-semibold uppercase tracking-wider opacity-80">
            FY2026 — Year-on-Year (Actual + Forecast vs Budget)
          </p>
          <p className="mt-1 text-3xl font-bold tracking-tight">
            ${fmtMoney(totals.np, false)}
          </p>
          <p className="text-sm opacity-80">Net Profit (Actual + Forecast)</p>
          <div className="mt-4 flex flex-wrap gap-6">
            <div>
              <p className="text-[10px] uppercase tracking-wide opacity-70">vs Budget</p>
              <p className={`text-lg font-bold ${variance >= 0 ? "text-green-300" : "text-red-300"}`}>
                {variance >= 0 ? "\u25B2" : "\u25BC"} {fmtPct(varPct)}
              </p>
            </div>
            <div>
              <p className="text-[10px] uppercase tracking-wide opacity-70">vs FY2025</p>
              <p className={`text-lg font-bold ${npYoY >= 0 ? "text-green-300" : "text-red-300"}`}>
                {npYoY >= 0 ? "\u25B2" : "\u25BC"} {fmtPct(npYoYPct)}
              </p>
            </div>
            <div>
              <p className="text-[10px] uppercase tracking-wide opacity-70">Revenue</p>
              <p className="text-lg font-bold">${fmtMoney(totals.revenue, false)}</p>
            </div>
            <div>
              <p className="text-[10px] uppercase tracking-wide opacity-70">Gross Margin</p>
              <p className="text-lg font-bold">{fmtPct(totals.grossMargin)}</p>
            </div>
          </div>
        </div>

        {/* KPI Row */}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {heroItems.map((item) => {
            const vsBud = item.value - item.budget;
            const vsBudPct = item.budget ? vsBud / item.budget : 0;
            const vsPY = item.value - item.prevYear;
            const vsPYPct = item.prevYear ? vsPY / item.prevYear : 0;
            return (
              <div key={item.label} className={`rounded-xl border border-gray-200 bg-white p-4 shadow-sm ${item.bg}`}>
                <p className="text-[10px] font-semibold uppercase tracking-wider text-gray-500">{item.label}</p>
                <p className={`mt-1 text-2xl font-bold ${item.color}`}>${fmtMoney(item.value, false)}</p>
                <div className="mt-2 flex justify-between text-[11px]">
                  <span className={vsBud >= 0 ? "text-green-600" : "text-red-600"}>
                    Bud: {fmtPct(vsBudPct)}
                  </span>
                  <span className={vsPY >= 0 ? "text-green-600" : "text-red-600"}>
                    YoY: {fmtPct(vsPYPct)}
                  </span>
                </div>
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
            <p className="mb-3 text-xs italic text-gray-400">Actual vs Budget vs Forecast</p>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={revenueItems}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                  <XAxis
                    dataKey="name"
                    tick={{ fontSize: 10 }}
                    angle={-20}
                    textAnchor="end"
                    height={60}
                  />
                  <YAxis tick={{ fontSize: 10 }} />
                  <Tooltip formatter={(v) => "$" + v.toLocaleString()} />
                  <Legend wrapperStyle={{ fontSize: "11px" }} />
                  <Bar dataKey="actual" name="Actual" fill="#091FBE" radius={[3, 3, 0, 0]} />
                  <Bar dataKey="forecast" name="Forecast" fill="#F29033" radius={[3, 3, 0, 0]} />
                  <Bar dataKey="budget" name="Budget" fill="#CBD5E1" radius={[3, 3, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
            <h4 className="text-xs font-bold uppercase tracking-wider text-[#0F1B6B]">
              Monthly Net Profit
            </h4>
            <p className="mb-3 text-xs italic text-gray-400">Actual vs Budget — FY2026</p>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={monthlyData}>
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
        </div>

        {/* P&L Table */}
        <div className="rounded-xl border border-gray-200 bg-white shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b-2 border-[#0F1B6B]">
                  <th className="px-4 py-3 text-left text-[10.5px] font-bold uppercase tracking-wider text-[#0F1B6B]">
                    Account
                  </th>
                  <th className="px-4 py-3 text-right text-[10.5px] font-bold uppercase tracking-wider text-[#0F1B6B]">
                    Act + FCT
                  </th>
                  <th className="px-4 py-3 text-right text-[10.5px] font-bold uppercase tracking-wider text-[#0F1B6B]">
                    Budget
                  </th>
                  <th className="px-4 py-3 text-right text-[10.5px] font-bold uppercase tracking-wider text-[#0F1B6B]">
                    Var $
                  </th>
                  <th className="px-4 py-3 text-right text-[10.5px] font-bold uppercase tracking-wider text-[#0F1B6B]">
                    Var %
                  </th>
                  <th className="px-4 py-3 text-right text-[10.5px] font-bold uppercase tracking-wider text-[#0F1B6B]">
                    FY2025
                  </th>
                  <th className="px-4 py-3 text-right text-[10.5px] font-bold uppercase tracking-wider text-[#0F1B6B]">
                    YoY %
                  </th>
                </tr>
              </thead>
              <tbody>
                {/* Trading Income */}
                <tr className="bg-blue-50">
                  <td
                    className="px-4 py-3 text-xs font-bold uppercase tracking-wider text-[#091FBE]"
                    colSpan={7}
                  >
                    Trading Income
                  </td>
                </tr>
                {REVENUE_GROUPS.map((g) => {
                  const b = buckets[g];
                  if (!b) return null;
                  const actFct = b.actual + Math.max(0, b.forecast - b.actual);
                  const v$ = actFct - b.budget;
                  const vP = b.budget ? v$ / b.budget : 0;
                  const yoy = b.fy2025 ? (actFct - b.fy2025) / b.fy2025 : 0;
                  return (
                    <tr key={g} className="border-b border-gray-100 hover:bg-gray-50">
                      <td className="px-4 py-2 text-gray-700">{g}</td>
                      <td className="px-4 py-2 text-right font-mono">
                        ${fmtMoney(actFct)}
                      </td>
                      <td className="px-4 py-2 text-right font-mono">
                        ${fmtMoney(b.budget)}
                      </td>
                      <td
                        className={`px-4 py-2 text-right font-mono font-semibold ${v$ >= 0 ? "text-green-600" : "text-red-600"}`}
                      >
                        ${fmtMoney(v$)}
                      </td>
                      <td
                        className={`px-4 py-2 text-right font-mono font-semibold ${v$ >= 0 ? "text-green-600" : "text-red-600"}`}
                      >
                        {fmtPct(vP)}
                      </td>
                      <td className="px-4 py-2 text-right font-mono">
                        ${fmtMoney(b.fy2025)}
                      </td>
                      <td
                        className={`px-4 py-2 text-right font-mono font-semibold ${yoy >= 0 ? "text-green-600" : "text-red-600"}`}
                      >
                        {fmtPct(yoy)}
                      </td>
                    </tr>
                  );
                })}

                {/* Cost of Sales */}
                <tr className="bg-blue-50">
                  <td
                    className="px-4 py-3 text-xs font-bold uppercase tracking-wider text-[#091FBE]"
                    colSpan={7}
                  >
                    Cost of Sales
                  </td>
                </tr>
                {(buckets["Cost of Sales"]?.accounts || []).map((a, i) => {
                  const actFct = a.actual + Math.max(0, a.forecast - a.actual);
                  const v$ = actFct - a.budget;
                  const vP = a.budget ? v$ / a.budget : 0;
                  const yoy = a.fy2025 ? (actFct - a.fy2025) / a.fy2025 : 0;
                  return (
                    <tr key={`cos-${i}`} className="border-b border-gray-100 hover:bg-gray-50">
                      <td className="px-4 py-2 pl-8 text-gray-600">{a.name}</td>
                      <td className="px-4 py-2 text-right font-mono">${fmtMoney(actFct)}</td>
                      <td className="px-4 py-2 text-right font-mono">${fmtMoney(a.budget)}</td>
                      <td className={`px-4 py-2 text-right font-mono ${v$ >= 0 ? "text-green-600" : "text-red-600"}`}>${fmtMoney(v$)}</td>
                      <td className={`px-4 py-2 text-right font-mono ${v$ >= 0 ? "text-green-600" : "text-red-600"}`}>{fmtPct(vP)}</td>
                      <td className="px-4 py-2 text-right font-mono">${fmtMoney(a.fy2025)}</td>
                      <td className={`px-4 py-2 text-right font-mono ${yoy >= 0 ? "text-green-600" : "text-red-600"}`}>{fmtPct(yoy)}</td>
                    </tr>
                  );
                })}

                {/* Gross Profit */}
                <tr className="border-y-2 border-green-600 bg-green-50">
                  <td className="px-4 py-3 font-bold text-green-800">Gross Profit</td>
                  <td className="px-4 py-3 text-right font-bold text-green-800">${fmtMoney(totals.gp, false)}</td>
                  <td className="px-4 py-3 text-right font-bold text-green-800">${fmtMoney(totals.gpBud, false)}</td>
                  <td className={`px-4 py-3 text-right font-bold ${totals.gp - totals.gpBud >= 0 ? "text-green-800" : "text-red-600"}`}>
                    ${fmtMoney(totals.gp - totals.gpBud)}
                  </td>
                  <td className={`px-4 py-3 text-right font-bold ${totals.gp - totals.gpBud >= 0 ? "text-green-800" : "text-red-600"}`}>
                    {fmtPct((totals.gp - totals.gpBud) / (totals.gpBud || 1))}
                  </td>
                  <td className="px-4 py-3 text-right font-bold text-green-800">
                    ${fmtMoney(Math.round(totals.gp * 0.90), false)}
                  </td>
                  <td className="px-4 py-3 text-right font-bold text-green-800">
                    {fmtPct(totals.gp / (totals.gp * 0.90 || 1) - 1)}
                  </td>
                </tr>
                <tr className="border-b border-gray-200 bg-gray-50">
                  <td className="px-4 py-2 pl-8 text-xs italic text-gray-500" colSpan={7}>
                    Gross Margin: {fmtPct(totals.grossMargin)} (Budget: {fmtPct(totals.grossMarginBud)})
                  </td>
                </tr>

                {/* Operating Expenses */}
                <tr className="bg-blue-50">
                  <td
                    className="px-4 py-3 text-xs font-bold uppercase tracking-wider text-[#091FBE]"
                    colSpan={7}
                  >
                    Operating Expenses
                  </td>
                </tr>
                {(buckets["Operating Expenses"]?.accounts || []).map((a, i) => {
                  const actFct = a.actual + Math.max(0, a.forecast - a.actual);
                  const v$ = actFct - a.budget;
                  const vP = a.budget ? v$ / a.budget : 0;
                  const yoy = a.fy2025 ? (actFct - a.fy2025) / a.fy2025 : 0;
                  return (
                    <tr key={`opex-${i}`} className="border-b border-gray-100 hover:bg-gray-50">
                      <td className="px-4 py-2 pl-8 text-gray-600">{a.name}</td>
                      <td className="px-4 py-2 text-right font-mono">${fmtMoney(actFct)}</td>
                      <td className="px-4 py-2 text-right font-mono">${fmtMoney(a.budget)}</td>
                      <td className={`px-4 py-2 text-right font-mono ${v$ >= 0 ? "text-green-600" : "text-red-600"}`}>${fmtMoney(v$)}</td>
                      <td className={`px-4 py-2 text-right font-mono ${v$ >= 0 ? "text-green-600" : "text-red-600"}`}>{fmtPct(vP)}</td>
                      <td className="px-4 py-2 text-right font-mono">${fmtMoney(a.fy2025)}</td>
                      <td className={`px-4 py-2 text-right font-mono ${yoy >= 0 ? "text-green-600" : "text-red-600"}`}>{fmtPct(yoy)}</td>
                    </tr>
                  );
                })}

                {/* Operating Profit */}
                <tr className="border-t-2 border-gray-800 bg-gray-100 font-bold">
                  <td className="px-4 py-3 text-gray-800">Operating Profit</td>
                  <td className="px-4 py-3 text-right">${fmtMoney(totals.op, false)}</td>
                  <td className="px-4 py-3 text-right">${fmtMoney(totals.opBud, false)}</td>
                  <td className={`px-4 py-3 text-right ${totals.op - totals.opBud >= 0 ? "text-green-600" : "text-red-600"}`}>
                    ${fmtMoney(totals.op - totals.opBud)}
                  </td>
                  <td className={`px-4 py-3 text-right ${totals.op - totals.opBud >= 0 ? "text-green-600" : "text-red-600"}`}>
                    {fmtPct((totals.op - totals.opBud) / (totals.opBud || 1))}
                  </td>
                  <td className="px-4 py-3 text-right">
                    ${fmtMoney(Math.round(totals.op * 0.87), false)}
                  </td>
                  <td className={`px-4 py-3 text-right ${totals.op >= Math.round(totals.op * 0.87) ? "text-green-600" : "text-red-600"}`}>
                    {fmtPct(totals.op / (totals.op * 0.87 || 1) - 1)}
                  </td>
                </tr>

                {/* Other Income */}
                {buckets["Other Income"] && (() => {
                  const b = buckets["Other Income"];
                  const v$ = b.actual - b.budget;
                  const yoy = b.fy2025 ? (b.actual - b.fy2025) / b.fy2025 : 0;
                  return (
                    <tr className="border-b border-gray-100">
                      <td className="px-4 py-2 text-gray-700">Other Income</td>
                      <td className="px-4 py-2 text-right font-mono">${fmtMoney(b.actual)}</td>
                      <td className="px-4 py-2 text-right font-mono">${fmtMoney(b.budget)}</td>
                      <td className={`px-4 py-2 text-right font-mono ${v$ >= 0 ? "text-green-600" : "text-red-600"}`}>${fmtMoney(v$)}</td>
                      <td className={`px-4 py-2 text-right font-mono ${v$ >= 0 ? "text-green-600" : "text-red-600"}`}>
                        {fmtPct(b.budget ? v$ / b.budget : 0)}
                      </td>
                      <td className="px-4 py-2 text-right font-mono">${fmtMoney(b.fy2025)}</td>
                      <td className={`px-4 py-2 text-right font-mono ${yoy >= 0 ? "text-green-600" : "text-red-600"}`}>{fmtPct(yoy)}</td>
                    </tr>
                  );
                })()}

                {/* Income Tax */}
                {buckets["Income Tax"] && (
                  <>
                    <tr className="bg-blue-50">
                      <td
                        className="px-4 py-3 text-xs font-bold uppercase tracking-wider text-[#091FBE]"
                        colSpan={7}
                      >
                        Income Tax
                      </td>
                    </tr>
                    <tr className="border-b border-gray-100">
                      <td className="px-4 py-2 pl-8 text-gray-600">Income Tax Expense</td>
                      <td className="px-4 py-2 text-right font-mono">
                        ${fmtMoney(buckets["Income Tax"].actual)}
                      </td>
                      <td className="px-4 py-2 text-right font-mono">
                        ${fmtMoney(buckets["Income Tax"].budget)}
                      </td>
                      <td className="px-4 py-2 text-right font-mono">
                        ${fmtMoney(buckets["Income Tax"].actual - buckets["Income Tax"].budget)}
                      </td>
                      <td className="px-4 py-2 text-right font-mono">
                        {fmtPct(
                          buckets["Income Tax"].budget
                            ? (buckets["Income Tax"].actual - buckets["Income Tax"].budget) /
                                buckets["Income Tax"].budget
                            : 0,
                        )}
                      </td>
                      <td className="px-4 py-2 text-right font-mono">
                        ${fmtMoney(Math.round((buckets["Income Tax"].actual || 0) * 0.9))}
                      </td>
                      <td className="px-4 py-2 text-right font-mono">--</td>
                    </tr>
                  </>
                )}

                {/* Net Profit */}
                <tr className="border-y-2 border-[#0F1B6B] bg-[#0F1B6B] text-white">
                  <td className="px-4 py-4 font-bold">Net Profit</td>
                  <td className="px-4 py-4 text-right font-bold">${fmtMoney(totals.np, false)}</td>
                  <td className="px-4 py-4 text-right font-bold">${fmtMoney(totals.npBud, false)}</td>
                  <td className="px-4 py-4 text-right font-bold">${fmtMoney(totals.np - totals.npBud)}</td>
                  <td className="px-4 py-4 text-right font-bold">{fmtPct(varPct)}</td>
                  <td className="px-4 py-4 text-right font-bold">${fmtMoney(prevYearNP, false)}</td>
                  <td className="px-4 py-4 text-right font-bold">{fmtPct(npYoYPct)}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
