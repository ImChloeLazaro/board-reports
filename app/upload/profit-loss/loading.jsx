import { Skeleton } from "@/components/ui/skeleton"

export default function PLLoading() {
  return (
    <div className="flex h-full flex-col gap-6 overflow-y-auto p-6">
      <div className="flex items-center gap-2">
        <Skeleton className="h-4 w-12" />
        <Skeleton className="h-4 w-4" />
        <Skeleton className="h-4 w-16" />
        <Skeleton className="h-4 w-4" />
        <Skeleton className="h-4 w-24" />
      </div>

      <div className="space-y-2">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-4 w-96" />
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {[...Array(4)].map((_, i) => (
          <div key={i} className="rounded-xl border p-6 space-y-3">
            <Skeleton className="h-4 w-24" />
            <Skeleton className="h-3 w-36" />
            <Skeleton className="h-5 w-28" />
          </div>
        ))}
      </div>

      <div className="rounded-2xl border p-8 space-y-4">
        <Skeleton className="h-6 w-32" />
        <Skeleton className="h-4 w-72" />
        <Skeleton className="h-32 w-full rounded-xl" />
      </div>
    </div>
  )
}
