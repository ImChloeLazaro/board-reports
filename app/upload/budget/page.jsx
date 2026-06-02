import { auth } from "@/lib/auth"
import { redirect } from "next/navigation"
import BudgetSignoff from "@/components/budget-signoff"

export default async function BudgetUploadPage() {
  const session = await auth()
  if (!session) redirect("/sign-in")

  return <BudgetSignoff userName={session.user?.name || "User"} />
}
