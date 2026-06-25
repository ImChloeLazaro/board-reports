import { auth } from "@/lib/auth"
import { redirect } from "next/navigation"
import { QueryClient, HydrationBoundary, dehydrate } from "@tanstack/react-query"
import { getForecastReportByMonth } from "@/lib/data/forecast"
import ForecastSignoff from "@/components/forecast-signoff"
import prisma from "@/lib/db"

export default async function ForecastUploadPage({ searchParams }) {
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
      queryKey: ["forecast-report", month],
      queryFn: () => getForecastReportByMonth(month),
    })
  }

  return (
    <HydrationBoundary state={dehydrate(queryClient)}>
      <ForecastSignoff user={{ ...session.user, roleName }} />
    </HydrationBoundary>
  )
}
