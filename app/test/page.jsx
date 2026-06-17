import { auth } from "@/lib/auth"
import { redirect } from "next/navigation"
import ARUploadForm from "./ar-upload-form"

export default async function TestARPage() {
  const session = await auth()
  if (!session) redirect("/sign-in")

  console.log("[TestARPage] Active user session:", { id: session.user.id, name: session.user.name, email: session.user.email })

  return <ARUploadForm user={session.user} />
}
