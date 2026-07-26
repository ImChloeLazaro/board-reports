"use client"

import { useState, useRef } from "react"
import { useSearchParams } from "next/navigation"
import { useMutation, useQuery } from "@tanstack/react-query"
import { toast } from "sonner"
import * as XLSX from "xlsx"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  Table,
  TableHeader,
  TableBody,
  TableHead,
  TableRow,
  TableCell,
} from "@/components/ui/table"
import { fmtAmount, fmtMonthYear } from "@/lib/format"
import { replaceAccountTransactions } from "@/lib/actions/account-transactions"
import { getAccountTransactionsSummary, deleteAccountTransactionsMonth, getAccountTransactionsRows } from "@/lib/actions/uploaded-datasets"
import { UploadedMonthsDrawer } from "@/components/uploaded-months-drawer"
import { Upload, Download, Loader2, Info } from "lucide-react"

// Template mirrors the Xero "Account Transactions" export: title rows, a header
// row, then account names as section headers with transactions beneath.
const TEMPLATE_AOA = [
  ["Account Transactions"],
  ["Aretex Pty Ltd"],
  ["For the period 1 May 2026 to 30 June 2026"],
  [],
  ["Date", "Source", "Contact", "Description", "Reference", "Currency", "Debit (AUD)", "Credit (AUD)", "Net (AUD)", "Principal"],
  ["Admin Support"],
  ["31-May-26", "Receivable Invoice", "Bowerbird", "Bowerbird Int", "INV-11691", "AUD", 0, 3600.0, 3600.0, ""],
  ["31-May-26", "Receivable Invoice", "Surgical Partners", "Surgical Partners", "CLI-0087", "AUD", 0, 29750.0, 29750.0, "ADE"],
]

const MONTHS = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 }
const normalizeHeader = (h) => String(h).replace(/[\s_*().]+/g, "").toLowerCase()
const pad2 = (n) => String(n).padStart(2, "0")
const cellStr = (v) => String(v ?? "").trim()
const numOrNull = (v) => {
  const s = cellStr(v).replace(/[,$]/g, "")
  if (s === "") return null
  const n = Number(s)
  return Number.isNaN(n) ? null : n
}

// "…(ADE).xlsx" → "ADE". Ignores numeric suffixes like "(1)" that browsers add
// to duplicate downloads — a principal marker must be an alphabetic code.
function principalFromFileName(name) {
  const m = String(name ?? "").replace(/\.[a-z0-9]+$/i, "").match(/\(([^)]+)\)\s*$/)
  const val = m ? m[1].trim() : ""
  return /[A-Za-z]/.test(val) && !/^\d+$/.test(val) ? val.toUpperCase() : ""
}

// Parse a Date cell: JS Date, "DD-Mon-YY(YY)", or an Excel serial.
function parseDate(v) {
  if (v instanceof Date && !Number.isNaN(v.getTime())) {
    return { date: v, year: v.getFullYear(), month: v.getMonth() + 1 }
  }
  const s = cellStr(v)
  if (!s) return null

  const m = s.match(/^(\d{1,2})[-/ ]([A-Za-z]{3,})[-/ ](\d{2,4})$/)
  if (m) {
    const day = Number(m[1])
    const mon = MONTHS[m[2].slice(0, 3).toLowerCase()]
    let yr = Number(m[3])
    if (mon) {
      if (yr < 100) yr += 2000
      return { date: new Date(Date.UTC(yr, mon - 1, day)), year: yr, month: mon }
    }
  }
  if (/^\d+(\.\d+)?$/.test(s)) {
    const n = Number(s)
    if (n > 25569 && n < 100000) {
      const d = new Date(Math.round((n - 25569) * 86400 * 1000))
      return { date: d, year: d.getUTCFullYear(), month: d.getUTCMonth() + 1 }
    }
  }
  const d = new Date(s)
  return Number.isNaN(d.getTime()) ? null : { date: d, year: d.getFullYear(), month: d.getMonth() + 1 }
}

// Locate the header row (has "date" + a "net…" column) and map column indices.
function mapColumns(header) {
  const columnIndex = {}
  header.forEach((cell, index) => {
    const key = normalizeHeader(cell)
    const assign = (field) => { if (columnIndex[field] == null) columnIndex[field] = index }
    if (key === "date") assign("date")
    else if (key.includes("source")) assign("source")
    else if (key.includes("contact")) assign("contact")
    else if (key.includes("description")) assign("description")
    else if (key.includes("reference")) assign("reference")
    else if (key.includes("currency")) assign("currency")
    else if (key.includes("debit")) assign("debit")
    else if (key.includes("credit")) assign("credit")
    else if (key.includes("net")) assign("net")
    else if (key.includes("principal") || key.includes("owner")) assign("principal")
  })
  return columnIndex
}

export default function AccountTransactionsView({ canUpload }) {
  const fileRef = useRef(null)
  const [parsed, setParsed] = useState(null)
  const [error, setError] = useState(null)
  const [fileName, setFileName] = useState("")

  const importMutation = useMutation({
    mutationFn: (rows) => replaceAccountTransactions(rows),
    onSuccess: (result) => {
      toast.success(`Imported ${result.count} transactions`, {
        description: `Months replaced: ${result.months.join(", ")}`,
      })
      setParsed(null)
      if (fileRef.current) fileRef.current.value = ""
    },
    onError: (err) => toast.error("Import failed", { description: err.message }),
  })

  // Month picked from the "Uploaded Files" drawer → read-only stored summary.
  const searchParams = useSearchParams()
  const selectedMonth = searchParams.get("month")
  const { data: storedData, isFetching: storedLoading } = useQuery({
    queryKey: ["account-transactions-rows", selectedMonth],
    queryFn: () => getAccountTransactionsRows(selectedMonth),
    enabled: Boolean(selectedMonth),
  })
  const storedRows = storedData?.rows ?? []
  const storedNet = storedRows.reduce((s, r) => s + (r.net || 0), 0)

  function handleTemplate() {
    const ws = XLSX.utils.aoa_to_sheet(TEMPLATE_AOA)
    const wb = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(wb, ws, "Account Transactions")
    XLSX.writeFile(wb, "account-transactions-template.xlsx")
  }

  function handleFile(e) {
    setError(null)
    setParsed(null)
    const file = e.target.files?.[0]
    if (!file) return
    setFileName(file.name)
    const filePrincipal = principalFromFileName(file.name)

    const reader = new FileReader()
    reader.onload = (evt) => {
      try {
        const data = new Uint8Array(evt.target.result)
        const workbook = XLSX.read(data, { type: "array", cellFormula: false, cellDates: true })
        const sheet = workbook.Sheets[workbook.SheetNames[0]]
        const rows = XLSX.utils.sheet_to_json(sheet, { header: 1, defval: "" })

        // Find the header row (skips the title/metadata rows above it).
        const headerIdx = rows.findIndex((r) => {
          const set = (r || []).map(normalizeHeader)
          return set.includes("date") && set.some((h) => h.includes("net"))
        })
        if (headerIdx === -1) {
          return setError("Could not find a header row with Date and Net columns.")
        }

        const columnIndex = mapColumns(rows[headerIdx])
        const missing = ["date", "contact", "net"].filter((field) => columnIndex[field] == null)
        if (missing.length) return setError(`Missing required columns: ${missing.join(", ")}`)

        // Read a mapped cell from a row as text / number (null when unmapped).
        const text = (row, field) => (columnIndex[field] == null ? null : cellStr(row[columnIndex[field]]))
        const number = (row, field) => (columnIndex[field] == null ? null : numOrNull(row[columnIndex[field]]))

        const transactions = []
        let account = "" // current section header

        for (let i = headerIdx + 1; i < rows.length; i++) {
          const row = rows[i]
          if (!row || row.every((cell) => cell === "" || cell == null)) continue

          const firstText = cellStr(row[columnIndex.date])
          const parsedDate = parseDate(row[columnIndex.date])
          const hasNet = Boolean(text(row, "net"))
          const hasContact = Boolean(text(row, "contact"))

          // Section-header row: text in the first column, not a date, no values.
          if (firstText && !parsedDate && !hasNet && !hasContact) {
            account = /^total\b/i.test(firstText) ? "" : firstText // ignore "Total …" footers
            continue
          }
          // "Total <account>" footer that carries a value → skip.
          if (/^total\b/i.test(firstText) && !hasContact) continue

          if (!account || !parsedDate) continue // need a section + a date

          transactions.push({
            reportingMonth: `${parsedDate.year}-${pad2(parsedDate.month)}`,
            year: parsedDate.year,
            month: parsedDate.month,
            date: parsedDate.date ? parsedDate.date.toISOString() : null,
            account,
            source: text(row, "source"),
            contact: text(row, "contact") ?? "",
            description: text(row, "description"),
            reference: text(row, "reference"),
            currency: text(row, "currency"),
            debit: number(row, "debit"),
            credit: number(row, "credit"),
            net: number(row, "net") ?? 0,
            principal: text(row, "principal") || filePrincipal || "UNASSIGNED",
          })
        }

        if (!transactions.length) return setError("No valid transaction rows found under any account section.")
        setParsed(transactions)
      } catch {
        setError("Failed to parse the file. Make sure it is a valid .xlsx file.")
      }
    }
    reader.readAsArrayBuffer(file)
  }

  const monthsInFile = parsed ? [...new Set(parsed.map((txn) => txn.reportingMonth))] : []
  const accountsInFile = parsed ? [...new Set(parsed.map((txn) => txn.account))] : []

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-lg font-bold text-indigo-900">Account Transactions</h1>
          <p className="text-sm text-slate-500">
            Upload the Xero &quot;Account Transactions&quot; export to power the client breakdown
            under Trading Income on the P&amp;L per Principal dashboard.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <UploadedMonthsDrawer
            title="Account Transactions by Month"
            fetchAction={getAccountTransactionsSummary}
            deleteAction={deleteAccountTransactionsMonth}
            viewBase="/upload/account-transactions"
            unit="transactions"
            metricLabel="Net"
          />
          <Button variant="outline" onClick={handleTemplate}>
            <Download className="size-4 mr-1" /> Template
          </Button>
        </div>
      </div>

      <div className="flex items-start gap-2 rounded-md border border-dashed p-3 text-xs text-slate-600">
        <Info className="size-4 shrink-0 text-slate-400" />
        <span>
          Expects the report layout: account names as <b>section headers</b> with rows beneath.
          Columns used: <b>Date, Contact, Net (AUD)</b> (required), plus Source, Description,
          Reference, Currency, Debit, and optional <b>Principal</b>. Principal falls back to the
          filename marker (e.g. <code>…(ADE)</code>) then <b>UNASSIGNED</b>. Re-uploading a month
          replaces that month&apos;s transactions.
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

      {selectedMonth && !parsed && (
        <div className="rounded-xl border border-indigo-200 overflow-hidden">
          <div className="flex items-center justify-between border-b bg-indigo-50 px-4 py-2">
            <p className="text-sm font-semibold text-indigo-900">
              Currently stored — {fmtMonthYear(selectedMonth)}
            </p>
            {storedLoading && <Loader2 className="size-4 animate-spin text-indigo-500" />}
          </div>
          {!storedLoading && storedRows.length === 0 ? (
            <p className="px-4 py-6 text-center text-sm text-slate-500">
              No transactions stored for this month.
            </p>
          ) : (
            <>
              <div className="max-h-[45vh] overflow-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Account</TableHead>
                      <TableHead>Contact</TableHead>
                      <TableHead>Reference</TableHead>
                      <TableHead>Principal</TableHead>
                      <TableHead className="text-right">Net</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {storedRows.slice(0, 100).map((r, i) => (
                      <TableRow key={i}>
                        <TableCell>{r.account}</TableCell>
                        <TableCell>{r.contact}</TableCell>
                        <TableCell className="text-xs text-slate-500">{r.reference}</TableCell>
                        <TableCell>{r.principal}</TableCell>
                        <TableCell className="text-right font-mono">{fmtAmount(r.net)}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                  <tfoot>
                    <TableRow className="bg-emerald-50 font-bold text-emerald-800 hover:bg-emerald-50">
                      <TableCell colSpan={4} className="px-3 py-2">
                        Total net ({storedRows.length} transactions)
                      </TableCell>
                      <TableCell className="text-right font-mono">{fmtAmount(storedNet)}</TableCell>
                    </TableRow>
                  </tfoot>
                </Table>
              </div>
              {storedRows.length > 100 && (
                <p className="border-t py-2 text-center text-xs text-gray-400">
                  Showing 100 of {storedRows.length} transactions
                </p>
              )}
            </>
          )}
        </div>
      )}

      {parsed && (
        <div className="rounded-xl border overflow-hidden">
          <div className="max-h-[45vh] overflow-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Month</TableHead>
                  <TableHead>Account</TableHead>
                  <TableHead>Contact</TableHead>
                  <TableHead>Reference</TableHead>
                  <TableHead>Principal</TableHead>
                  <TableHead className="text-right">Net</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {parsed.slice(0, 100).map((txn, i) => (
                  <TableRow key={i}>
                    <TableCell className="text-xs">{fmtMonthYear(txn.reportingMonth)}</TableCell>
                    <TableCell>{txn.account}</TableCell>
                    <TableCell>{txn.contact}</TableCell>
                    <TableCell className="text-xs text-slate-500">{txn.reference}</TableCell>
                    <TableCell>{txn.principal}</TableCell>
                    <TableCell className="text-right font-mono">{fmtAmount(txn.net)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            {parsed.length > 100 && (
              <p className="text-xs text-gray-400 text-center py-2 border-t">
                Showing 100 of {parsed.length} rows
              </p>
            )}
          </div>
          <div className="flex items-center justify-between border-t px-4 py-3">
            <p className="text-xs text-gray-500">
              {parsed.length} transactions · {accountsInFile.length} accounts · months: {monthsInFile.map(fmtMonthYear).join(", ")}
            </p>
            <Button onClick={() => importMutation.mutate(parsed)} disabled={importMutation.isPending}>
              {importMutation.isPending ? (
                <><Loader2 className="size-4 mr-1 animate-spin" /> Importing...</>
              ) : (
                <><Upload className="size-4 mr-1" /> Import {parsed.length}</>
              )}
            </Button>
          </div>
        </div>
      )}
    </div>
  )
}
