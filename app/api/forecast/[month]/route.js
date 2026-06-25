import { getForecastReportByMonth } from "@/lib/data/forecast"

export async function GET(_, { params }) {
  const { month } = await params
  if (!month) {
    return Response.json(null)
  }

  const report = await getForecastReportByMonth(month)
  return Response.json(report)
}
