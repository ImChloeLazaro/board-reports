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
