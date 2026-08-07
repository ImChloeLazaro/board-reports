import "server-only"

import { auth } from "@/lib/auth"
import prisma from "@/lib/db"

// The current user's role name (from the DB), or null if not signed in.
export async function getCurrentRoleName() {
  const session = await auth()
  if (!session?.user?.id) return null
  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { role: { select: { name: true } } },
  })
  return user?.role?.name ?? null
}

// The "admin" role has full system access (see Role seed).
export async function isAdmin() {
  return (await getCurrentRoleName()) === "admin"
}
