import { getYoYData } from "@/lib/data/dashboard";
import YoYDashboard from "@/components/yoy-dashboard";

export default async function YoYPage({ searchParams }) {
  const sp = await searchParams;
  const data = await getYoYData(sp?.month ?? null);
  return <YoYDashboard data={data} month={sp?.month ?? data?.reportingMonth ?? null} />;
}
