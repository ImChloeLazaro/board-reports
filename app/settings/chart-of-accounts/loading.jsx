import { Skeleton } from "@/components/ui/skeleton"
import { Button } from "@/components/ui/button"

export default function COALoading() {
  return (
    <div className="flex h-full flex-col gap-6 overflow-y-auto p-6">
      <div className="flex items-center gap-2">
        <Skeleton className="h-4 w-12" />
        <Skeleton className="h-4 w-4" />
        <Skeleton className="h-4 w-16" />
        <Skeleton className="h-4 w-4" />
        <Skeleton className="h-4 w-28" />
      </div>

      <div className="space-y-2">
        <Skeleton className="h-4 w-24" />
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-4 w-64" />
      </div>

      <div className="flex items-center justify-between">
        <div />
        <Skeleton className="h-9 w-28 rounded-md" />
      </div>

      <div className="rounded-xl border overflow-hidden">
        <div className="flex border-b bg-muted/50 py-3 px-4 gap-4">
          <Skeleton className="h-4 w-16" />
          <Skeleton className="h-4 w-48" />
          <Skeleton className="h-4 w-20" />
          <Skeleton className="h-4 w-40 flex-1" />
          <Skeleton className="h-4 w-16" />
        </div>
        {[...Array(6)].map((_, i) => (
          <div key={i} className="flex border-b border-gray-100 py-2.5 px-4 gap-4">
            <Skeleton className="h-4 w-16" />
            <Skeleton className="h-4 w-48" />
            <Skeleton className="h-4 w-20" />
            <Skeleton className="h-4 w-40 flex-1" />
            <Skeleton className="h-4 w-16" />
          </div>
        ))}
      </div>
    </div>
  )
}
