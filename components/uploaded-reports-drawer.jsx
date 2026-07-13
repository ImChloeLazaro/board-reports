"use client"

import { useState, useCallback } from "react"
import { useRouter } from "next/navigation"
import { FolderOpen, FileSpreadsheet, CalendarDays, Trash2 } from "lucide-react"
import { ImSpinner3 } from "react-icons/im"
import { toast } from "sonner"

import {
  Drawer,
  DrawerTrigger,
  DrawerContent,
  DrawerHeader,
  DrawerTitle,
  DrawerDescription,
  DrawerClose,
} from "@/components/ui/drawer"
import { getUploadedReportsByMonth, deleteReport } from "@/lib/actions/uploaded-reports"

const TYPE_LABELS = {
  PROFIT_LOSS: "P&L",
  BUDGET: "Budget",
  FORECAST: "Forecast",
  AGED_RECEIVABLE: "Aged Receivable",
  BALANCE_SHEET: "Balance Sheet",
  CASH_FLOW: "Cash Flow",
}

// Where each report type is viewed. Clicking a card navigates here with the
// report's month so the target page loads that report's data.
const TYPE_ROUTES = {
  PROFIT_LOSS: "/upload/profit-loss",
  BUDGET: "/upload/budget",
  FORECAST: "/upload/forecast",
  AGED_RECEIVABLE: "/upload/account-receivable",
}

const STATUS_STYLES = {
  OPEN: "bg-slate-100 text-slate-600",
  FOR_REVIEW: "bg-orange-100 text-orange-700",
  APPROVED: "bg-green-100 text-green-700",
  REJECTED: "bg-red-100 text-red-700",
  CLOSED: "bg-blue-100 text-blue-700",
}

function formatMonth(ym) {
  if (!ym) return "Unknown month"
  return new Date(ym + "-01").toLocaleDateString("en-AU", {
    month: "long",
    year: "numeric",
  })
}

function formatDate(iso) {
  if (!iso) return ""
  return new Date(iso).toLocaleDateString("en-AU", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  })
}

export function UploadedReportsDrawer() {
  const router = useRouter()

  const [state, setState] = useState({ loading: false, data: null, error: null })
  // The single report the user clicked. Reports can share a month + type
  // (e.g. Budget DAS/CK/ADE), so we track the exact id — not route+month —
  // to avoid highlighting all siblings at once.
  const [selectedId, setSelectedId] = useState(null)
  const [deletingId, setDeletingId] = useState(null)

  const load = useCallback(() => {
    setState((s) => ({ ...s, loading: true, error: null }))
    return getUploadedReportsByMonth()
      .then((result) => {
        if (result?.error) {
          setState({ loading: false, data: null, error: result.error })
        } else {
          setState({ loading: false, data: result, error: null })
        }
      })
      .catch((err) => {
        setState({ loading: false, data: null, error: err.message })
      })
  }, [])

  // Load the clicked report on the page: navigate to its type's route with the
  // month set. Non-modal, so the page updates behind the still-open drawer.
  const handleSelect = useCallback(
    (report, month) => {
      const route = TYPE_ROUTES[report.type]
      if (!route) return
      setSelectedId(report.id)
      router.push(`${route}?month=${month}`)
    },
    [router],
  )

  // Fetch when the drawer opens; refetch each open so the list stays current.
  const handleOpenChange = useCallback(
    (open) => {
      if (open) load()
    },
    [load],
  )

  const handleDelete = useCallback(
    async (report) => {
      const name = report.companyName || "this report"
      if (!window.confirm(`Delete "${name}"? This cannot be undone.`)) return

      setDeletingId(report.id)
      try {
        const result = await deleteReport(report.id)
        if (result?.error) {
          toast.error("Delete failed", { description: result.error })
          return
        }
        toast.success("Report deleted")
        if (selectedId === report.id) setSelectedId(null)
        await load()
        // Re-run the page's server fetch so the deleted report stops showing
        // in the table/summary behind the drawer.
        router.refresh()
      } finally {
        setDeletingId(null)
      }
    },
    [load, selectedId, router],
  )

  const months = state.data?.months ?? []

  return (
    <Drawer direction="right" modal={false} onOpenChange={handleOpenChange}>
      <DrawerTrigger asChild>
        <button
          type="button"
          className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200 bg-white px-4 py-1.5 text-sm font-semibold text-blue-800 shadow-sm transition-colors hover:bg-blue-50"
        >
          <FolderOpen className="size-4" />
          Uploaded Files
        </button>
      </DrawerTrigger>

      <DrawerContent showOverlay={false} className="data-[vaul-drawer-direction=right]:sm:max-w-md">
        <DrawerHeader className="border-b bg-gradient-to-br from-blue-900 to-blue-800 text-white">
          <div className="flex items-start justify-between gap-2">
            <DrawerTitle className="flex items-center gap-2 text-white">
              <CalendarDays className="size-5" />
              Uploaded Reports by Month
            </DrawerTitle>
            <DrawerClose asChild>
              <button
                type="button"
                className="shrink-0 rounded-md bg-white/15 px-3 py-1 text-xs font-semibold text-white transition-colors hover:bg-white/25"
              >
                Close
              </button>
            </DrawerClose>
          </div>
          <DrawerDescription className="text-blue-100">
            {state.loading
              ? "Loading uploaded files…"
              : state.data
                ? `${state.data.total} report${state.data.total === 1 ? "" : "s"} across ${months.length} month${months.length === 1 ? "" : "s"}`
                : "All files uploaded, grouped by reporting month."}
          </DrawerDescription>
        </DrawerHeader>

        <div className="flex-1 overflow-y-auto p-4">
          {state.loading && (
            <div className="flex items-center justify-center gap-2 py-12 text-sm text-slate-500">
              <ImSpinner3 className="size-5 animate-spin text-indigo-600" />
              Loading…
            </div>
          )}

          {state.error && (
            <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
              Failed to load: {state.error}
            </div>
          )}

          {!state.loading && !state.error && months.length === 0 && (
            <div className="flex flex-col items-center justify-center gap-2 py-12 text-center text-sm text-slate-500">
              <FolderOpen className="size-8 text-slate-300" />
              No reports have been uploaded yet.
            </div>
          )}

          <div className="space-y-5">
            {months.map((group) => (
              <section key={group.month}>
                <h3 className="sticky top-0 mb-2 flex items-center gap-2 bg-popover py-1 text-xs font-bold uppercase tracking-wide text-indigo-900">
                  <CalendarDays className="size-3.5" />
                  {formatMonth(group.month)}
                  <span className="ml-auto rounded-full bg-indigo-50 px-2 py-0.5 text-[10px] font-semibold text-indigo-700">
                    {group.reports.length}
                  </span>
                </h3>
                <ul className="space-y-1.5">
                  {group.reports.map((report) => {
                    const route = TYPE_ROUTES[report.type]
                    const isActive = report.id === selectedId
                    const isSelectable = Boolean(route)
                    return (
                      <li key={report.id} className="flex items-stretch gap-1">
                        <button
                          type="button"
                          onClick={() => handleSelect(report, group.month)}
                          disabled={!isSelectable}
                          aria-current={isActive ? "true" : undefined}
                          className={`flex flex-1 items-start gap-2 rounded-lg border p-2.5 text-left shadow-sm transition-colors ${
                            isActive
                              ? "border-indigo-400 bg-indigo-50 ring-1 ring-indigo-300"
                              : "border-slate-200 bg-white"
                          } ${
                            isSelectable
                              ? "cursor-pointer hover:border-blue-300 hover:bg-blue-50/60"
                              : "cursor-default opacity-70"
                          }`}
                        >
                          <FileSpreadsheet className="mt-0.5 size-4 shrink-0 text-blue-600" />
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-2">
                              <p className="truncate text-sm font-medium text-slate-800">
                                {report.companyName || "Untitled file"}
                              </p>
                              <span
                                className={`ml-auto shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                                  STATUS_STYLES[report.status] || "bg-slate-100 text-slate-600"
                                }`}
                              >
                                {report.status}
                              </span>
                            </div>
                            <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-slate-500">
                              <span className="font-medium text-slate-600">
                                {TYPE_LABELS[report.type] || report.type}
                              </span>
                              {report.reportBy && (
                                <>
                                  <span aria-hidden>·</span>
                                  <span className="capitalize">{report.reportBy}</span>
                                </>
                              )}
                              {report.preparer && (
                                <>
                                  <span aria-hidden>·</span>
                                  <span>by {report.preparer}</span>
                                </>
                              )}
                              <span aria-hidden>·</span>
                              <span>{formatDate(report.createdAt)}</span>
                            </div>
                          </div>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(report)}
                          disabled={deletingId === report.id}
                          aria-label={`Delete ${report.companyName || "report"}`}
                          title="Delete report"
                          className="flex shrink-0 items-center justify-center rounded-lg border border-red-200 bg-white px-2.5 text-red-600 shadow-sm transition-colors hover:border-red-300 hover:bg-red-50 disabled:cursor-wait disabled:opacity-60"
                        >
                          {deletingId === report.id ? (
                            <ImSpinner3 className="size-4 animate-spin" />
                          ) : (
                            <Trash2 className="size-4" />
                          )}
                        </button>
                      </li>
                    )
                  })}
                </ul>
              </section>
            ))}
          </div>
        </div>
      </DrawerContent>
    </Drawer>
  )
}
