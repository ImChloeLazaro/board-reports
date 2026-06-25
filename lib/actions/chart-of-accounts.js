"use server"

import { revalidatePath } from "next/cache"
import prisma from "@/lib/db"

export async function createChartAccount(formData) {
  const accountCode = formData.get("accountCode")
  const account = formData.get("account")
  const accountType = formData.get("accountType")
  const presentationGroup = formData.get("presentationGroup")

  await prisma.chartAccount.create({
    data: {
      accountCode: parseInt(accountCode, 10),
      account,
      accountType,
      presentationGroup,
    },
  })

  revalidatePath("/settings/chart-of-accounts")
}

export async function updateChartAccount(formData) {
  const id = parseInt(formData.get("id"), 10)
  const accountCode = formData.get("accountCode")
  const account = formData.get("account")
  const accountType = formData.get("accountType")
  const presentationGroup = formData.get("presentationGroup")

  await prisma.chartAccount.update({
    where: { id },
    data: {
      accountCode: parseInt(accountCode, 10),
      account,
      accountType,
      presentationGroup,
    },
  })

  revalidatePath("/settings/chart-of-accounts")
}

export async function deleteChartAccount(id) {
  await prisma.chartAccount.delete({
    where: { id },
  })

  revalidatePath("/settings/chart-of-accounts")
}

export async function bulkDeleteChartAccounts(ids) {
  if (!ids?.length) throw new Error("No accounts specified")

  await prisma.chartAccount.deleteMany({
    where: { id: { in: ids } },
  })

  revalidatePath("/settings/chart-of-accounts")

  return { deletedCount: ids.length }
}

export async function bulkCreateChartAccounts(accounts) {
  if (!accounts?.length) throw new Error("No accounts to import")

  await prisma.chartAccount.createMany({
    data: accounts.map((a) => ({
      accountCode: a.accountCode,
      account: a.account,
      accountType: a.accountType,
      presentationGroup: a.presentationGroup,
    })),
    skipDuplicates: true,
  })

  revalidatePath("/settings/chart-of-accounts")

  return { count: accounts.length }
}
