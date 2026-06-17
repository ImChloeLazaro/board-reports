import { auth } from "@/lib/auth"
import { redirect } from "next/navigation"
import { QueryClient, HydrationBoundary, dehydrate } from "@tanstack/react-query"
import { getReportByMonth } from "@/lib/data/ar"
import ARSignoff from "@/components/ar-signoff"
import prisma from "@/lib/db"

export default async function ARUploadPage({ searchParams }) {
  const session = await auth()
  if (!session) redirect("/sign-in")

  const sp = await searchParams
  const month = sp?.month ?? null

  const userWithRole = await prisma.user.findUnique({
    where: { id: session.user.id },
    include: { role: true },
  })

  const roleName = userWithRole?.role?.name ?? null

  const queryClient = new QueryClient()

  if (month) {
    await queryClient.prefetchQuery({
      queryKey: ["ar-report", month],
      queryFn: () => getReportByMonth(month),
    })
  }

  return (
    <HydrationBoundary state={dehydrate(queryClient)}>
      <ARSignoff user={{ ...session.user, roleName }} />
    </HydrationBoundary>
  )
}
