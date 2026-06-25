import { NextResponse } from "next/server"
import prisma from "@/lib/db"

export const ITEMS_PER_PAGE = 10

export async function GET(request) {
  const { searchParams } = new URL(request.url)
  const page = Math.max(1, Number(searchParams.get("page")) || 1)
  const search = (searchParams.get("search") || "").toLowerCase()

  const where = search
    ? {
        OR: [
          { account: { contains: search, mode: "insensitive" } },
          { accountType: { contains: search, mode: "insensitive" } },
          { presentationGroup: { contains: search, mode: "insensitive" } },
          ...(isNaN(Number(search)) ? [] : [{ accountCode: Number(search) }]),
        ],
      }
    : {}

  const [total, accounts] = await Promise.all([
    prisma.chartAccount.count({ where }),
    prisma.chartAccount.findMany({
      where,
      orderBy: { accountCode: "asc" },
      skip: (page - 1) * ITEMS_PER_PAGE,
      take: ITEMS_PER_PAGE,
    }),
  ])

  return NextResponse.json({
    accounts,
    totalPages: Math.ceil(total / ITEMS_PER_PAGE),
    currentPage: page,
  })
}
