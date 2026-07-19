import {
  getPLPerPrincipal,
  getLatestPLReportingMonth,
  getTradingIncomeClientBreakdown,
} from "@/lib/data/pl-per-principal"
import ProfitLoss from "@/components/profit-loss"

export default async function ProfitLossPerPrincipalPage({ searchParams }) {
  const sp = await searchParams
  const month = sp?.month ?? (await getLatestPLReportingMonth())
  const [data, clientBreakdown] = month
    ? await Promise.all([getPLPerPrincipal(month), getTradingIncomeClientBreakdown(month)])
    : [null, {}]

  return <ProfitLoss data={data} month={month} clientBreakdown={clientBreakdown} />
}
