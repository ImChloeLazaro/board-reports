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
import { fmtCurrency, fmtAmount, fmtPct, fmtMonthYear } from "@/lib/format";

function EmptyState({ month }) {
  return (
    <div className="mx-auto max-w-3xl">
      <Card className="mt-12">
        <CardHeader>
          <CardTitle className="text-indigo-900">No Revenue &amp; Hours data yet</CardTitle>
          <CardDescription>
            No Revenue &amp; Hours file has been uploaded
            {month ? ` for ${fmtMonthYear(month)}` : " for the selected month"} yet. Upload one via
            Reference &rarr; Uploads &rarr; Revenue &amp; Hours, then return here.
          </CardDescription>
        </CardHeader>
      </Card>
    </div>
  );
}

// Business streams counted as Trading Income; anything else → Other Income.
const TRADING_INCOME_STREAMS = new Set(["admin", "ats", "bookkeeping", "bss", "consulting"]);
const normStream = (s) => String(s).trim().toLowerCase();

function SectionHeader({ label, span }) {
  return (
    <TableRow className="bg-indigo-50/60 hover:bg-indigo-50/60">
      <TableCell colSpan={span} className="px-3 py-1 text-[10px] font-bold uppercase tracking-wide text-indigo-900">
        {label}
      </TableCell>
    </TableRow>
  );
}

// Bold emerald subtotal row (currency across the principal + CONSO columns).
function TotalRow({ label, values, columns }) {
  return (
    <TableRow className="bg-emerald-50 font-bold text-emerald-800 hover:bg-emerald-50">
      <TableCell className="px-3 py-1.5">{label}</TableCell>
      {columns.map((code, i) => (
        <TableCell
          key={code}
          className={`px-3 py-1.5 text-right tabular-nums ${i === 0 ? "border-l border-emerald-100" : ""}`}
        >
          {fmtCurrency(values[code])}
        </TableCell>
      ))}
    </TableRow>
  );
}

// One right-aligned value row across the principal + CONSO columns.
function ValueRow({ label, values, columns, format, indent = true, bold = false }) {
  return (
    <TableRow className={bold ? "bg-slate-50/70 font-semibold" : ""}>
      <TableCell className={`px-3 py-1.5 ${indent ? "pl-5" : ""}`}>{label}</TableCell>
      {columns.map((code, i) => (
        <TableCell
          key={code}
          className={`px-3 py-1.5 text-right tabular-nums ${i === 0 ? "border-l" : ""} ${
            code === "CONSO" ? "font-semibold" : ""
          }`}
        >
          {format(values?.[code])}
        </TableCell>
      ))}
    </TableRow>
  );
}

export default function RevenueHoursDashboard({ data, month }) {
  if (!data) {
    return (
      <div className="h-svh space-y-4 overflow-y-auto p-4 pb-24">
        <div className="mx-auto max-w-7xl">
          <EmptyState month={month} />
        </div>
      </div>
    );
  }

  const { codes, streams, revenueByStream, revenueTotals, hours } = data;
  const columns = [...codes, "CONSO"];
  const monthLabel = fmtMonthYear(data.reportingMonth);
  const asPct = (v) => (v == null ? "—" : fmtPct(v * 100));
  const isLive = data.source === "api";

  // Split streams into Trading Income vs Other Income and subtotal each.
  const tradingStreams = streams.filter((s) => TRADING_INCOME_STREAMS.has(normStream(s)));
  const otherStreams = streams.filter((s) => !TRADING_INCOME_STREAMS.has(normStream(s)));
  const sumStreams = (list) => {
    const acc = Object.fromEntries(columns.map((c) => [c, 0]));
    for (const s of list) for (const c of columns) acc[c] += revenueByStream[s]?.[c] || 0;
    return acc;
  };
  const tradingTotals = sumStreams(tradingStreams);
  const otherTotals = sumStreams(otherStreams);

  const kpis = [
    { label: "Total Revenue", value: fmtCurrency(revenueTotals.CONSO) },
    { label: "Actual Hours", value: fmtAmount(hours.actual.CONSO) },
    { label: "Billable Hours", value: fmtAmount(hours.billable.CONSO) },
    { label: "Productivity Hours", value: fmtAmount(hours.productivity.CONSO) },
    { label: "Utilisation", value: asPct(hours.utilisation.CONSO) },
    { label: "Recovery Rate", value: asPct(hours.recoveryRate.CONSO) },
  ];

  return (
    <div className="h-svh space-y-4 overflow-y-auto p-4 pb-24 text-xs">
      <div className="mx-auto max-w-7xl space-y-4">
        {/* KPI cards */}
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {kpis.map((kpi) => (
            <Card key={kpi.label} className="gap-0 py-3">
              <CardHeader className="px-4 pb-1">
                <CardDescription className="text-[10px] font-semibold uppercase tracking-wide">
                  {kpi.label}
                </CardDescription>
                <CardTitle className="text-sm font-bold text-indigo-900">{kpi.value}</CardTitle>
              </CardHeader>
            </Card>
          ))}
        </div>

        {/* Revenue & Hours table */}
        <div className="rounded-xl bg-white p-3 text-[11px] shadow-sm ring-1 ring-slate-200">
          <header className="mb-3">
            <div className="flex items-center gap-2">
              <h1 className="text-sm font-bold tracking-wide text-indigo-900">
                REVENUE &amp; HOURS — {monthLabel?.toUpperCase()}
              </h1>
              <span
                className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[9px] font-semibold uppercase tracking-wide ${
                  isLive ? "bg-emerald-100 text-emerald-700" : "bg-slate-100 text-slate-600"
                }`}
                title={isLive ? "Fed live from the Revenue API" : "From uploaded data in the database"}
              >
                <span className={`size-1.5 rounded-full ${isLive ? "bg-emerald-500" : "bg-slate-400"}`} />
                {isLive ? "Live API" : "Database"}
              </span>
            </div>
            <p className="text-[11px] italic text-slate-500">
              Per-principal revenue by business stream · hours, utilisation &amp; recovery · revenue per hour
            </p>
          </header>

          <div className="rounded-lg ring-1 ring-slate-200">
            <Table className="text-[11px]">
              <TableHeader>
                <TableRow className="bg-slate-50 hover:bg-slate-50">
                  <TableHead className="w-[34%] border-b px-3 text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                    Business Stream
                  </TableHead>
                  {columns.map((code, i) => (
                    <TableHead
                      key={code}
                      className={`border-b px-3 text-right text-[10px] font-semibold uppercase tracking-wide text-slate-500 ${
                        i === 0 ? "border-l" : ""
                      }`}
                    >
                      {code}
                    </TableHead>
                  ))}
                </TableRow>
              </TableHeader>
              <TableBody>
                {/* Trading Income (revenue $) */}
                <SectionHeader label="Trading Income" span={columns.length + 1} />
                {tradingStreams.map((s) => (
                  <ValueRow key={s} label={s} values={revenueByStream[s]} columns={columns} format={fmtCurrency} />
                ))}
                <TotalRow label="Total Trading Income" values={tradingTotals} columns={columns} />

                {/* Other Income (streams not classified as Trading Income) */}
                {otherStreams.length > 0 && (
                  <>
                    <SectionHeader label="Other Income" span={columns.length + 1} />
                    {otherStreams.map((s) => (
                      <ValueRow key={s} label={s} values={revenueByStream[s]} columns={columns} format={fmtCurrency} />
                    ))}
                    <TotalRow label="Total Other Income" values={otherTotals} columns={columns} />
                  </>
                )}

                {/* Total Revenue (all streams) */}
                <TotalRow label="Total Revenue" values={revenueTotals} columns={columns} />

                {/* Hours */}
                <SectionHeader label="Hours" span={columns.length + 1} />
                <ValueRow label="Actual Hours" values={hours.actual} columns={columns} format={fmtAmount} />
                <ValueRow label="Billable Hours" values={hours.billable} columns={columns} format={fmtAmount} />
                <ValueRow label="Productivity Hours" values={hours.productivity} columns={columns} format={fmtAmount} />
                <ValueRow label="Utilisation" values={hours.utilisation} columns={columns} format={asPct} />
                <ValueRow label="Recovery Rate" values={hours.recoveryRate} columns={columns} format={asPct} />

                {/* Revenue per hour */}
                <SectionHeader label="Revenue per Hour" span={columns.length + 1} />
                <ValueRow
                  label="Revenue / Actual Hour"
                  values={hours.revenuePerHour}
                  columns={columns}
                  format={(v) => (v == null ? "—" : fmtCurrency(v))}
                />
              </TableBody>
            </Table>
          </div>
        </div>
      </div>
    </div>
  );
}
