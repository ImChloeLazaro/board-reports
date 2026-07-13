import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

const PRINCIPALS = ["CK", "ADE", "DS", "Conso"];

const TRADING_INCOME = [
  "Admin Support",
  "ATS",
  "Bookkeeping - Recurring",
  "Consulting",
  "DMS - Other",
  "DMS - POS Works",
  "Implementation and cleanup",
  "Other Revenue",
  "Write-offs",
];

const HEADCOUNT_HOURS = [
  { label: "Headcount" },
  { label: "Billable Hours — Bookkeeping" },
  { label: "Billable Hours — DMS" },
  { label: "Billable Hours — ATS" },
  { label: "Total Billable", bold: true },
  { label: "Total Hours" },
  { label: "Utilisation (based on total actual hours)" },
];

const REVENUE_PER_HOUR = ["Bookkeeping", "DMS", "ATS"];

// Renders the 8 value cells (Jul 2025 Actual group + prior-period Actual group).
// `zeroFirst` shows 0 in the first group; the second group is always blank here.
const ValueCells = ({ zeroFirst = false }) => (
  <>
    {PRINCIPALS.map((p, i) => (
      <TableCell
        key={`a-${p}`}
        className={`px-3 py-1 text-right text-xs tabular-nums ${i === 0 ? "border-l" : ""}`}
      >
        {zeroFirst ? 0 : ""}
      </TableCell>
    ))}
    {PRINCIPALS.map((p, i) => (
      <TableCell
        key={`b-${p}`}
        className={`px-3 py-1 text-right text-xs tabular-nums ${i === 0 ? "border-l" : ""}`}
      />
    ))}
  </>
);

// Section header row (spans all 9 columns).
const SectionRow = ({ label }) => (
  <TableRow className="bg-indigo-50/60 hover:bg-indigo-50/60">
    <TableCell
      colSpan={9}
      className="px-3 py-1 text-[10px] font-bold uppercase tracking-wide text-indigo-900"
    >
      {label}
    </TableCell>
  </TableRow>
);

const RevenueHours = () => {
  return (
    <div className="h-svh space-y-4 overflow-y-auto p-4 pb-24">
      <div className="mx-auto max-w-7xl space-y-4">
        {/* Sample-data notice */}
        <span className="inline-flex rounded-md border border-amber-300 bg-amber-50 px-3 py-1 text-[11px] font-medium text-amber-700">
          Sample data — upload Budget / Forecast / P&amp;L to populate
        </span>

        {/* Revenue & Hours table */}
        <div className="rounded-xl bg-white p-3 shadow-sm ring-1 ring-slate-200">
          <header className="mb-3">
            <h1 className="text-sm font-bold tracking-wide text-indigo-900">
              REVENUE &amp; HOURS — JUL 2025
            </h1>
            <p className="text-[11px] italic text-slate-500">
              Trading Income from <span className="font-semibold not-italic">Departmental Actual</span> upload ·
              Hours from the <span className="font-semibold not-italic">Hours</span> upload (see Reference → Uploads).
            </p>
          </header>

          <div className="rounded-lg ring-1 ring-slate-200">
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead
                    rowSpan={2}
                    className="w-[30%] border-b bg-slate-50 px-3 align-bottom text-[10px] font-semibold uppercase tracking-wide text-slate-500"
                  >
                    Account
                  </TableHead>
                  <TableHead
                    colSpan={4}
                    className="h-7 border-b border-l bg-indigo-50 px-3 text-center text-[10px] font-bold uppercase tracking-wide text-indigo-800"
                  >
                    Jul 2025 Actual
                  </TableHead>
                  <TableHead
                    colSpan={4}
                    className="h-7 border-b border-l bg-amber-50 px-3 text-center text-[10px] font-bold uppercase tracking-wide text-amber-800"
                  >
                    — Actual
                  </TableHead>
                </TableRow>
                <TableRow className="bg-slate-50 hover:bg-slate-50">
                  {PRINCIPALS.map((p, i) => (
                    <TableHead
                      key={`h-a-${p}`}
                      className={`h-7 border-b px-3 text-right text-[10px] font-semibold uppercase tracking-wide text-slate-500 ${i === 0 ? "border-l" : ""}`}
                    >
                      {p}
                    </TableHead>
                  ))}
                  {PRINCIPALS.map((p, i) => (
                    <TableHead
                      key={`h-b-${p}`}
                      className={`h-7 border-b px-3 text-right text-[10px] font-semibold uppercase tracking-wide text-slate-500 ${i === 0 ? "border-l" : ""}`}
                    >
                      {p}
                    </TableHead>
                  ))}
                </TableRow>
              </TableHeader>

              <TableBody>
                <SectionRow label="Trading Income" />
                {TRADING_INCOME.map((label) => (
                  <TableRow key={label}>
                    <TableCell className="px-3 py-1 pl-5 text-xs">{label}</TableCell>
                    <ValueCells zeroFirst />
                  </TableRow>
                ))}
                <TableRow className="bg-emerald-50 text-xs font-bold text-emerald-800 hover:bg-emerald-50">
                  <TableCell className="px-3 py-1.5">Total Trading Income</TableCell>
                  {PRINCIPALS.map((p, i) => (
                    <TableCell
                      key={`t-a-${p}`}
                      className={`px-3 py-1.5 text-right tabular-nums ${i === 0 ? "border-l border-emerald-100" : ""}`}
                    >
                      0
                    </TableCell>
                  ))}
                  {PRINCIPALS.map((p, i) => (
                    <TableCell
                      key={`t-b-${p}`}
                      className={`px-3 py-1.5 text-right ${i === 0 ? "border-l border-emerald-100" : ""}`}
                    />
                  ))}
                </TableRow>

                <SectionRow label="Headcount & Hours" />
                {HEADCOUNT_HOURS.map((r) => (
                  <TableRow key={r.label}>
                    <TableCell className={`px-3 py-1 pl-5 text-xs ${r.bold ? "font-semibold" : ""}`}>
                      {r.label}
                    </TableCell>
                    <ValueCells />
                  </TableRow>
                ))}

                <SectionRow label="Revenue per Hour" />
                {REVENUE_PER_HOUR.map((label) => (
                  <TableRow key={label}>
                    <TableCell className="px-3 py-1 pl-5 text-xs">{label}</TableCell>
                    <ValueCells />
                  </TableRow>
                ))}

                {/* Revenue per Head (annual) */}
                <TableRow className="bg-indigo-950 text-xs font-bold text-white hover:bg-indigo-950">
                  <TableCell className="px-3 py-2">Revenue per Head (annual)</TableCell>
                  {PRINCIPALS.map((p, i) => (
                    <TableCell
                      key={`r-a-${p}`}
                      className={`px-3 py-2 ${i === 0 ? "border-l border-indigo-800" : ""}`}
                    />
                  ))}
                  {PRINCIPALS.map((p, i) => (
                    <TableCell
                      key={`r-b-${p}`}
                      className={`px-3 py-2 ${i === 0 ? "border-l border-indigo-800" : ""}`}
                    />
                  ))}
                </TableRow>
              </TableBody>
            </Table>
          </div>

          {/* No hours notice */}
          <div className="mt-3 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] text-amber-800">
            <span className="font-semibold">No Hours upload yet.</span> Upload one via
            Reference → Uploads → Hours to populate the Headcount, Billable Hours, Utilisation,
            Revenue per Hour, and Revenue per Head rows.
          </div>
        </div>

        {/* Accounts Receivable — Aging */}
        <div className="rounded-xl bg-white p-3 shadow-sm ring-1 ring-slate-200">
          <header className="mb-3">
            <h1 className="text-sm font-bold tracking-wide text-indigo-900">
              ACCOUNTS RECEIVABLE — AGING
            </h1>
            <p className="text-[11px] italic text-slate-500">
              Rolled up from Planning → Accounts Receivable (per-Principal uploads). No data yet.
            </p>
          </header>

          <div className="rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] text-amber-800">
            <span className="font-semibold">No AR data yet.</span> Upload per-Principal files via
            Reference → Uploads → AR per Principal — one file each for CK / ADE / DS. The table
            below rolls up automatically. (You can also use Reference → Uploads → Accounts
            Receivable to upload an already-aggregated file as a fallback.)
          </div>
        </div>
      </div>
    </div>
  );
};

export default RevenueHours;
