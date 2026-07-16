"use client";

import { useState } from "react";
import { ChevronRight } from "lucide-react";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

import { NetProfitShareChart, NetProfitTrendChart } from "@/components/charts";
import { principalColor } from "@/lib/config/principals";
// Exact-to-the-cent currency (2 dp). Shared across dashboards.
import { fmtCurrency as fmtAUD } from "@/lib/format";

const fmtPct = (v) => (v == null ? "" : `${v.toFixed(1)}%`);

function monthLabel(ym) {
  if (!ym) return null;
  return new Date(ym + "-01").toLocaleDateString("en-AU", { month: "short", year: "numeric" });
}

// One account line: dollar (P&L) cells + contribution-% (share of CONSO) cells.
function DataRow({ label, byPrincipal, consoValue, codes }) {
  return (
    <TableRow>
      <TableCell className="px-4 py-2">{label}</TableCell>
      {codes.map((code, i) => {
        const v = code === "CONSO" ? consoValue : byPrincipal[code] ?? 0;
        return (
          <TableCell key={`pl-${code}`} className={`px-4 py-2 text-right ${i === 0 ? "border-l" : ""}`}>
            {fmtAUD(v)}
          </TableCell>
        );
      })}
      {codes.map((code, i) => {
        const v = code === "CONSO" ? consoValue : byPrincipal[code] ?? 0;
        const pct = consoValue ? (v / consoValue) * 100 : null;
        return (
          <TableCell key={`co-${code}`} className={`px-4 py-2 text-right ${i === 0 ? "border-l" : ""}`}>
            {fmtPct(pct)}
          </TableCell>
        );
      })}
    </TableRow>
  );
}

// A Trading Income account row that expands to show its client/contact
// breakdown (from account transactions) as indented child rows. The chevron
// only appears when there are transactions for that account in the month.
function TradingIncomeRow({ label, byPrincipal, consoValue, codes, clients, expanded, onToggle }) {
  const hasClients = clients.length > 0
  return (
    <>
      <TableRow
        className={hasClients ? "cursor-pointer" : ""}
        onClick={hasClients ? onToggle : undefined}
        aria-expanded={hasClients ? expanded : undefined}
      >
        <TableCell className="px-4 py-2">
          <span className="inline-flex items-center gap-1">
            {hasClients ? (
              <ChevronRight className={`size-3.5 shrink-0 text-slate-400 transition-transform ${expanded ? "rotate-90" : ""}`} />
            ) : (
              <span className="inline-block w-3.5 shrink-0" />
            )}
            {label}
          </span>
        </TableCell>
        {codes.map((code, i) => {
          const v = code === "CONSO" ? consoValue : byPrincipal[code] ?? 0;
          return (
            <TableCell key={`pl-${code}`} className={`px-4 py-2 text-right ${i === 0 ? "border-l" : ""}`}>
              {fmtAUD(v)}
            </TableCell>
          );
        })}
        {codes.map((code, i) => {
          const v = code === "CONSO" ? consoValue : byPrincipal[code] ?? 0;
          const pct = consoValue ? (v / consoValue) * 100 : null;
          return (
            <TableCell key={`co-${code}`} className={`px-4 py-2 text-right ${i === 0 ? "border-l" : ""}`}>
              {fmtPct(pct)}
            </TableCell>
          );
        })}
      </TableRow>

      {expanded &&
        clients.map((c) => (
          <TableRow key={c.client} className="bg-slate-50/50 text-xs text-slate-600 hover:bg-slate-50">
            <TableCell className="px-4 py-1 pl-10">{c.client}</TableCell>
            {codes.map((code, i) => {
              const v = code === "CONSO" ? c.conso : c.byPrincipal[code] ?? 0;
              return (
                <TableCell key={`pl-${code}`} className={`px-4 py-1 text-right ${i === 0 ? "border-l" : ""}`}>
                  {fmtAUD(v)}
                </TableCell>
              );
            })}
            {codes.map((code, i) => {
              const v = code === "CONSO" ? c.conso : c.byPrincipal[code] ?? 0;
              const pct = c.conso ? (v / c.conso) * 100 : null;
              return (
                <TableCell key={`co-${code}`} className={`px-4 py-1 text-right ${i === 0 ? "border-l" : ""}`}>
                  {fmtPct(pct)}
                </TableCell>
              );
            })}
          </TableRow>
        ))}
    </>
  );
}

// Bold green-banded subtotal (Total Trading Income, Gross Profit). Contribution
// cells stay blank to match the source layout.
function TotalRow({ label, byPrincipal, consoValue, codes }) {
  return (
    <TableRow className="bg-emerald-50 font-bold text-emerald-800 hover:bg-emerald-50">
      <TableCell className="px-4 py-2">{label}</TableCell>
      {codes.map((code, i) => {
        const v = code === "CONSO" ? consoValue : byPrincipal[code] ?? 0;
        return (
          <TableCell
            key={`pl-${code}`}
            className={`px-4 py-2 text-right ${i === 0 ? "border-l border-emerald-100" : ""}`}
          >
            {fmtAUD(v)}
          </TableCell>
        );
      })}
      {codes.map((code, i) => (
        <TableCell
          key={`co-${code}`}
          className={`px-4 py-2 text-right ${i === 0 ? "border-l border-emerald-100" : ""}`}
        />
      ))}
    </TableRow>
  );
}

// Muted italic percentage row (GM%, Net Profit Margin %). P&L cells show the
// computed percentage; contribution cells stay blank.
function PercentRow({ label, byPrincipal, consoValue, codes }) {
  return (
    <TableRow className="bg-slate-50/70 text-xs italic text-slate-500 hover:bg-slate-50/70">
      <TableCell className="px-4 py-1.5 pl-8">{label}</TableCell>
      {codes.map((code, i) => {
        const v = code === "CONSO" ? consoValue : byPrincipal[code] ?? null;
        return (
          <TableCell key={`pl-${code}`} className={`px-4 py-1.5 text-right ${i === 0 ? "border-l" : ""}`}>
            {fmtPct(v)}
          </TableCell>
        );
      })}
      {codes.map((code, i) => (
        <TableCell key={`co-${code}`} className={`px-4 py-1.5 text-right ${i === 0 ? "border-l" : ""}`} />
      ))}
    </TableRow>
  );
}

function EmptyState({ month }) {
  const label = monthLabel(month);
  return (
    <div className="h-svh space-y-4 overflow-y-auto p-4 pb-24">
      <div className="mx-auto max-w-3xl">
        <Card className="mt-12">
          <CardHeader>
            <CardTitle className="text-indigo-900">No P&amp;L data yet</CardTitle>
            <CardDescription>
              No P&amp;L report has been uploaded{label ? ` for ${label}` : " for the selected month"} yet.
              Upload one via Reference &rarr; Uploads &rarr; Profit &amp; Loss, then return here.
            </CardDescription>
          </CardHeader>
        </Card>
      </div>
    </div>
  );
}

const normAccount = (s) => String(s ?? "").trim().toLowerCase();

export default function ProfitLoss({ data, month, clientBreakdown = {} }) {
  const [expanded, setExpanded] = useState(() => new Set());

  if (!data) return <EmptyState month={month} />;

  const toggleAccount = (name) =>
    setExpanded((prev) => {
      const next = new Set(prev);
      next.has(name) ? next.delete(name) : next.add(name);
      return next;
    });

  const { subtotals, conso, budgetComparison } = data;
  const codes = [...data.principals.map((p) => p.code), "CONSO"];

  const ti = subtotals.tradingIncome;
  const gp = subtotals.grossProfit;
  const np = subtotals.netProfitBeforeTax;

  const otherByCat = (cat) => data.otherRows.find((r) => r.category === cat)?.byPrincipal ?? {};
  const consoSub = (k) => conso.subtotals[k] ?? 0;

  // Percentage rows, computed per principal and for CONSO.
  const gmPct = {};
  const npMarginPct = {};
  for (const { code } of data.principals) {
    gmPct[code] = ti[code] ? (gp[code] / ti[code]) * 100 : null;
    npMarginPct[code] = ti[code] ? (np[code] / ti[code]) * 100 : null;
  }
  const gmPctConso = consoSub("tradingIncome") ? (consoSub("grossProfit") / consoSub("tradingIncome")) * 100 : null;
  const npMarginConso = consoSub("tradingIncome")
    ? (consoSub("netProfitBeforeTax") / consoSub("tradingIncome")) * 100
    : null;

  const totalNP = budgetComparison.totalNetProfit;
  const revenue = consoSub("tradingIncome");
  const delta = budgetComparison.deltaPct;

  // KPI cards: Total NP, then one per principal (share of NP).
  const kpis = [
    { label: "Total Net Profit", value: fmtAUD(totalNP), metaLabel: "Revenue", meta: fmtAUD(revenue) },
    ...data.principals.map((p) => {
      const share = totalNP ? Math.round((np[p.code] / totalNP) * 100) : null;
      return {
        label: p.displayName,
        value: fmtAUD(np[p.code]),
        metaLabel: "Share of NP",
        meta: share == null ? "—" : `${share}%`,
      };
    }),
  ];

  const heroPrincipals = data.principals.map((p) => ({
    name: p.displayName.toUpperCase(),
    value: fmtAUD(np[p.code]),
  }));

  // Chart inputs.
  const shareConfig = { value: { label: "Share of NP" } };
  const shareData = [];
  data.principals.forEach((p, i) => {
    const key = p.code.toLowerCase();
    shareConfig[key] = { label: p.displayName, color: principalColor(p.code, i) };
    shareData.push({ principal: key, value: np[p.code] ?? 0, fill: `var(--color-${key})` });
  });
  const trendData = data.monthlyTrend.map((m) => ({
    month: m.month,
    monthKey: m.monthKey,
    netProfit: m.netProfit,
  }));

  const colSpan = 1 + codes.length * 2;
  const label = monthLabel(data.reportingMonth);
  const labelUpper = label ? label.toUpperCase() : "";

  return (
    <div className="h-svh space-y-4 overflow-y-auto p-4 pb-24">
      <div className="mx-auto max-w-7xl space-y-4">
        {/* Hero banner */}
        <div className="grid gap-3 lg:grid-cols-[2fr_1fr]">
          <div className="rounded-lg bg-linear-to-r from-indigo-950 to-blue-800 p-4 text-white shadow-sm">
            <p className="text-[10px] font-semibold uppercase tracking-wide text-indigo-200">
              Total Net Profit — {label}
            </p>
            <p className="mt-0.5 text-2xl font-bold tracking-tight">{fmtAUD(totalNP)}</p>
            {delta != null && (
              <span
                className={`mt-2 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                  delta >= 0 ? "bg-emerald-500/20 text-emerald-300" : "bg-red-500/20 text-red-300"
                }`}
              >
                {delta >= 0 ? "▲" : "▼"} {delta >= 0 ? "+" : ""}
                {(delta * 100).toFixed(1)}% vs Budget
              </span>
            )}
            <div className="mt-3 flex flex-wrap gap-6">
              {heroPrincipals.map((p) => (
                <div key={p.name}>
                  <p className="text-[10px] font-semibold uppercase tracking-wide text-indigo-200">
                    {p.name}
                  </p>
                  <p className="text-sm font-bold">{p.value}</p>
                </div>
              ))}
            </div>
          </div>
          <Card className="justify-center py-0">
            <CardContent className="px-4 py-3 text-xs text-muted-foreground">
              {label}
            </CardContent>
          </Card>
        </div>

        {/* KPI cards */}
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {kpis.map((kpi) => (
            <Card key={kpi.label} className="gap-0 py-3">
              <CardHeader className="px-4 pb-1">
                <CardDescription className="text-[10px] font-semibold uppercase tracking-wide">
                  {kpi.label}
                </CardDescription>
                <CardTitle className="text-lg font-bold text-indigo-900">{kpi.value}</CardTitle>
              </CardHeader>
              <CardContent className="mt-2 flex items-center justify-between border-t px-4 pt-2 text-[11px] text-muted-foreground">
                <span>{kpi.metaLabel}</span>
                <span className="font-medium text-foreground">{kpi.meta}</span>
              </CardContent>
            </Card>
          ))}
        </div>

        {/* Charts */}
        <div className="grid gap-3 lg:grid-cols-2">
          <Card className="gap-2 py-4">
            <CardHeader className="px-4">
              <CardTitle className="text-xs font-bold uppercase tracking-wide text-indigo-900">
                Net Profit Share by Principal
              </CardTitle>
            </CardHeader>
            <CardContent className="px-4">
              <NetProfitShareChart shareData={shareData} shareConfig={shareConfig} />
            </CardContent>
          </Card>
          <Card className="gap-2 py-4">
            <CardHeader className="px-4">
              <CardTitle className="text-xs font-bold uppercase tracking-wide text-indigo-900">
                Net Profit — Monthly Trend
              </CardTitle>
              <CardDescription className="text-[11px] italic">
                Financial year (Jul — Jun)
              </CardDescription>
            </CardHeader>
            <CardContent className="px-4">
              <NetProfitTrendChart trendData={trendData} />
            </CardContent>
          </Card>
        </div>
      </div>

      <div className="mx-auto max-w-7xl rounded-xl bg-white p-3 shadow-sm ring-1 ring-slate-200 mb-6">
        {/* Header */}
        <header className="mb-4">
          <h1 className="text-lg font-bold tracking-wide text-indigo-900">
            {labelUpper} · P&amp;L PER PRINCIPAL
          </h1>
          <p className="mt-1 text-xs italic text-slate-500">
            P&amp;L = <span className="text-indigo-600">principal&apos;s share in dollars</span> ·
            Contribution = % of consolidated (CONSO) · expand a Trading Income account
            to see its client breakdown (from account transactions)
          </p>
        </header>

        {/* Table */}
        <div className="rounded-lg text-xs ring-1 ring-slate-200">
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead
                  rowSpan={2}
                  className="w-[34%] border-b bg-slate-50 px-4 align-bottom text-xs font-semibold uppercase tracking-wide text-slate-500"
                >
                  Account
                </TableHead>
                <TableHead
                  colSpan={codes.length}
                  className="border-b border-l bg-indigo-50 px-4 text-center text-xs font-bold uppercase tracking-wide text-indigo-800"
                >
                  P&amp;L
                </TableHead>
                <TableHead
                  colSpan={codes.length}
                  className="border-b border-l bg-amber-50 px-4 text-center text-xs font-bold uppercase tracking-wide text-amber-800"
                >
                  Contribution
                </TableHead>
              </TableRow>
              <TableRow className="bg-slate-50 hover:bg-slate-50">
                {codes.map((code, i) => (
                  <TableHead
                    key={`h-pl-${code}`}
                    className={`border-b px-4 text-right text-xs font-semibold uppercase tracking-wide text-slate-500 ${i === 0 ? "border-l" : ""}`}
                  >
                    {code}
                  </TableHead>
                ))}
                {codes.map((code, i) => (
                  <TableHead
                    key={`h-co-${code}`}
                    className={`border-b px-4 text-right text-xs font-semibold uppercase tracking-wide text-slate-500 ${i === 0 ? "border-l" : ""}`}
                  >
                    {code}
                  </TableHead>
                ))}
              </TableRow>
            </TableHeader>

            <TableBody>
              {/* Section: Trading Income */}
              <TableRow className="bg-indigo-50/60 hover:bg-indigo-50/60">
                <TableCell
                  colSpan={colSpan}
                  className="px-4 py-2 text-xs font-bold uppercase tracking-wide text-indigo-900"
                >
                  Trading Income
                </TableCell>
              </TableRow>

              {data.tradingIncomeAccounts.map((row) => (
                <TradingIncomeRow
                  key={row.rowName}
                  label={row.rowName}
                  byPrincipal={row.byPrincipal}
                  consoValue={conso.tradingIncomeAccounts[row.rowName] ?? 0}
                  codes={codes}
                  clients={clientBreakdown[normAccount(row.rowName)] ?? []}
                  expanded={expanded.has(row.rowName)}
                  onToggle={() => toggleAccount(row.rowName)}
                />
              ))}

              <TotalRow
                label="Total Trading Income"
                byPrincipal={ti}
                consoValue={consoSub("tradingIncome")}
                codes={codes}
              />

              <DataRow
                label="Cost of Sales"
                byPrincipal={otherByCat("COST_OF_SALES")}
                consoValue={conso.otherRows.COST_OF_SALES ?? 0}
                codes={codes}
              />

              <TotalRow
                label="Gross Profit"
                byPrincipal={gp}
                consoValue={consoSub("grossProfit")}
                codes={codes}
              />
              <PercentRow label="GM%" byPrincipal={gmPct} consoValue={gmPctConso} codes={codes} />

              <DataRow
                label="Other Income"
                byPrincipal={otherByCat("OTHER_INCOME")}
                consoValue={conso.otherRows.OTHER_INCOME ?? 0}
                codes={codes}
              />
              <DataRow
                label="Operating Expenses"
                byPrincipal={otherByCat("OPERATING_EXPENSES")}
                consoValue={conso.otherRows.OPERATING_EXPENSES ?? 0}
                codes={codes}
              />

              {/* Net Profit before Tax */}
              <TableRow className="bg-indigo-950 font-bold text-white hover:bg-indigo-950">
                <TableCell className="px-4 py-3">Net Profit before Tax</TableCell>
                {codes.map((code, i) => {
                  const v = code === "CONSO" ? consoSub("netProfitBeforeTax") : np[code] ?? 0;
                  return (
                    <TableCell
                      key={`pl-${code}`}
                      className={`px-4 py-3 text-right ${i === 0 ? "border-l border-indigo-800" : ""}`}
                    >
                      {fmtAUD(v)}
                    </TableCell>
                  );
                })}
                {codes.map((code, i) => (
                  <TableCell
                    key={`co-${code}`}
                    className={`px-4 py-3 text-right ${i === 0 ? "border-l border-indigo-800" : ""}`}
                  />
                ))}
              </TableRow>

              <PercentRow
                label="Net Profit Margin %"
                byPrincipal={npMarginPct}
                consoValue={npMarginConso}
                codes={codes}
              />
            </TableBody>
          </Table>
        </div>
      </div>
    </div>
  );
}
