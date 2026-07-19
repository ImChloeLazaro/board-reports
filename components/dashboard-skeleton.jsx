import { Skeleton } from "@/components/ui/skeleton";

// Generic loading placeholder for the board-pack dashboards (hero + KPI cards +
// charts + table). Shared by each dashboard route's loading.jsx.
export default function DashboardSkeleton() {
  return (
    <div className="h-svh space-y-4 overflow-y-auto p-4 pb-24">
      <div className="mx-auto max-w-7xl space-y-4">
        {/* Hero */}
        <div className="grid gap-3 lg:grid-cols-[2fr_1fr]">
          <div className="space-y-3 rounded-lg bg-linear-to-r from-indigo-950 to-blue-800 p-4">
            <Skeleton className="h-3 w-28 bg-white/20" />
            <Skeleton className="h-7 w-44 bg-white/25" />
            <Skeleton className="h-4 w-24 rounded-full bg-white/20" />
            <div className="flex gap-6 pt-1">
              {Array.from({ length: 3 }).map((_, i) => (
                <div key={i} className="space-y-1">
                  <Skeleton className="h-2.5 w-16 bg-white/20" />
                  <Skeleton className="h-3.5 w-20 bg-white/25" />
                </div>
              ))}
            </div>
          </div>
          <div className="rounded-xl border bg-white p-4">
            <Skeleton className="h-32 w-full" />
          </div>
        </div>

        {/* KPI cards */}
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="space-y-2 rounded-xl border bg-white p-4">
              <Skeleton className="h-2.5 w-24" />
              <Skeleton className="h-5 w-28" />
            </div>
          ))}
        </div>

        {/* Charts */}
        <div className="grid gap-4 lg:grid-cols-2">
          {Array.from({ length: 2 }).map((_, i) => (
            <div key={i} className="space-y-3 rounded-xl border bg-white p-4">
              <Skeleton className="h-3 w-40" />
              <Skeleton className="h-52 w-full" />
            </div>
          ))}
        </div>

        {/* Table */}
        <div className="space-y-2 rounded-xl border bg-white p-3">
          <Skeleton className="mb-2 h-4 w-56" />
          {Array.from({ length: 8 }).map((_, i) => (
            <Skeleton key={i} className="h-6 w-full" />
          ))}
        </div>
      </div>
    </div>
  );
}
