import { auth } from "@/lib/auth"
import { redirect } from "next/navigation"
import PLSignoff from "@/components/pl-signoff"

export default async function PLUploadPage() {
  const session = await auth()
  if (!session) redirect("/sign-in")

  return <PLSignoff userName={session.user?.name || "User"} />
}
