"use client"

import { useCallback, useMemo, useState, useTransition } from "react"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { ImSpinner3 } from "react-icons/im"

const LABELS = [
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
]

function fiscalYearMonths(yearStart) {
  return LABELS.map((label, i) => {
    // Jul–Dec (i 0–5) → months 7–12; Jan–Jun (i 6–11) → months 1–6.
    const m = i < 6 ? i + 7 : i - 5
    const y = i < 6 ? yearStart : yearStart + 1
    const value = `${y}-${String(m).padStart(2, "0")}`
    return { value, label: `${label} ${y}` }
  })
}

function currentCalendarMonth() {
  const now = new Date()
  const y = now.getFullYear()
  const m = String(now.getMonth() + 1).padStart(2, "0")
  return `${y}-${m}`
}

// `latestMonth` is the newest month that actually has data (resolved on the
// server). We default the selector to it — not the current calendar month —
// so the dropdown lands on a populated month instead of a future empty one.
export function ReportingMonth({ latestMonth = null }) {
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const [isPending, startTransition] = useTransition()
  // Optimistic value so the dropdown reflects the click while the RSC
  // navigation is still in flight (searchParams only updates once it lands).
  const [pending, setPending] = useState(null)

  const current = searchParams?.get("month") ?? latestMonth ?? currentCalendarMonth()

  const createQueryString = useCallback(
    (name, value) => {
      const params = new URLSearchParams(searchParams)
      if (value) {
        params.set(name, value)
      } else {
        params.delete(name)
      }
      return params.toString()
    },
    [searchParams],
  )

  const months = useMemo(() => {
    const result = []
    const currentYear = new Date().getFullYear()
    const years = Array.from({ length: 7 }, (_, i) => currentYear - 1 + i)
    for (const y of years) {
      result.push(...fiscalYearMonths(y))
    }
    return result
  }, [])

  const handleChange = useCallback(
    (e) => {
      const value = e.target.value
      setPending(value)
      startTransition(() => {
        router.push(`${pathname}?${createQueryString("month", value)}`)
      })
    },
    [router, pathname, createQueryString],
  )

  const currentInList = months.some((m) => m.value === current)
  // Prefer the optimistic value while a navigation is pending.
  const displayValue = isPending && pending ? pending : currentInList ? current : ""

  return (
    <div className="relative inline-flex items-center">
      <select
        value={displayValue}
        onChange={handleChange}
        disabled={isPending}
        aria-busy={isPending}
        className="appearance-none rounded-md border border-slate-300 bg-white py-1 pl-2.5 pr-8 text-sm shadow-sm transition-colors hover:border-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500 disabled:cursor-wait disabled:opacity-70"
      >
        {!currentInList && !pending && (
          <option value="" disabled>{current}</option>
        )}
        {months.map((m) => (
          <option key={m.value} value={m.value}>{m.label}</option>
        ))}
      </select>

      {/* Spinner while pending, static chevron otherwise. */}
      <span className="pointer-events-none absolute right-2 flex items-center text-slate-500">
        {isPending ? (
          <ImSpinner3 className="h-3.5 w-3.5 animate-spin text-indigo-600" aria-hidden />
        ) : (
          <svg className="h-3.5 w-3.5" viewBox="0 0 20 20" fill="currentColor" aria-hidden>
            <path fillRule="evenodd" d="M5.23 7.21a.75.75 0 0 1 1.06.02L10 11.17l3.71-3.94a.75.75 0 1 1 1.08 1.04l-4.25 4.5a.75.75 0 0 1-1.08 0l-4.25-4.5a.75.75 0 0 1 .02-1.06Z" clipRule="evenodd" />
          </svg>
        )}
      </span>
    </div>
  )
}
