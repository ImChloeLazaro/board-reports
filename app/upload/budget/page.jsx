import { auth } from "@/lib/auth"
import { redirect } from "next/navigation"
import BudgetSignoff from "@/components/budget-signoff"

export default async function BudgetUploadPage({ searchParams }) {
  const session = await auth()
  if (!session) redirect("/sign-in")

  const sp = await searchParams
  const month = sp?.month ?? null

  return <BudgetSignoff userName={session.user?.name || "User"} />
}
