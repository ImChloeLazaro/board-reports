import { Skeleton } from "@/components/ui/skeleton"

export default function ForecastLoading() {
  return (
    <div className="flex h-full flex-col gap-4 overflow-y-auto p-6">
      <div className="flex items-center justify-between shrink-0">
        <div className="flex items-center gap-2">
          <Skeleton className="h-4 w-12" />
          <Skeleton className="h-4 w-4" />
          <Skeleton className="h-4 w-16" />
          <Skeleton className="h-4 w-4" />
          <Skeleton className="h-4 w-28" />
        </div>
        <Skeleton className="h-9 w-32 rounded-lg" />
      </div>

      <div className="shrink-0 rounded-xl bg-gradient-to-br from-blue-900 to-blue-800 p-6">
        <div className="space-y-1 mb-4">
          <Skeleton className="h-5 w-24 bg-white/20" />
          <Skeleton className="h-3 w-72 bg-white/20" />
        </div>
        <div className="grid grid-cols-1 md:grid-cols-4 gap-2">
          {[...Array(4)].map((_, i) => (
            <div key={i} className="rounded-lg bg-white/10 p-4 space-y-2">
              <Skeleton className="h-3 w-20 bg-white/20" />
              <Skeleton className="h-4 w-28 bg-white/20" />
            </div>
          ))}
        </div>
      </div>

      <div className="shrink-0 flex items-center gap-3 rounded-lg border p-3">
        <Skeleton className="size-5 rounded" />
        <Skeleton className="h-4 w-96" />
      </div>

      <div className="shrink-0">
        <Skeleton className="h-28 w-full rounded-xl border-2 border-dashed border-blue-200 bg-blue-50" />
      </div>

      <div className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm">
        <Skeleton className="h-5 w-40 mb-4" />
        <Skeleton className="h-64 w-full rounded-lg" />
      </div>
    </div>
  )
}
