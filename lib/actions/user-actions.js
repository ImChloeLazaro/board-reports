"use server"

import { revalidatePath } from "next/cache"
import prisma from "@/lib/db"
import { auth } from "@/lib/auth"
import { recordAudit, actorFrom, AuditAction } from "@/lib/audit"

export async function updateUserAccess(formData) {
  const session = await auth()
  const userId = formData.get("userId")
  const roleId = formData.get("roleId")
  const status = formData.get("status")
  const source = formData.get("source") || null

  const prior = await prisma.user.findUnique({
    where: { id: userId },
    select: { name: true, email: true, status: true, roleId: true, source: true },
  })

  await prisma.user.update({
    where: { id: userId },
    data: {
      roleId: roleId ? Number(roleId) : null,
      status,
      source,
    },
  })

  recordAudit({
    action: AuditAction.UPDATE,
    entityType: "User",
    entityId: userId,
    summary: `Updated access for ${prior?.name || prior?.email || userId}`,
    changes: {
      status: { from: prior?.status ?? null, to: status },
      roleId: { from: prior?.roleId ?? null, to: roleId ? Number(roleId) : null },
      source: { from: prior?.source ?? null, to: source },
    },
    actor: actorFrom(session?.user),
  })

  revalidatePath("/settings/roles")
}

export async function toggleUserBlock(userId, userName, isBlocked) {
  const session = await auth()
  const to = isBlocked ? "ACTIVE" : "BLOCKED"

  await prisma.user.update({
    where: { id: userId },
    data: { status: to },
  })

  recordAudit({
    action: AuditAction.STATUS_CHANGE,
    entityType: "User",
    entityId: userId,
    summary: `${to === "BLOCKED" ? "Blocked" : "Unblocked"} ${userName || userId}`,
    changes: { status: { from: isBlocked ? "BLOCKED" : "ACTIVE", to } },
    actor: actorFrom(session?.user),
  })

  revalidatePath("/settings/roles")
}
