"use client"

import { useCallback } from "react"
import { usePathname, useRouter, useSearchParams } from "next/navigation"

const selectClass =
  "rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-sm shadow-sm transition-colors hover:border-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"

// Action + entity dropdown filters for the audit log. Writes ?action= / ?entity=
// and resets ?page= so filtering always starts on page 1.
export function AuditFilters({ actions = [], entities = [] }) {
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()

  const setParam = useCallback(
    (name, value) => {
      const params = new URLSearchParams(searchParams)
      if (value) params.set(name, value)
      else params.delete(name)
      params.delete("page")
      router.push(`${pathname}?${params.toString()}`)
    },
    [router, pathname, searchParams],
  )

  const action = searchParams.get("action") ?? ""
  const entity = searchParams.get("entity") ?? ""

  return (
    <div className="flex flex-wrap gap-2">
      <select value={action} onChange={(e) => setParam("action", e.target.value)} className={selectClass} aria-label="Filter by action">
        <option value="">All actions</option>
        {actions.map((a) => (
          <option key={a} value={a}>{a.replace("_", " ")}</option>
        ))}
      </select>
      <select value={entity} onChange={(e) => setParam("entity", e.target.value)} className={selectClass} aria-label="Filter by entity">
        <option value="">All entities</option>
        {entities.map((e) => (
          <option key={e} value={e}>{e}</option>
        ))}
      </select>
    </div>
  )
}
