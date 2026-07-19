import { getYoYData } from "@/lib/data/dashboard";
import YoYClassicDashboard from "@/components/yoy-classic-dashboard";

export default async function YoYClassicPage({ searchParams }) {
  const sp = await searchParams;
  const data = await getYoYData(sp?.month ?? null);
  return <YoYClassicDashboard data={data} month={sp?.month ?? data?.reportingMonth ?? null} />;
}
