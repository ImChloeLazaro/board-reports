"use client"

import { useCallback } from "react"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { SearchIcon, XCircle } from "lucide-react"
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

  const searchValue = searchParams?.get("search") ?? ""

  function handleClear() {
    const params = new URLSearchParams(searchParams)
    params.delete("search")
    router.push(`${pathname}?${params.toString()}`)
  }

  return (
    <div className="relative">
      <SearchIcon className="absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
      <Input
        key={searchValue}
        defaultValue={searchValue}
        placeholder={placeholder}
        onKeyDown={handleKeyDown}
        className="pl-8 pr-8"
      />
      {searchValue && (
        <button
          type="button"
          onClick={handleClear}
          className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground cursor-pointer"
        >
          <XCircle className="size-4" />
        </button>
      )}
    </div>
  )
}
