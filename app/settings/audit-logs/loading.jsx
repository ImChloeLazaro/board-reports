// Skeleton shown via Suspense while the audit-logs server component streams in.
export default function Loading() {
  return (
    <div className="h-svh space-y-4 overflow-y-auto p-4 pb-24 text-xs">
      <div className="mx-auto max-w-7xl space-y-4">
        <div className="space-y-2">
          <div className="h-6 w-40 animate-pulse rounded bg-slate-200" />
          <div className="h-3 w-96 max-w-full animate-pulse rounded bg-slate-100" />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="h-8 w-full max-w-sm animate-pulse rounded-md bg-slate-100" />
          <div className="flex gap-2">
            <div className="h-8 w-28 animate-pulse rounded-md bg-slate-100" />
            <div className="h-8 w-28 animate-pulse rounded-md bg-slate-100" />
          </div>
        </div>

        <div className="space-y-1.5">
          <div className="h-8 w-full animate-pulse rounded bg-slate-100" />
          {Array.from({ length: 10 }).map((_, i) => (
            <div key={i} className="h-8 w-full animate-pulse rounded bg-slate-50" />
          ))}
        </div>
      </div>
    </div>
  );
}
