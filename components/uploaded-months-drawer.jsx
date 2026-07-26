"use client"

import { useState, useCallback } from "react"
import { useRouter } from "next/navigation"
import { FolderOpen, CalendarDays, Trash2, ArrowRight } from "lucide-react"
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
import { fmtCurrency, fmtMonthYear } from "@/lib/format"

// Generic "Uploaded Files" drawer for the month-grouped feeds (Revenue & Hours,
// Subscriptions, Account Transactions). Mirrors the report drawer's UX: right
// side, non-modal, text Close button, click-to-view, delete-with-refresh.
//
// Props:
//   title       — drawer header
//   fetchAction — server action → { months: [{ month, count, total }], total } | { error }
//   deleteAction— server action (month) → { success } | { error }
//   viewBase    — route a month links to; navigates to `${viewBase}?month=<month>`
//   unit        — plural noun for the row count (e.g. "rows", "lines", "transactions")
//   metricLabel — label for the headline figure (e.g. "Revenue", "Spend", "Net")
export function UploadedMonthsDrawer({
  title,
  fetchAction,
  deleteAction,
  viewBase,
  unit = "rows",
  metricLabel = "Total",
}) {
  const router = useRouter()
  const [state, setState] = useState({ loading: false, data: null, error: null })
  const [selectedMonth, setSelectedMonth] = useState(null)
  const [deletingMonth, setDeletingMonth] = useState(null)

  const load = useCallback(() => {
    setState((s) => ({ ...s, loading: true, error: null }))
    return fetchAction()
      .then((result) => {
        if (result?.error) setState({ loading: false, data: null, error: result.error })
        else setState({ loading: false, data: result, error: null })
      })
      .catch((err) => setState({ loading: false, data: null, error: err.message }))
  }, [fetchAction])

  const handleOpenChange = useCallback(
    (open) => {
      if (open) load()
    },
    [load],
  )

  const handleSelect = useCallback(
    (month) => {
      setSelectedMonth(month)
      router.push(`${viewBase}?month=${month}`)
    },
    [router, viewBase],
  )

  const handleDelete = useCallback(
    async (month) => {
      if (!window.confirm(`Delete all ${unit} for ${fmtMonthYear(month)}? This cannot be undone.`)) return
      setDeletingMonth(month)
      try {
        const result = await deleteAction(month)
        if (result?.error) {
          toast.error("Delete failed", { description: result.error })
          return
        }
        toast.success(`Deleted ${fmtMonthYear(month)}`, {
          description: `${result.count} ${unit} removed.`,
        })
        if (selectedMonth === month) setSelectedMonth(null)
        await load()
        router.refresh()
      } finally {
        setDeletingMonth(null)
      }
    },
    [deleteAction, unit, selectedMonth, load, router],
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
              {title}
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
                ? `${state.data.total} ${unit} across ${months.length} month${months.length === 1 ? "" : "s"}`
                : "Uploaded data grouped by reporting month."}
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
              No data has been uploaded yet.
            </div>
          )}

          <ul className="space-y-1.5">
            {months.map((m) => {
              const isActive = m.month === selectedMonth
              return (
                <li key={m.month} className="flex items-stretch gap-1">
                  <button
                    type="button"
                    onClick={() => handleSelect(m.month)}
                    aria-current={isActive ? "true" : undefined}
                    title={`View ${fmtMonthYear(m.month)}`}
                    className={`flex flex-1 items-center gap-2 rounded-lg border p-2.5 text-left shadow-sm transition-colors ${
                      isActive
                        ? "border-indigo-400 bg-indigo-50 ring-1 ring-indigo-300"
                        : "border-slate-200 bg-white hover:border-blue-300 hover:bg-blue-50/60"
                    }`}
                  >
                    <CalendarDays className="size-4 shrink-0 text-blue-600" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-slate-800">{fmtMonthYear(m.month)}</p>
                      <div className="mt-0.5 flex flex-wrap items-center gap-x-2 text-[11px] text-slate-500">
                        <span className="font-medium text-slate-600">
                          {m.count} {unit}
                        </span>
                        <span aria-hidden>·</span>
                        <span>
                          {metricLabel}: {fmtCurrency(m.total)}
                        </span>
                      </div>
                    </div>
                    <ArrowRight className="size-4 shrink-0 text-slate-300" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(m.month)}
                    disabled={deletingMonth === m.month}
                    aria-label={`Delete ${fmtMonthYear(m.month)}`}
                    title="Delete this month"
                    className="flex shrink-0 items-center justify-center rounded-lg border border-red-200 bg-white px-2.5 text-red-600 shadow-sm transition-colors hover:border-red-300 hover:bg-red-50 disabled:cursor-wait disabled:opacity-60"
                  >
                    {deletingMonth === m.month ? (
                      <ImSpinner3 className="size-4 animate-spin" />
                    ) : (
                      <Trash2 className="size-4" />
                    )}
                  </button>
                </li>
              )
            })}
          </ul>
        </div>
      </DrawerContent>
    </Drawer>
  )
}
