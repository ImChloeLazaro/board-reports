"use client"

import { useState, useRef } from "react"
import { useSearchParams, useRouter } from "next/navigation"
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
import { replaceRevenueHours, syncRevenueHoursFromApi } from "@/lib/actions/revenue-hours"
import { getRevenueHoursSummary, deleteRevenueHoursMonth, getRevenueHoursRows } from "@/lib/actions/uploaded-datasets"
import { UploadedMonthsDrawer } from "@/components/uploaded-months-drawer"
import { Upload, Download, Loader2, Info, RefreshCw } from "lucide-react"

const TEMPLATE_HEADERS = ["Fiscal Year", "Month-Year", "Principal", "Business Stream", "Actual Hrs", "Billable Hrs", "Revenue"]
const TEMPLATE_EXAMPLE = ["FY26", "Jul-2025", "ADE", "Bookkeeping", 4440.77, 3868.01, 126071.0]

const MONTHS = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 }

// Analyst names / codes → canonical principal code.
const PRINCIPAL_ALIASES = {
  anita: "ADE", ade: "ADE",
  chris: "CK", ck: "CK",
  daniel: "DAS", das: "DAS", ds: "DAS",
}

const HEADER_MAP = {
  fiscalyear: "fiscalYear",
  monthyear: "monthYear", month: "monthYear", period: "monthYear",
  principal: "principal", owner: "principal",
  businessstream: "businessStream", stream: "businessStream", service: "businessStream",
  actualhrs: "actualHrs", actualhours: "actualHrs",
  billablehrs: "billableHrs", billablehours: "billableHrs",
  revenue: "revenue", xerorev: "revenue", xerorevenue: "revenue",
}
const REQUIRED = ["monthYear", "businessStream"]

const normalizeHeader = (h) => String(h).replace(/[\s_*().-]+/g, "").toLowerCase()
const pad2 = (n) => String(n).padStart(2, "0")
const cellStr = (v) => String(v ?? "").trim()
const numOrNull = (v) => {
  const s = cellStr(v).replace(/[,$]/g, "")
  if (s === "") return null
  const n = Number(s)
  return Number.isNaN(n) ? null : n
}

// Month-Year → "2025-07". Handles a real date cell, an Excel serial, or text
// like "Jul-25" / "Jul-2025" / "July 2025" (2- or 4-digit year → 2000+).
function monthYearToKey(v) {
  if (v instanceof Date && !Number.isNaN(v.getTime())) {
    return `${v.getFullYear()}-${pad2(v.getMonth() + 1)}`
  }
  const s = cellStr(v)
  if (!s) return null
  // Excel date serial (if the cell wasn't read as a Date).
  if (/^\d+(\.\d+)?$/.test(s)) {
    const n = Number(s)
    if (n > 25569 && n < 100000) {
      const d = new Date(Math.round((n - 25569) * 86400 * 1000))
      return `${d.getUTCFullYear()}-${pad2(d.getUTCMonth() + 1)}`
    }
    return null
  }
  const m = s.match(/^([A-Za-z]{3,})[-\s]*(\d{2,4})$/)
  if (!m) return null
  const month = MONTHS[m[1].slice(0, 3).toLowerCase()]
  if (!month) return null
  let year = Number(m[2])
  if (year < 100) year += 2000
  return `${year}-${pad2(month)}`
}

function mapPrincipal(v) {
  const s = cellStr(v)
  if (!s) return "" // blank → UNASSIGNED (applied server-side)
  return PRINCIPAL_ALIASES[s.toLowerCase()] || s.toUpperCase()
}

export default function RevenueHoursUpload({ canUpload, apiEnabled = false }) {
  const router = useRouter()
  const fileRef = useRef(null)
  const [parsed, setParsed] = useState(null)
  const [error, setError] = useState(null)
  const [fileName, setFileName] = useState("")

  // One-click import of the whole feed from the mock Revenue API into the DB.
  const syncMutation = useMutation({
    mutationFn: () => syncRevenueHoursFromApi(null),
    onSuccess: (result) => {
      toast.success(`Synced ${result.count} rows from the Revenue API`, {
        description: `Months: ${result.months.map(fmtMonthYear).join(", ")}`,
      })
      router.refresh()
    },
    onError: (err) => toast.error("Sync failed", { description: err.message }),
  })

  // A month picked from the "Uploaded Files" drawer (?month=YYYY-MM) loads that
  // month's stored rows as a read-only summary, mirroring the budget upload.
  const searchParams = useSearchParams()
  const selectedMonth = searchParams.get("month")
  const { data: storedData, isFetching: storedLoading } = useQuery({
    queryKey: ["revenue-hours-rows", selectedMonth],
    queryFn: () => getRevenueHoursRows(selectedMonth),
    enabled: Boolean(selectedMonth),
  })
  const storedRows = storedData?.rows ?? []
  const storedTotals = storedRows.reduce(
    (t, r) => ({
      actualHrs: t.actualHrs + (r.actualHrs || 0),
      billableHrs: t.billableHrs + (r.billableHrs || 0),
      revenue: t.revenue + (r.revenue || 0),
    }),
    { actualHrs: 0, billableHrs: 0, revenue: 0 },
  )

  const importMutation = useMutation({
    mutationFn: (rows) => replaceRevenueHours(rows),
    onSuccess: (result) => {
      toast.success(`Imported ${result.count} rows`, {
        description: `Months replaced: ${result.months.map(fmtMonthYear).join(", ")}`,
      })
      setParsed(null)
      if (fileRef.current) fileRef.current.value = ""
    },
    onError: (err) => toast.error("Import failed", { description: err.message }),
  })

  function handleTemplate() {
    const ws = XLSX.utils.aoa_to_sheet([TEMPLATE_HEADERS, TEMPLATE_EXAMPLE])
    const wb = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(wb, ws, "Revenue & Hours")
    XLSX.writeFile(wb, "revenue-hours-template.xlsx")
  }

  function handleFile(e) {
    setError(null)
    setParsed(null)
    const file = e.target.files?.[0]
    if (!file) return
    setFileName(file.name)

    const reader = new FileReader()
    reader.onload = (evt) => {
      try {
        const data = new Uint8Array(evt.target.result)
        const workbook = XLSX.read(data, { type: "array", cellFormula: false, cellDates: true })
        const sheet = workbook.Sheets[workbook.SheetNames[0]]
        const rows = XLSX.utils.sheet_to_json(sheet, { header: 1, defval: "" })

        const headerIdx = rows.findIndex((r) => {
          const keys = (r || []).map(normalizeHeader)
          return keys.includes("monthyear") && keys.some((k) => k.includes("stream"))
        })
        if (headerIdx === -1) return setError("Could not find a header row with Month-Year and Business Stream.")

        const columnIndex = {}
        rows[headerIdx].forEach((cell, index) => {
          const field = HEADER_MAP[normalizeHeader(cell)]
          if (field && columnIndex[field] == null) columnIndex[field] = index
        })
        const missing = REQUIRED.filter((f) => columnIndex[f] == null)
        if (missing.length) return setError(`Missing required columns: ${missing.join(", ")}`)

        const text = (row, field) => (columnIndex[field] == null ? null : cellStr(row[columnIndex[field]]))
        const number = (row, field) => (columnIndex[field] == null ? null : numOrNull(row[columnIndex[field]]))

        const out = []
        for (let i = headerIdx + 1; i < rows.length; i++) {
          const row = rows[i]
          if (!row || row.every((cell) => cell === "" || cell == null)) continue

          const reportingMonth = monthYearToKey(row[columnIndex.monthYear])
          const businessStream = text(row, "businessStream")
          if (!reportingMonth || !businessStream) continue

          out.push({
            reportingMonth,
            fiscalYear: text(row, "fiscalYear"),
            principal: mapPrincipal(row[columnIndex.principal]) || "UNASSIGNED",
            businessStream,
            actualHrs: number(row, "actualHrs"),
            billableHrs: number(row, "billableHrs"),
            revenue: number(row, "revenue"),
          })
        }

        if (!out.length) {
          // Show the first data row's key cells so a format issue is visible.
          const sample = rows.slice(headerIdx + 1).find((r) => r && r.some((c) => c !== "" && c != null))
          const my = sample ? sample[columnIndex.monthYear] : undefined
          const bs = sample ? sample[columnIndex.businessStream] : undefined
          const t = (x) => (x instanceof Date ? "date" : typeof x)
          return setError(
            `No valid rows found. First row → Month-Year: ${JSON.stringify(my)} (${t(my)}); ` +
              `Business Stream: ${JSON.stringify(bs)}. Month-Year must be a date or text like "Jul-25" / "July-2025".`
          )
        }
        setParsed(out)
      } catch {
        setError("Failed to parse the file. Make sure it is a valid .xlsx file.")
      }
    }
    reader.readAsArrayBuffer(file)
  }

  const monthsInFile = parsed ? [...new Set(parsed.map((r) => r.reportingMonth))] : []
  const totals = parsed
    ? parsed.reduce(
        (t, r) => ({
          actualHrs: t.actualHrs + (r.actualHrs || 0),
          billableHrs: t.billableHrs + (r.billableHrs || 0),
          revenue: t.revenue + (r.revenue || 0),
        }),
        { actualHrs: 0, billableHrs: 0, revenue: 0 }
      )
    : null

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-lg font-bold text-indigo-900">Revenue &amp; Hours</h1>
          <p className="text-sm text-slate-500">
            Upload the monthly Revenue &amp; Hours feed (per principal × business stream) to
            populate the Revenue &amp; Hours dashboard.
          </p>
        </div>
        <div className="flex items-center gap-2">
          {apiEnabled && canUpload && (
            <Button
              variant="outline"
              onClick={() => syncMutation.mutate()}
              disabled={syncMutation.isPending}
              className="border-emerald-300 text-emerald-700 hover:bg-emerald-50"
            >
              {syncMutation.isPending ? (
                <><Loader2 className="size-4 mr-1 animate-spin" /> Syncing…</>
              ) : (
                <><RefreshCw className="size-4 mr-1" /> Sync from API</>
              )}
            </Button>
          )}
          <UploadedMonthsDrawer
            title="Revenue & Hours by Month"
            fetchAction={getRevenueHoursSummary}
            deleteAction={deleteRevenueHoursMonth}
            viewBase="/upload/revenue-hours"
            unit="rows"
            metricLabel="Revenue"
          />
          <Button variant="outline" onClick={handleTemplate}>
            <Download className="size-4 mr-1" /> Template
          </Button>
        </div>
      </div>

      <div className="flex items-start gap-2 rounded-md border border-dashed p-3 text-xs text-slate-600">
        <Info className="size-4 shrink-0 text-slate-400" />
        <span>
          Columns: <b>Month-Year, Business Stream</b> (required), plus Fiscal Year, Principal,
          Actual Hrs, Billable Hrs, Revenue. Principal names map to codes
          (Anita→ADE, Daniel→DAS, CK→CK); blank → <b>UNASSIGNED</b>. Re-uploading a month
          replaces that month.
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
              No Revenue &amp; Hours rows stored for this month.
            </p>
          ) : (
            <div className="max-h-[45vh] overflow-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Principal</TableHead>
                    <TableHead>Business Stream</TableHead>
                    <TableHead className="text-right">Actual Hrs</TableHead>
                    <TableHead className="text-right">Billable Hrs</TableHead>
                    <TableHead className="text-right">Revenue</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {storedRows.map((r, i) => (
                    <TableRow key={i}>
                      <TableCell>{r.principal}</TableCell>
                      <TableCell>{r.businessStream}</TableCell>
                      <TableCell className="text-right font-mono">{fmtAmount(r.actualHrs)}</TableCell>
                      <TableCell className="text-right font-mono">{fmtAmount(r.billableHrs)}</TableCell>
                      <TableCell className="text-right font-mono">{fmtAmount(r.revenue)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
                <tfoot>
                  <TableRow className="bg-emerald-50 font-bold text-emerald-800 hover:bg-emerald-50">
                    <TableCell colSpan={2} className="px-3 py-2">
                      Total ({storedRows.length} rows)
                    </TableCell>
                    <TableCell className="text-right font-mono">{fmtAmount(storedTotals.actualHrs)}</TableCell>
                    <TableCell className="text-right font-mono">{fmtAmount(storedTotals.billableHrs)}</TableCell>
                    <TableCell className="text-right font-mono">{fmtAmount(storedTotals.revenue)}</TableCell>
                  </TableRow>
                </tfoot>
              </Table>
            </div>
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
                  <TableHead>Principal</TableHead>
                  <TableHead>Business Stream</TableHead>
                  <TableHead className="text-right">Actual Hrs</TableHead>
                  <TableHead className="text-right">Billable Hrs</TableHead>
                  <TableHead className="text-right">Revenue</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {parsed.slice(0, 100).map((r, i) => (
                  <TableRow key={i}>
                    <TableCell className="text-xs">{fmtMonthYear(r.reportingMonth)}</TableCell>
                    <TableCell>{r.principal}</TableCell>
                    <TableCell>{r.businessStream}</TableCell>
                    <TableCell className="text-right font-mono">{fmtAmount(r.actualHrs)}</TableCell>
                    <TableCell className="text-right font-mono">{fmtAmount(r.billableHrs)}</TableCell>
                    <TableCell className="text-right font-mono">{fmtAmount(r.revenue)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
              <tfoot>
                <TableRow className="bg-emerald-50 font-bold text-emerald-800 hover:bg-emerald-50">
                  <TableCell colSpan={3} className="px-3 py-2">
                    Total (all {parsed.length} rows)
                  </TableCell>
                  <TableCell className="text-right font-mono">{fmtAmount(totals.actualHrs)}</TableCell>
                  <TableCell className="text-right font-mono">{fmtAmount(totals.billableHrs)}</TableCell>
                  <TableCell className="text-right font-mono">{fmtAmount(totals.revenue)}</TableCell>
                </TableRow>
              </tfoot>
            </Table>
            {parsed.length > 100 && (
              <p className="text-xs text-gray-400 text-center py-2 border-t">Showing 100 of {parsed.length} rows</p>
            )}
          </div>
          <div className="flex items-center justify-between border-t px-4 py-3">
            <p className="text-xs text-gray-500">
              {parsed.length} rows · months: {monthsInFile.map(fmtMonthYear).join(", ")}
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
