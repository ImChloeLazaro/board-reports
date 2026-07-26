import { getSubscriptions } from "@/lib/data/subscriptions";
import SubscriptionsDashboard from "@/components/subscriptions-dashboard";

export default async function SubscriptionsPage({ searchParams }) {
  const sp = await searchParams;
  const data = await getSubscriptions(sp?.month ?? null);
  return <SubscriptionsDashboard data={data} month={sp?.month ?? data?.reportingMonth ?? null} />;
}
