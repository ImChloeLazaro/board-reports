"use server"

import prisma from "@/lib/db"
import { auth } from "@/lib/auth"

async function assertCanEdit() {
  const session = await auth()
  if (!session?.user?.id) throw new Error("Not authenticated")
  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    include: { role: true },
  })
  const roleName = user?.role?.name
  if (!roleName || roleName === "principal" || roleName === "read-only") {
    throw new Error("You do not have permission to upload subscriptions")
  }
}

// Import parsed subscription rows (one per line × month), replacing existing
// rows for the same month(s) so re-uploading a fiscal year is idempotent.
export async function replaceSubscriptions(rows) {
  await assertCanEdit()
  if (!rows?.length) throw new Error("No rows to import")

  const data = rows
    .filter((r) => r.month && r.vendor && r.area)
    .map((r) => ({
      fiscalYear: r.fiscalYear ? String(r.fiscalYear).trim() : null,
      area: String(r.area).trim(),
      vendor: String(r.vendor).trim(),
      description: r.description ? String(r.description).trim() : null,
      frequency: r.frequency ? String(r.frequency).trim() : null,
      currency: r.currency ? String(r.currency).trim() : null,
      plClassification: r.plClassification ? String(r.plClassification).trim() : null,
      month: r.month,
      amount: Number(r.amount) || 0,
    }))

  if (!data.length) throw new Error("No valid subscription rows found")

  const months = [...new Set(data.map((r) => r.month))]
  await prisma.$transaction([
    prisma.subscription.deleteMany({ where: { month: { in: months } } }),
    prisma.subscription.createMany({ data }),
  ])

  return { count: data.length, months }
}
