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
          { code: { contains: search, mode: "insensitive" } },
          { name: { contains: search, mode: "insensitive" } },
          { type: { contains: search, mode: "insensitive" } },
          { reporting: { contains: search, mode: "insensitive" } },
          { reportCode: { contains: search, mode: "insensitive" } },
        ],
      }
    : {}

  const [total, accounts] = await Promise.all([
    prisma.chartAccount.count({ where }),
    prisma.chartAccount.findMany({
      where,
      orderBy: { code: "asc" },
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
