"use client"

import { useCallback } from "react"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { SearchIcon } from "lucide-react"
import { Input } from "@/components/ui/input"

export function Search({ placeholder = "Search..." }) {
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()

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

  function handleKeyDown(e) {
    if (e.key === "Enter") {
      const value = e.target.value.trim()
      router.push(`${pathname}?${createQueryString("search", value)}`)
    }
  }

  return (
    <div className="relative">
      <SearchIcon className="absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
      <Input
        key={searchParams?.get("search") ?? ""}
        defaultValue={searchParams?.get("search") ?? ""}
        placeholder={placeholder}
        onKeyDown={handleKeyDown}
        className="pl-8"
      />
    </div>
  )
}
