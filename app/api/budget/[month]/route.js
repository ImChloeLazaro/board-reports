import { getBudgetReportByMonth } from "@/lib/data/budget"

export async function GET(_, { params }) {
  const { month } = await params
  if (!month) {
    return Response.json(null)
  }

  const report = await getBudgetReportByMonth(month)
  return Response.json(report)
}
