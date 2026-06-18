import { NextResponse } from "next/server"
import { getPLReportByMonth } from "@/lib/data/pl"

export async function GET(_, { params }) {
  const { month } = await params
  if (!month) {
    return NextResponse.json({ error: "month is required" }, { status: 400 })
  }

  try {
    const report = await getPLReportByMonth(month)
    return NextResponse.json(report ?? null)
  } catch (err) {
    console.error("[API] GET /pl/[month] error:", err)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
