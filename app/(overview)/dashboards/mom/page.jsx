import { getMoMData } from "@/lib/data/dashboard";
import MoMDashboard from "@/components/mom-dashboard";

export default async function MoMPage({ searchParams }) {
  const sp = await searchParams;
  const data = await getMoMData(sp?.month ?? null);
  return <MoMDashboard data={data} month={sp?.month ?? data?.reportingMonth ?? null} />;
}
