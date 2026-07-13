"use server"

import prisma from "@/lib/db"
import { auth } from "@/lib/auth"
import { parseExcelFile } from "@/lib/upload-sheet"
import { PRINCIPALS } from "@/lib/config/principals"
import { reconcile } from "@/lib/reconcile"

const CODES = Object.keys(PRINCIPALS)
const REPORT_TYPES = ["PROFIT_LOSS", "BUDGET", "FORECAST"]

// Reduce reports (ordered oldest → newest) to the latest per principal code.
function latestPerPrincipal(reports) {
  const map = new Map()
  for (const r of reports) {
    const code = (r.reportBy || "").trim()
    if (!code || !CODES.includes(code)) continue
    map.set(code, r) // later entries win → latest by createdAt
  }
  return map
}

// Convert a stored report to the parsed-item shape the reconciler expects.
// `source` (the principal code) is carried so discrepancies can be traced back
// to the report they came from.
function reportToItems(report, source) {
  return report.rows.map((row) => ({
    accountName: row.rowName,
    category: row.category,
    source,
    monthlyValues: row.values.map((v) => ({
      period: v.columnName,
      amount: Number(v.amount),
    })),
  }))
}

// Upload a consolidated file and reconcile it against the system consolidation
// (sum of the latest report per principal) for the same report type. Nothing is
// persisted — the result is returned for display only.
export async function reconcileConsolidation(formData, reportType) {
  const session = await auth()
  if (!session?.user?.id) return { error: "Not authenticated" }

  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { role: { select: { name: true } } },
  })
  const roleName = user?.role?.name
  if (!roleName || roleName === "principal" || roleName === "read-only") {
    return { error: "You do not have permission to run reconciliation" }
  }

  if (!REPORT_TYPES.includes(reportType)) return { error: "Invalid report type" }

  const file = formData.get("file")
  if (!file || typeof file.arrayBuffer !== "function" || file.size === 0) {
    return { error: "No file provided." }
  }

  let uploadedItems
  let fileName
  try {
    const { payload } = await parseExcelFile(file, { reportType })
    fileName = payload.fileName
    uploadedItems = payload.items.map((it) => ({ ...it, source: "upload" }))
  } catch (err) {
    return { error: err?.message || "Failed to parse the consolidated file." }
  }

  // System consolidation = sum of the latest report per principal.
  const reports = await prisma.report.findMany({
    where: { type: reportType, reportBy: { in: CODES } },
    include: { rows: { include: { values: true } } },
    orderBy: { createdAt: "asc" },
  })
  const byPrincipal = latestPerPrincipal(reports)
  const systemItems = [...byPrincipal.entries()].flatMap(([code, report]) =>
    reportToItems(report, code)
  )

  // Union of month columns present on either side, sorted chronologically.
  const monthSet = new Set()
  for (const it of [...uploadedItems, ...systemItems]) {
    for (const mv of it.monthlyValues || []) monthSet.add(mv.period)
  }
  const months = [...monthSet].sort()

  const result = reconcile(uploadedItems, systemItems, months)

  return {
    data: {
      reportType,
      fileName,
      months,
      principalsUsed: [...byPrincipal.keys()],
      missingPrincipals: CODES.filter((c) => !byPrincipal.has(c)),
      ...result,
    },
  }
}
