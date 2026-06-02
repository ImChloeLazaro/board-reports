import { auth } from "@/lib/auth"
import { redirect } from "next/navigation"
import ARSignoff from "@/components/ar-signoff"

export default async function ARUploadPage() {
  const session = await auth()
  if (!session) redirect("/sign-in")

  return <ARSignoff userName={session.user?.name || "User"} />
}
