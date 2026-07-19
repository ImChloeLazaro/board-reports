import { getRevenueHours, getLatestRevenueHoursMonth } from "@/lib/data/revenue-hours";
import RevenueHoursDashboard from "@/components/revenue-hours-dashboard";

export default async function RevenueHoursPage({ searchParams }) {
  const sp = await searchParams;
  const month = sp?.month ?? (await getLatestRevenueHoursMonth());
  const data = month ? await getRevenueHours(month) : null;
  return <RevenueHoursDashboard data={data} month={month} />;
}
