import { getYTDData } from "@/lib/data/dashboard";
import YTDDashboard from "@/components/ytd-dashboard";

export default async function YTDPage({ searchParams }) {
  const sp = await searchParams;
  const data = await getYTDData(sp?.month ?? null);
  return <YTDDashboard data={data} month={sp?.month ?? data?.reportingMonth ?? null} />;
}
