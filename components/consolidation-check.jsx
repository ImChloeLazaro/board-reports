"use client"

import { useState, useTransition } from "react"
import { Upload, Loader2, CheckCircle2, AlertTriangle, FileSpreadsheet } from "lucide-react"
import { toast } from "sonner"

import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card"
import { fmtAmount, fmtCurrency } from "@/lib/format"
import { reconcileConsolidation } from "@/lib/actions/reconcile-consolidation"

const TABS = [
  { key: "PROFIT_LOSS", label: "P&L" },
  { key: "BUDGET", label: "Budget" },
  { key: "FORECAST", label: "Forecast" },
]

const STATUS_LABELS = {
  "missing-in-system": "Missing in system",
  "missing-in-upload": "Missing in upload",
  mismatch: "Value mismatch",
}

const CATEGORY_LABELS = {
  TRADING_INCOME: "Trading Income",
  COST_OF_SALES: "Cost of Sales",
  OTHER_INCOME: "Other Income",
  OPERATING_EXPENSES: "Operating Expenses",
}

function monthLabel(period) {
  if (!period) return period
  return new Date(period + "-01").toLocaleDateString("en-AU", { month: "short", year: "2-digit" })
}

// Where a discrepancy's data actually lives: which principal report(s) on the
// system side, and/or the uploaded file.
function foundIn(d, fileName) {
  const parts = []
  if (d.systemSources?.length) parts.push(`${d.systemSources.join(", ")}`)
  if (d.uploadedSources?.length) parts.push(fileName || "Uploaded file")
  return parts.length ? parts.join(" · ") : "—"
}

// A reconciliation cell: green diff when within tolerance, red when not.
function DiffCell({ cell, pad = "px-2 py-1" }) {
  return (
    <td
      className={`${pad} text-right tabular-nums ${cell.ok ? "text-emerald-600" : "font-semibold text-red-600"}`}
      title={`System: ${fmtCurrency(cell.system)} · Uploaded: ${fmtCurrency(cell.uploaded)}`}
    >
      {fmtAmount(cell.diff)}
    </td>
  )
}

export function ConsolidationCheck({ canRun }) {
  const [reportType, setReportType] = useState("PROFIT_LOSS")
  const [result, setResult] = useState(null)
  const [error, setError] = useState(null)
  const [isRunning, startRun] = useTransition()

  function handleUpload(e) {
    const file = e.target.files?.[0]
    if (!file) return
    const formData = new FormData()
    formData.append("file", file)
    e.target.value = "" // allow re-selecting the same file

    startRun(async () => {
      setError(null)
      const res = await reconcileConsolidation(formData, reportType)
      if (res?.error) {
        setError(res.error)
        setResult(null)
        toast.error("Reconciliation failed", { description: res.error })
        return
      }
      setResult(res.data)
      const ok = res.data.summary.ok
      toast[ok ? "success" : "warning"](
        ok ? "Consolidation reconciled" : "Discrepancies found",
        {
          description: ok
            ? "System consolidation matches the uploaded file."
            : `${res.data.summary.mismatchedCategories} category and ${res.data.summary.accountDiscrepancyCount} account differences.`,
        }
      )
    })
  }

  const months = result?.months ?? []

  return (
    <div className="flex h-full flex-col gap-4 overflow-y-auto p-6">
      <header>
        <h1 className="text-lg font-bold text-indigo-900">Consolidation Check</h1>
        <p className="text-sm text-slate-500">
          Upload the consolidated file to verify it against the system consolidation
          (sum of each principal&apos;s latest report). Nothing is saved — this is a check only.
        </p>
      </header>

      {/* Report-type tabs */}
      <div className="flex gap-1 rounded-lg bg-slate-100 p-1 text-sm w-fit">
        {TABS.map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => {
              setReportType(t.key)
              setResult(null)
              setError(null)
            }}
            className={`rounded-md px-4 py-1.5 font-semibold transition-colors ${
              reportType === t.key
                ? "bg-white text-indigo-900 shadow-sm"
                : "text-slate-500 hover:text-slate-700"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Upload dropzone */}
      {canRun ? (
        <Card size="sm" className="border-2 border-dashed border-blue-500 bg-blue-50">
          <CardContent>
            <label
              className={`mx-auto flex w-fit items-center gap-2 rounded-lg bg-white px-4 py-2 font-semibold text-blue-800 shadow-sm ring-1 ring-blue-200 transition-colors hover:bg-blue-50 ${
                isRunning ? "cursor-wait opacity-70" : "cursor-pointer"
              }`}
            >
              {isRunning ? (
                <>
                  <Loader2 className="size-5 animate-spin" />
                  Checking…
                </>
              ) : (
                <>
                  <Upload className="size-5" />
                  Upload consolidated {TABS.find((t) => t.key === reportType)?.label} file
                </>
              )}
              <input
                type="file"
                accept=".xlsx,.xls,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
                className="sr-only"
                disabled={isRunning}
                onChange={handleUpload}
              />
            </label>
          </CardContent>
        </Card>
      ) : (
        <div className="rounded-md border border-slate-300 bg-slate-50 px-3 py-2 text-sm text-slate-600">
          You have view-only access — reconciliation is available to preparers, reviewers, and approvers.
        </div>
      )}

      {error && (
        <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
          {error}
        </div>
      )}

      {result && (
        <>
          {/* Summary banner */}
          <div
            className={`flex items-center gap-2 rounded-lg border px-4 py-2.5 text-sm font-medium ${
              result.summary.ok
                ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                : "border-red-200 bg-red-50 text-red-800"
            }`}
          >
            {result.summary.ok ? (
              <CheckCircle2 className="size-5 shrink-0" />
            ) : (
              <AlertTriangle className="size-5 shrink-0" />
            )}
            <span>
              {result.summary.ok
                ? `Reconciled — ${result.fileName} matches the system consolidation across ${months.length} month${months.length === 1 ? "" : "s"}.`
                : `${result.summary.mismatchedCategories} category subtotal${result.summary.mismatchedCategories === 1 ? "" : "s"} and ${result.summary.accountDiscrepancyCount} account line${result.summary.accountDiscrepancyCount === 1 ? "" : "s"} differ.`}
            </span>
          </div>

          {/* Principals used / missing */}
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
            <FileSpreadsheet className="size-3.5" />
            <span>Principals summed: {result.principalsUsed.join(", ") || "none"}</span>
            {result.missingPrincipals.length > 0 && (
              <span className="rounded-full bg-amber-100 px-2 py-0.5 font-medium text-amber-700">
                No report for: {result.missingPrincipals.join(", ")}
              </span>
            )}
          </div>

          {/* Category reconciliation matrix (diff = uploaded − system) */}
          <div className="overflow-x-auto rounded-lg ring-1 ring-slate-200">
            <table className="w-full text-xs">
              <thead>
                <tr className="bg-slate-50 text-slate-500">
                  <th className="px-2 py-1.5 text-left font-semibold">Category (Δ = uploaded − system)</th>
                  {months.map((m) => (
                    <th key={m} className="px-2 py-1.5 text-right font-semibold">{monthLabel(m)}</th>
                  ))}
                  <th className="px-2 py-1.5 text-right font-semibold">Total</th>
                </tr>
              </thead>
              <tbody>
                {result.categoryRows.map((row) => (
                  <tr
                    key={row.key}
                    className={`border-t border-slate-100 ${row.derived ? "bg-slate-50 font-semibold" : ""}`}
                  >
                    <td className="px-2 py-1 text-left">{row.label}</td>
                    {row.cells.map((cell) => (
                      <DiffCell key={cell.month} cell={cell} />
                    ))}
                    <DiffCell cell={row.total} pad="px-2 py-1 font-semibold" />
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Account-level discrepancies */}
          {result.accountDiscrepancies.length > 0 && (
            <div className="rounded-lg ring-1 ring-slate-200">
              <h2 className="border-b border-slate-100 px-3 py-2 text-sm font-semibold text-slate-800">
                Account discrepancies ({result.accountDiscrepancies.length})
              </h2>
              <table className="w-full text-xs">
                <thead>
                  <tr className="bg-slate-50 text-slate-500">
                    <th className="px-3 py-1.5 text-left font-semibold">Account</th>
                    <th className="px-3 py-1.5 text-left font-semibold">Category</th>
                    <th className="px-3 py-1.5 text-right font-semibold">System</th>
                    <th className="px-3 py-1.5 text-right font-semibold">Uploaded</th>
                    <th className="px-3 py-1.5 text-right font-semibold">Δ</th>
                    <th className="px-3 py-1.5 text-left font-semibold">Status</th>
                    <th className="px-3 py-1.5 text-left font-semibold">Found in file</th>
                  </tr>
                </thead>
                <tbody>
                  {result.accountDiscrepancies.map((d, i) => (
                    <tr key={`${d.category}-${d.accountName}-${i}`} className="border-t border-slate-100">
                      <td className="px-3 py-1 text-left font-medium text-slate-800">{d.accountName}</td>
                      <td className="px-3 py-1 text-left text-slate-500">{CATEGORY_LABELS[d.category] || d.category}</td>
                      <td className="px-3 py-1 text-right tabular-nums">{fmtAmount(d.systemTotal)}</td>
                      <td className="px-3 py-1 text-right tabular-nums">{fmtAmount(d.uploadedTotal)}</td>
                      <td className="px-3 py-1 text-right font-semibold tabular-nums text-red-600">{fmtAmount(d.diff)}</td>
                      <td className="px-3 py-1 text-left">
                        <span className="rounded-full bg-amber-100 px-2 py-0.5 font-medium text-amber-700">
                          {STATUS_LABELS[d.status] || d.status}
                        </span>
                      </td>
                      <td className="px-3 py-1 text-left text-slate-500">{foundIn(d, result.fileName)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </div>
  )
}
