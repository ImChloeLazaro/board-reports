import { auth } from "@/lib/auth"
import { redirect } from "next/navigation"
import prisma from "@/lib/db"
import SubscriptionsUpload from "@/components/subscriptions-upload"

export const metadata = {
  title: "Subscriptions Upload",
}

export default async function SubscriptionsUploadPage() {
  const session = await auth()
  if (!session) redirect("/sign-in")

  const userWithRole = await prisma.user.findUnique({
    where: { id: session.user.id },
    include: { role: true },
  })
  const roleName = userWithRole?.role?.name ?? null
  const canUpload = roleName && !["principal", "read-only"].includes(roleName)

  return (
    <div className="p-6">
      <SubscriptionsUpload canUpload={canUpload} />
    </div>
  )
}
