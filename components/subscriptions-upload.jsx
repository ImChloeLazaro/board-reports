"use client";

import { useState, useRef } from "react";
import { useSearchParams } from "next/navigation";
import { useMutation, useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import * as XLSX from "xlsx";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableHeader,
  TableBody,
  TableHead,
  TableRow,
  TableCell,
} from "@/components/ui/table";
import { fmtCurrency, fmtMonthYear } from "@/lib/format";
import { replaceSubscriptions } from "@/lib/actions/subscriptions";
import { getSubscriptionsSummary, deleteSubscriptionsMonth, getSubscriptionsRows } from "@/lib/actions/uploaded-datasets";
import { UploadedMonthsDrawer } from "@/components/uploaded-months-drawer";
import { Upload, Download, Loader2, Info } from "lucide-react";

const MONTHS = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };
const pad2 = (n) => String(n).padStart(2, "0");
const cellStr = (v) => String(v ?? "").trim();
const normalizeHeader = (h) => String(h).replace(/[\s_*()&./-]+/g, "").toLowerCase();

function numeric(v) {
  const s = cellStr(v).replace(/[$,\s]/g, "");
  if (s === "" || s === "-") return 0;
  const n = Number(s);
  return Number.isNaN(n) ? 0 : n;
}

// "Jul-26" / "Jul 2026" → "2026-07" (2-digit year → 2000+). Null if not a month header.
function headerMonthKey(h) {
  const m = cellStr(h).match(/^([A-Za-z]{3,})[-\s]?(\d{2,4})$/);
  if (!m) return null;
  const mo = MONTHS[m[1].slice(0, 3).toLowerCase()];
  if (!mo) return null;
  let y = Number(m[2]);
  if (y < 100) y += 2000;
  return `${y}-${pad2(mo)}`;
}

function fyLabelFor(monthKey) {
  const [y, m] = monthKey.split("-").map(Number);
  const startYear = m >= 7 ? y : y - 1;
  return `FY${startYear + 1}`;
}

// Date cell → "YYYY-MM": JS Date, "01 Jul 2025" / "1 July 2025" / "01-Jul-25",
// dd/mm/yyyy (day-first), or an Excel serial.
function parseDateToMonthKey(v) {
  if (v instanceof Date && !Number.isNaN(v.getTime())) return `${v.getFullYear()}-${pad2(v.getMonth() + 1)}`;
  const s = cellStr(v);
  if (!s) return null;
  let m = s.match(/^(\d{1,2})[\s\-/]+([A-Za-z]{3,})[\s\-/]+(\d{2,4})$/);
  if (m) {
    const mo = MONTHS[m[2].slice(0, 3).toLowerCase()];
    let y = Number(m[3]);
    if (y < 100) y += 2000;
    if (mo) return `${y}-${pad2(mo)}`;
  }
  m = s.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{2,4})$/);
  if (m) {
    let y = Number(m[3]);
    if (y < 100) y += 2000;
    const mo = Number(m[2]);
    if (mo >= 1 && mo <= 12) return `${y}-${pad2(mo)}`;
  }
  if (/^\d+(\.\d+)?$/.test(s)) {
    const n = Number(s);
    if (n > 25569 && n < 100000) {
      const d = new Date(Math.round((n - 25569) * 86400 * 1000));
      return `${d.getUTCFullYear()}-${pad2(d.getUTCMonth() + 1)}`;
    }
  }
  const d = new Date(s);
  return Number.isNaN(d.getTime()) ? null : `${d.getFullYear()}-${pad2(d.getMonth() + 1)}`;
}

// Monthly worksheet layout (File 2): Area/Vendor rows with month columns.
function parseWorksheet(rows) {
  const out = [];
  let cols = null;
  let lastArea = "";
  for (const row of rows) {
    if (!row || row.every((c) => c === "" || c == null)) continue;
    const norm = row.map(normalizeHeader);
    const monthCols = row.map((c, col) => ({ col, monthKey: headerMonthKey(c) })).filter((mc) => mc.monthKey);
    if (norm.includes("vendor") && monthCols.length) {
      const idx = (pred) => norm.findIndex(pred);
      cols = {
        area: idx((h) => h === "area"),
        vendor: idx((h) => h === "vendor"),
        frequency: idx((h) => h.includes("frequency")),
        currency: idx((h) => h === "currency"),
        plClassification: idx((h) => h.includes("classification")),
        months: monthCols,
      };
      lastArea = "";
      continue;
    }
    if (!cols) continue;
    const vendor = cellStr(row[cols.vendor]);
    if (!vendor || /^(total|annualised)/i.test(vendor)) continue;
    const area = cellStr(row[cols.area]) || lastArea;
    if (!area || /^(aretex|ats|total)/i.test(area)) continue;
    lastArea = area;
    const months = cols.months.map((mc) => ({ month: mc.monthKey, amount: numeric(row[mc.col]) })).filter((mc) => mc.amount !== 0);
    if (!months.length) continue;
    out.push({
      area,
      vendor,
      description: null,
      frequency: cols.frequency >= 0 ? cellStr(row[cols.frequency]) : null,
      currency: cols.currency >= 0 ? cellStr(row[cols.currency]) : null,
      plClassification: cols.plClassification >= 0 ? cellStr(row[cols.plClassification]) : null,
      fiscalYear: fyLabelFor(months[0].month),
      months,
    });
  }
  return out;
}

// Transactions layout (File 1 + a Vendor column): one row per transaction with
// a Date. Month comes from Date; amount = net AUD (Debit − Credit); aggregated
// per vendor × month.
function parseTransactions(rows, headerIdx) {
  const norm = (rows[headerIdx] || []).map(normalizeHeader);
  const find = (pred) => norm.findIndex(pred);
  const c = {
    date: find((h) => h === "date"),
    vendor: find((h) => h === "vendor"),
    contact: find((h) => h === "contact"),
    description: find((h) => h.includes("description")),
    currency: find((h) => h === "currency"),
    account: find((h) => h.includes("account")),
    debitAud: find((h) => h.includes("debitaud")),
    creditAud: find((h) => h.includes("creditaud")),
    debit: find((h) => h.includes("debit")),
    credit: find((h) => h.includes("credit")),
  };
  const debitCol = c.debitAud >= 0 ? c.debitAud : c.debit;
  const creditCol = c.creditAud >= 0 ? c.creditAud : c.credit;

  // Aggregate per (vendor, description) so the breakdown keeps line detail.
  const byLine = {};
  for (let i = headerIdx + 1; i < rows.length; i++) {
    const row = rows[i];
    if (!row || row.every((x) => x === "" || x == null)) continue;
    // Prefer the Vendor column; fall back to Contact so no row is dropped.
    const vendor = (c.vendor >= 0 ? cellStr(row[c.vendor]) : "") || (c.contact >= 0 ? cellStr(row[c.contact]) : "");
    if (!vendor || /^total/i.test(vendor)) continue;
    const month = parseDateToMonthKey(row[c.date]);
    if (!month) continue;
    const amount = (debitCol >= 0 ? numeric(row[debitCol]) : 0) - (creditCol >= 0 ? numeric(row[creditCol]) : 0);
    const area = (c.account >= 0 ? cellStr(row[c.account]) : "") || "Subscriptions";
    const description = c.description >= 0 ? cellStr(row[c.description]) : "";
    const key = `${vendor}||${description}`;
    const rec = (byLine[key] ??= {
      area,
      vendor,
      description: description || null,
      currency: c.currency >= 0 ? cellStr(row[c.currency]) : null,
      monthMap: {},
    });
    rec.monthMap[month] = (rec.monthMap[month] || 0) + amount;
  }

  return Object.values(byLine)
    .map((rec) => {
      const months = Object.entries(rec.monthMap).map(([month, amount]) => ({ month, amount }));
      return {
        area: rec.area,
        vendor: rec.vendor,
        description: rec.description,
        frequency: null,
        currency: rec.currency,
        plClassification: null,
        fiscalYear: months.length ? fyLabelFor(months[0].month) : null,
        months,
      };
    })
    .filter((l) => l.months.length);
}

// Template mirrors the transactions export the parser reads: month comes from
// Date and amount = Debit (AUD) − Credit (AUD), grouped per Vendor.
const TEMPLATE_HEADERS = [
  "Date", "Source", "Contact", "Description", "Reference", "Currency",
  "Debit (Source)", "Credit (Source)", "Debit (AUD)", "Credit (AUD)", "Account", "Vendor",
];
const TEMPLATE_ROWS = [
  ["01 Jul 2025", "Bill", "Atlassian Pty Ltd", "Jira subscription", "INV-001", "USD", 33.5, 0, 50.3, 0, "Subscriptions", "Atlassian"],
  ["15 Jul 2025", "Bill", "JumpCloud Inc", "Directory (annual)", "INV-114", "AUD", 617.29, 0, 617.29, 0, "IT Operations", "JumpCloud"],
];

export default function SubscriptionsUpload({ canUpload }) {
  const fileRef = useRef(null);
  const [lines, setLines] = useState(null);
  const [error, setError] = useState(null);
  const [fileName, setFileName] = useState("");

  const importMutation = useMutation({
    mutationFn: (rows) => replaceSubscriptions(rows),
    onSuccess: (result) => {
      toast.success(`Imported ${result.count} rows`, {
        description: `Months: ${result.months.map(fmtMonthYear).join(", ")}`,
      });
      setLines(null);
      if (fileRef.current) fileRef.current.value = "";
    },
    onError: (err) => toast.error("Import failed", { description: err.message }),
  });

  // Month picked from the "Uploaded Files" drawer → read-only stored summary.
  const searchParams = useSearchParams();
  const selectedMonth = searchParams.get("month");
  const { data: storedData, isFetching: storedLoading } = useQuery({
    queryKey: ["subscriptions-rows", selectedMonth],
    queryFn: () => getSubscriptionsRows(selectedMonth),
    enabled: Boolean(selectedMonth),
  });
  const storedRows = storedData?.rows ?? [];
  const storedTotal = storedRows.reduce((s, r) => s + (r.amount || 0), 0);

  function handleTemplate() {
    const ws = XLSX.utils.aoa_to_sheet([TEMPLATE_HEADERS, ...TEMPLATE_ROWS]);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Account Transactions");
    XLSX.writeFile(wb, "subscriptions-template.xlsx");
  }

  function handleFile(e) {
    setError(null);
    setLines(null);
    const file = e.target.files?.[0];
    if (!file) return;
    setFileName(file.name);

    const reader = new FileReader();
    reader.onload = (evt) => {
      try {
        const data = new Uint8Array(evt.target.result);
        const workbook = XLSX.read(data, { type: "array", cellFormula: false, cellDates: true });
        const sheet = workbook.Sheets[workbook.SheetNames[0]];
        const rows = XLSX.utils.sheet_to_json(sheet, { header: 1, defval: "" });

        // Detect layout: monthly worksheet (month columns) or transactions (Date column).
        let mode = null;
        let headerIdx = -1;
        for (let i = 0; i < rows.length; i++) {
          const row = rows[i] || [];
          const norm = row.map(normalizeHeader);
          if (!norm.includes("vendor")) continue;
          if (row.some((c) => headerMonthKey(c))) { mode = "worksheet"; headerIdx = i; break; }
          if (norm.includes("date")) { mode = "transaction"; headerIdx = i; break; }
        }
        if (mode === null) {
          return setError("No header row found — need a 'Vendor' column plus either monthly columns (e.g. Jul-26) or a 'Date' column.");
        }

        const out = mode === "worksheet" ? parseWorksheet(rows) : parseTransactions(rows, headerIdx);
        if (!out.length) {
          return setError("No subscription rows found. Check the file has a Vendor column and either monthly columns or a Date column with amounts.");
        }
        setLines(out);
      } catch {
        setError("Failed to parse the file. Make sure it is a valid .xlsx file.");
      }
    };
    reader.readAsArrayBuffer(file);
  }

  function handleImport() {
    if (!lines?.length) return;
    // Flatten lines → one row per (line, month).
    const rows = lines.flatMap((l) =>
      l.months.map((m) => ({
        area: l.area,
        vendor: l.vendor,
        description: l.description ?? null,
        frequency: l.frequency,
        currency: l.currency,
        plClassification: l.plClassification,
        fiscalYear: l.fiscalYear,
        month: m.month,
        amount: m.amount,
      }))
    );
    importMutation.mutate(rows);
  }

  const annual = (l) => l.months.reduce((s, m) => s + m.amount, 0);
  const totalAnnual = lines ? lines.reduce((s, l) => s + annual(l), 0) : 0;
  const monthsInFile = lines ? [...new Set(lines.flatMap((l) => l.months.map((m) => m.month)))].sort() : [];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-lg font-bold text-indigo-900">Subscriptions</h1>
          <p className="text-sm text-slate-500">
            Upload the monthly subscription cost worksheet (per vendor × month) to populate the
            Subscriptions dashboard.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <UploadedMonthsDrawer
            title="Subscriptions by Month"
            fetchAction={getSubscriptionsSummary}
            deleteAction={deleteSubscriptionsMonth}
            viewBase="/upload/subscriptions"
            unit="lines"
            metricLabel="Spend"
          />
          <Button variant="outline" onClick={handleTemplate}>
            <Download className="size-4 mr-1" /> Template
          </Button>
        </div>
      </div>

      <div className="flex items-start gap-2 rounded-md border border-dashed p-3 text-xs text-slate-600">
        <Info className="size-4 shrink-0 text-slate-400" />
        <span>
          Accepts either layout, auto-detected: a <b>monthly worksheet</b> (Area/Vendor with month
          columns like <code>Jul-26 … Jun-27</code>) <b>or</b> a <b>transactions export</b> with a
          <b> Vendor</b> and <b>Date</b> column (month comes from the Date; amount = net AUD).
          Section titles and Total rows are ignored. Re-uploading replaces those months.
        </span>
      </div>

      {canUpload ? (
        <div className="rounded-xl border-2 border-dashed border-blue-500 bg-blue-50 p-6">
          <Input ref={fileRef} type="file" accept=".xlsx,.xls" onChange={handleFile} className="bg-white" />
          {fileName && <p className="mt-2 text-xs text-slate-500">{fileName}</p>}
        </div>
      ) : (
        <div className="rounded-md border border-slate-300 bg-slate-50 px-3 py-2 text-sm text-slate-600">
          You have view-only access — uploading is available to preparers, reviewers, and approvers.
        </div>
      )}

      {error && <p className="text-sm text-red-600 bg-red-50 rounded-md px-3 py-2">{error}</p>}

      {selectedMonth && !lines && (
        <div className="rounded-xl border border-indigo-200 overflow-hidden">
          <div className="flex items-center justify-between border-b bg-indigo-50 px-4 py-2">
            <p className="text-sm font-semibold text-indigo-900">
              Currently stored — {fmtMonthYear(selectedMonth)}
            </p>
            {storedLoading && <Loader2 className="size-4 animate-spin text-indigo-500" />}
          </div>
          {!storedLoading && storedRows.length === 0 ? (
            <p className="px-4 py-6 text-center text-sm text-slate-500">
              No subscriptions stored for this month.
            </p>
          ) : (
            <div className="max-h-[45vh] overflow-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Area</TableHead>
                    <TableHead>Vendor</TableHead>
                    <TableHead>Description</TableHead>
                    <TableHead>P&amp;L Class</TableHead>
                    <TableHead className="text-right">Amount (AUD)</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {storedRows.map((r, i) => (
                    <TableRow key={i}>
                      <TableCell className="text-slate-500">{r.area}</TableCell>
                      <TableCell className="font-medium">{r.vendor}</TableCell>
                      <TableCell className="text-xs">{r.description}</TableCell>
                      <TableCell className="text-xs">{r.plClassification}</TableCell>
                      <TableCell className="text-right font-mono">{fmtCurrency(r.amount)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
                <tfoot>
                  <TableRow className="bg-emerald-50 font-bold text-emerald-800 hover:bg-emerald-50">
                    <TableCell colSpan={4} className="px-3 py-2">
                      Total ({storedRows.length} lines)
                    </TableCell>
                    <TableCell className="text-right font-mono">{fmtCurrency(storedTotal)}</TableCell>
                  </TableRow>
                </tfoot>
              </Table>
            </div>
          )}
        </div>
      )}

      {lines && (
        <div className="rounded-xl border overflow-hidden">
          <div className="max-h-[45vh] overflow-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Area</TableHead>
                  <TableHead>Vendor</TableHead>
                  <TableHead>Frequency</TableHead>
                  <TableHead>P&amp;L Class</TableHead>
                  <TableHead className="text-right">Annual (AUD)</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {lines.slice(0, 100).map((l, i) => (
                  <TableRow key={i}>
                    <TableCell className="text-slate-500">{l.area}</TableCell>
                    <TableCell className="font-medium">{l.vendor}</TableCell>
                    <TableCell className="text-xs">{l.frequency}</TableCell>
                    <TableCell className="text-xs">{l.plClassification}</TableCell>
                    <TableCell className="text-right font-mono">{fmtCurrency(annual(l))}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            {lines.length > 100 && (
              <p className="text-xs text-gray-400 text-center py-2 border-t">Showing 100 of {lines.length} lines</p>
            )}
          </div>
          <div className="flex items-center justify-between border-t px-4 py-3">
            <p className="text-xs text-gray-500">
              {lines.length} subscriptions · {monthsInFile.length} months · total {fmtCurrency(totalAnnual)}
            </p>
            <Button onClick={handleImport} disabled={importMutation.isPending}>
              {importMutation.isPending ? (
                <><Loader2 className="size-4 mr-1 animate-spin" /> Importing...</>
              ) : (
                <><Upload className="size-4 mr-1" /> Import {lines.length}</>
              )}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
