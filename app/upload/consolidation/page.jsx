import { auth } from "@/lib/auth"
import { redirect } from "next/navigation"
import prisma from "@/lib/db"
import { ConsolidationCheck } from "@/components/consolidation-check"

export const metadata = {
  title: "Consolidation Check",
}

export default async function ConsolidationCheckPage() {
  const session = await auth()
  if (!session) redirect("/sign-in")

  const userWithRole = await prisma.user.findUnique({
    where: { id: session.user.id },
    include: { role: true },
  })
  const roleName = userWithRole?.role?.name ?? null
  const canRun = roleName && !["principal", "read-only"].includes(roleName)

  return <ConsolidationCheck canRun={canRun} />
}
