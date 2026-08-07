"use server"

import { getCurrentRoleName } from "@/lib/auth-role"
import { getAuditLogs, getAuditFacets } from "@/lib/data/audit-logs"

// Client-callable, admin-gated wrappers around the audit-log queries. Used as
// the React Query queryFn so pagination/filter changes refetch without a full
// server navigation. The page prefetches the same query keys for hydration.
async function assertAdmin() {
  if ((await getCurrentRoleName()) !== "admin") throw new Error("Forbidden")
}

export async function fetchAuditLogs(params) {
  await assertAdmin()
  return getAuditLogs(params ?? {})
}

export async function fetchAuditFacets() {
  await assertAdmin()
  return getAuditFacets()
}
