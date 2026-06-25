import { NextResponse } from "next/server"
import { getReportByMonth } from "@/lib/data/ar"

export async function GET(_, { params }) {
  const { month } = await params
  if (!month) {
    return NextResponse.json({ error: "month is required" }, { status: 400 })
  }

  try {
    const report = await getReportByMonth(month)
    return NextResponse.json(report ?? null)
  } catch (err) {
    console.error("[API] GET /ar/[month] error:", err)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
