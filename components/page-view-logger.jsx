"use client"

import { useEffect, useRef } from "react"
import { usePathname } from "next/navigation"

import { logPageView } from "@/lib/actions/page-view"

// Logs a VIEW audit entry on every navigation. Placed once in the layout — the
// effect re-runs on pathname change (client-side navigations included). Fires
// after render, so it never delays the page; the server action defers the write.
export function PageViewLogger() {
  const pathname = usePathname()
  const last = useRef(null)

  useEffect(() => {
    if (!pathname || last.current === pathname) return
    last.current = pathname
    logPageView(pathname)
  }, [pathname])

  return null
}
