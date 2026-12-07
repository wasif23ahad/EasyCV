export default function DashboardLoading() {
  return (
    <div className="space-y-9">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-2">
          <div className="h-3.5 w-20 animate-pulse rounded bg-muted" />
          <div className="h-9 w-44 animate-pulse rounded-xl bg-muted" />
          <div className="h-4 w-80 animate-pulse rounded bg-muted/80" />
        </div>
        <div className="flex flex-wrap gap-2">
          {Array.from({ length: 4 }, (_, i) => (
            <div
              key={i}
              className="h-9 w-28 animate-pulse rounded-xl bg-muted"
            />
          ))}
        </div>
      </div>

      <div className="flex items-center justify-between gap-3">
        <div className="h-9 w-72 animate-pulse rounded-xl bg-muted" />
        <div className="h-9 w-20 animate-pulse rounded-xl bg-muted" />
      </div>

      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {Array.from({ length: 4 }, (_, i) => (
          <div key={i} className="space-y-3">
            <div className="aspect-[1/1.35] w-full animate-pulse rounded-xl border border-border/70 bg-white" />
            <div className="space-y-2 px-1">
              <div className="h-4 w-36 animate-pulse rounded bg-muted" />
              <div className="h-3.5 w-48 animate-pulse rounded bg-muted/70" />
            </div>
          </div>
        ))}
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 4 }, (_, i) => (
          <div
            key={i}
            className="h-28 animate-pulse rounded-2xl border border-border/70 bg-white"
          />
        ))}
      </div>
    </div>
  );
}
