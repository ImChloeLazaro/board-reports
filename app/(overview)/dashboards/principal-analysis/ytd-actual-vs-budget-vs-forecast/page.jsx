import {
  getYTDActualVsBudgetVsForecast,
  getLatestYTDReportingMonth,
} from "@/lib/data/ytd-actual-vs-budget-vs-forecast"
import YTDActualVsBudgetVsForecast from "@/components/ytd-actual-vs-budget-vs-forecast"

export default async function YTDActualVsBudgetVsForecastPage({ searchParams }) {
  const sp = await searchParams
  const month = sp?.month ?? (await getLatestYTDReportingMonth())

  const data = month ? await getYTDActualVsBudgetVsForecast(month) : null

  return <YTDActualVsBudgetVsForecast data={data} month={month} />
}
