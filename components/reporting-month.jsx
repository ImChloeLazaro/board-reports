"use client"

import { useCallback, useMemo } from "react"
import { usePathname, useRouter, useSearchParams } from "next/navigation"

const LABELS = [
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
]

function fiscalYearMonths() {
  const now = new Date()
  const year = now.getMonth() >= 6 ? now.getFullYear() : now.getFullYear() - 1
  return LABELS.map((label, i) => {
    const m = i < 6 ? i + 7 : i - 6
    const y = i < 6 ? year : year + 1
    const value = `${y}-${String(m).padStart(2, "0")}`
    return { value, label: `${label} ${y}` }
  })
}

function defaultMonth() {
  const now = new Date()
  const y = now.getFullYear()
  const m = String(now.getMonth() + 1).padStart(2, "0")
  return `${y}-${m}`
}

export function ReportingMonth() {
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()

  const months = useMemo(() => fiscalYearMonths(), [])
  const current = searchParams?.get("month") ?? defaultMonth()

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

  function handleChange(e) {
    const value = e.target.value
    router.push(`${pathname}?${createQueryString("month", value)}`)
  }

  return (
    <select
      value={current}
      onChange={handleChange}
      className="border rounded px-2 py-1 text-sm bg-white"
    >
      {months.map((m) => (
        <option key={m.value} value={m.value}>
          {m.label}
        </option>
      ))}
    </select>
  )
}
