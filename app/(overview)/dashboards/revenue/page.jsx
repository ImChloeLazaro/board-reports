import { getMoMData } from "@/lib/data/dashboard";
import RevenueDashboard from "@/components/revenue-dashboard";

export default async function RevenuePage({ searchParams }) {
  const sp = await searchParams;
  const data = await getMoMData(sp?.month ?? null);
  return <RevenueDashboard data={data} month={sp?.month ?? data?.reportingMonth ?? null} />;
}
