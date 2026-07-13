import { getPLPerPrincipal, getLatestPLReportingMonth } from "@/lib/data/pl-per-principal"
import ProfitLoss from "@/components/profit-loss"

export default async function ProfitLossPerPrincipalPage({ searchParams }) {
  const sp = await searchParams
  const month = sp?.month ?? (await getLatestPLReportingMonth())

  const data = month ? await getPLPerPrincipal(month) : null

  return <ProfitLoss data={data} month={month} />
}
