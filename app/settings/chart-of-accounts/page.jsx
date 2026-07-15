import { QueryClient, dehydrate, HydrationBoundary } from "@tanstack/react-query"
import { auth } from "@/lib/auth"
import { redirect } from "next/navigation"
import Link from "next/link"
import prisma from "@/lib/db"
import COAView from "@/components/coa-view"
import {
  Breadcrumb,
  BreadcrumbList,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb"

const ITEMS_PER_PAGE = 10

export default async function ChartOfAccountsPage({ searchParams }) {
  const session = await auth()
  if (!session) redirect("/sign-in")

  const { page, search } = await searchParams
  const currentPage = Math.max(1, Number(page) || 1)
  const query = (search || "").toLowerCase()

  const queryClient = new QueryClient()

  await queryClient.prefetchQuery({
    queryKey: ["chart-accounts", query, currentPage],
    queryFn: async () => {
      const where = query
        ? {
            OR: [
              { code: { contains: query, mode: "insensitive" } },
              { name: { contains: query, mode: "insensitive" } },
              { type: { contains: query, mode: "insensitive" } },
              { reporting: { contains: query, mode: "insensitive" } },
              { reportCode: { contains: query, mode: "insensitive" } },
            ],
          }
        : {}

      const [total, accounts] = await Promise.all([
        prisma.chartAccount.count({ where }),
        prisma.chartAccount.findMany({
          where,
          orderBy: { code: "asc" },
          skip: (currentPage - 1) * ITEMS_PER_PAGE,
          take: ITEMS_PER_PAGE,
        }),
      ])

      return {
        accounts: JSON.parse(JSON.stringify(accounts)),
        totalPages: Math.ceil(total / ITEMS_PER_PAGE),
        currentPage,
      }
    },
  })

  return (
    <div className="flex h-full flex-col gap-6 overflow-y-auto p-6">
      <Breadcrumb>
        <BreadcrumbList>
          <BreadcrumbItem>
            <BreadcrumbLink asChild>
              <Link href="/">Home</Link>
            </BreadcrumbLink>
          </BreadcrumbItem>
          <BreadcrumbSeparator />
          <BreadcrumbItem>
            <BreadcrumbLink asChild>
              <Link href="/settings">Settings</Link>
            </BreadcrumbLink>
          </BreadcrumbItem>
          <BreadcrumbSeparator />
          <BreadcrumbItem>
            <BreadcrumbPage>Chart of Accounts</BreadcrumbPage>
          </BreadcrumbItem>
        </BreadcrumbList>
      </Breadcrumb>

      <div>
        <p className="text-xs font-semibold uppercase tracking-widest text-gray-400">Master Data</p>
        <h1 className="text-2xl font-semibold text-gray-900">Chart of Accounts</h1>
        <p className="mt-1 text-sm text-gray-500">Chart of Accounts - Aretex Pty Ltd</p>
      </div>

      <HydrationBoundary state={dehydrate(queryClient)}>
        <COAView />
      </HydrationBoundary>
    </div>
  )
}
