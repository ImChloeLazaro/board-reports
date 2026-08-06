import { auth } from "@/lib/auth"
import { redirect } from "next/navigation"
import prisma from "@/lib/db"
import RevenueHoursUpload from "@/components/revenue-hours-upload"
import { isRevenueApiEnabled } from "@/lib/data/revenue-hours-api"

export const metadata = {
  title: "Revenue & Hours Upload",
}

export default async function RevenueHoursUploadPage() {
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
      <RevenueHoursUpload canUpload={canUpload} apiEnabled={isRevenueApiEnabled()} />
    </div>
  )
}
