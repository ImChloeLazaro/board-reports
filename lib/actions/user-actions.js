"use server"

import { revalidatePath } from "next/cache"
import prisma from "@/lib/db"

export async function updateUserAccess(formData) {
  const userId = formData.get("userId")
  const roleId = formData.get("roleId")

  await prisma.user.update({
    where: { id: userId },
    data: {
      roleId: roleId ? Number(roleId) : null,
      status: formData.get("status"),
      source: formData.get("source") || null,
    },
  })

  revalidatePath("/settings/roles")
}

export async function toggleUserBlock(userId, userName, isBlocked) {
  await prisma.user.update({
    where: { id: userId },
    data: { status: isBlocked ? "ACTIVE" : "BLOCKED" },
  })

  revalidatePath("/settings/roles")
}
