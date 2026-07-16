import { redirect } from "next/navigation"
import {
  getPLPerPrincipal,
  getLatestPLReportingMonth,
  getTradingIncomeClientBreakdown,
} from "@/lib/data/pl-per-principal"
import ProfitLoss from "@/components/profit-loss"

export default async function ProfitLossPerPrincipalPage({ searchParams }) {
  const sp = await searchParams

  // Canonicalize the URL to the resolved month so the month selector (which
  // reads ?month) matches the month the dashboard actually renders.
  if (!sp?.month) {
    const latest = await getLatestPLReportingMonth()
    if (latest) redirect(`/dashboards/principal-analysis/profit-loss?month=${latest}`)
  }

  const month = sp?.month ?? null
  const [data, clientBreakdown] = month
    ? await Promise.all([getPLPerPrincipal(month), getTradingIncomeClientBreakdown(month)])
    : [null, {}]

  return <ProfitLoss data={data} month={month} clientBreakdown={clientBreakdown} />
}
