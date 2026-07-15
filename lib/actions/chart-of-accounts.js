"use server"

import { revalidatePath } from "next/cache"
import prisma from "@/lib/db"

// Coerce a form/import value to boolean (checkbox "on"/"true"/"yes"/1 → true).
function toBool(v) {
  const s = String(v ?? "").trim().toLowerCase()
  return s === "true" || s === "on" || s === "yes" || s === "1"
}

// Parse a balance to a number or null (blank → null).
function toBalance(v) {
  const s = String(v ?? "").replace(/[,$]/g, "").trim()
  if (s === "") return null
  const n = Number(s)
  return Number.isNaN(n) ? null : n
}

// Map form fields → ChartAccount data.
function fromForm(formData) {
  return {
    code: String(formData.get("code") ?? "").trim(),
    reportCode: String(formData.get("reportCode") ?? "").trim() || null,
    name: String(formData.get("name") ?? "").trim(),
    reporting: String(formData.get("reporting") ?? "").trim() || null,
    type: String(formData.get("type") ?? "").trim(),
    taxCode: String(formData.get("taxCode") ?? "").trim() || null,
    description: String(formData.get("description") ?? "").trim() || null,
    dashboard: toBool(formData.get("dashboard")),
    expenseClaims: toBool(formData.get("expenseClaims")),
    enablePayments: toBool(formData.get("enablePayments")),
    balance: toBalance(formData.get("balance")),
  }
}

export async function createChartAccount(formData) {
  const data = fromForm(formData)
  if (!data.code) throw new Error("Code is required")
  if (!data.name) throw new Error("Name is required")
  if (!data.type) throw new Error("Type is required")

  await prisma.chartAccount.create({ data })
  revalidatePath("/settings/chart-of-accounts")
}

export async function updateChartAccount(formData) {
  const id = parseInt(formData.get("id"), 10)
  const data = fromForm(formData)
  if (!data.code) throw new Error("Code is required")
  if (!data.name) throw new Error("Name is required")
  if (!data.type) throw new Error("Type is required")

  await prisma.chartAccount.update({ where: { id }, data })
  revalidatePath("/settings/chart-of-accounts")
}

export async function deleteChartAccount(id) {
  await prisma.chartAccount.delete({ where: { id } })
  revalidatePath("/settings/chart-of-accounts")
}

export async function bulkDeleteChartAccounts(ids) {
  if (!ids?.length) throw new Error("No accounts specified")
  await prisma.chartAccount.deleteMany({ where: { id: { in: ids } } })
  revalidatePath("/settings/chart-of-accounts")
  return { deletedCount: ids.length }
}

export async function bulkCreateChartAccounts(accounts) {
  if (!accounts?.length) throw new Error("No accounts to import")

  await prisma.chartAccount.createMany({
    data: accounts.map((a) => ({
      code: String(a.code ?? "").trim(),
      reportCode: a.reportCode || null,
      name: String(a.name ?? "").trim(),
      reporting: a.reporting || null,
      type: String(a.type ?? "").trim(),
      taxCode: a.taxCode || null,
      description: a.description || null,
      dashboard: Boolean(a.dashboard),
      expenseClaims: Boolean(a.expenseClaims),
      enablePayments: Boolean(a.enablePayments),
      balance: a.balance ?? null,
    })),
    skipDuplicates: true,
  })

  revalidatePath("/settings/chart-of-accounts")
  return { count: accounts.length }
}
