import { redirect } from "next/navigation";
import { QueryClient, HydrationBoundary, dehydrate } from "@tanstack/react-query";
import { getCurrentRoleName } from "@/lib/auth-role";
import { getAuditLogs, getAuditFacets } from "@/lib/data/audit-logs";
import AuditLogView from "@/components/audit-log-view";

export const metadata = { title: "Audit Logs" };

export default async function AuditLogsPage({ searchParams }) {
  // Admin-only.
  const roleName = await getCurrentRoleName();
  if (roleName !== "admin") redirect("/dashboard");

  const sp = await searchParams;
  const params = {
    page: Number(sp?.page) || 1,
    search: sp?.search || null,
    action: sp?.action || null,
    entityType: sp?.entity || null,
  };

  // Prefetch the current query + facets so the client renders hydrated data
  // with no fetch waterfall. Query keys must match AuditLogView exactly.
  const queryClient = new QueryClient();
  await Promise.all([
    queryClient.prefetchQuery({
      queryKey: ["audit-logs", params],
      queryFn: () => getAuditLogs(params),
    }),
    queryClient.prefetchQuery({
      queryKey: ["audit-facets"],
      queryFn: () => getAuditFacets(),
    }),
  ]);

  return (
    <div className="h-svh space-y-4 overflow-y-auto p-4 pb-24 text-xs">
      <div className="mx-auto max-w-7xl space-y-4">
        <header>
          <h1 className="text-lg font-bold text-indigo-900">Audit Logs</h1>
          <p className="text-sm text-slate-500">
            Every upload, edit, status change and deletion across the system — who, what, and when.
          </p>
        </header>

        <HydrationBoundary state={dehydrate(queryClient)}>
          <AuditLogView />
        </HydrationBoundary>
      </div>
    </div>
  );
}
