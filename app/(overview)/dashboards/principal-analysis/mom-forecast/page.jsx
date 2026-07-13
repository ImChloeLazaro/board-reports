import { getMoMForecast, getLatestMoMReportingMonth } from "@/lib/data/mom-forecast"
import MoMForecast from "@/components/mom-forecast"

export default async function MoMForecastPage({ searchParams }) {
  const sp = await searchParams
  const month = sp?.month ?? (await getLatestMoMReportingMonth())

  const data = month ? await getMoMForecast(month) : null

  return <MoMForecast data={data} month={month} />
}
