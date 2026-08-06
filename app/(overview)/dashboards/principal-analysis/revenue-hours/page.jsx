import { getRevenueHours, getLatestRevenueHoursMonth } from "@/lib/data/revenue-hours";
import { getRevenueHoursFromApi, isRevenueApiEnabled } from "@/lib/data/revenue-hours-api";
import RevenueHoursDashboard from "@/components/revenue-hours-dashboard";

export default async function RevenueHoursPage({ searchParams }) {
  const sp = await searchParams;
  const month = sp?.month ?? null;

  // Prefer the live Revenue API when configured; fall back to the uploaded
  // Revenue & Hours data in the database if it's unavailable.
  let data = isRevenueApiEnabled() ? await getRevenueHoursFromApi(month) : null;
  let resolvedMonth = data?.reportingMonth ?? null;

  if (!data) {
    resolvedMonth = month ?? (await getLatestRevenueHoursMonth());
    data = resolvedMonth ? await getRevenueHours(resolvedMonth) : null;
  }

  return <RevenueHoursDashboard data={data} month={resolvedMonth} />;
}
