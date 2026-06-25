"use client";

import { useQuery } from "@tanstack/react-query";

export function useYoYData(month) {
  return useQuery({
    queryKey: ["yoy-dashboard", month],
    queryFn: async () => {
      const params = new URLSearchParams()
      if (month) params.set("month", month)
      const res = await fetch(`/api/dashboard/yoy?${params}`)
      if (!res.ok) throw new Error("Failed to fetch dashboard data")
      return res.json()
    },
  })
}
