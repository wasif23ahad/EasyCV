export default function TemplatesLoading() {
  return (
    <div className="min-h-screen bg-background">
      <div className="h-16 border-b border-border/80 bg-white/90" />
      <main className="mx-auto w-full max-w-6xl space-y-8 px-4 py-8 sm:px-6 sm:py-10">
        <div className="space-y-3">
          <div className="h-6 w-64 animate-pulse rounded-full bg-muted" />
          <div className="h-10 w-full max-w-xl animate-pulse rounded-xl bg-muted" />
          <div className="h-5 w-full max-w-2xl animate-pulse rounded-lg bg-muted/80" />
        </div>

        <div className="h-28 w-full animate-pulse rounded-2xl border border-border/70 bg-white" />

        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }, (_, i) => (
            <div
              key={i}
              className="overflow-hidden rounded-2xl border border-border/70 bg-white"
            >
              <div className="aspect-[1/1.28] w-full animate-pulse bg-muted/60" />
              <div className="space-y-2.5 p-4">
                <div className="h-5 w-40 animate-pulse rounded-md bg-muted" />
                <div className="h-4 w-full animate-pulse rounded-md bg-muted/70" />
                <div className="flex gap-2 pt-2">
                  <div className="h-9 w-20 animate-pulse rounded-xl bg-muted" />
                  <div className="h-9 flex-1 animate-pulse rounded-xl bg-muted" />
                </div>
              </div>
            </div>
          ))}
        </div>
      </main>
    </div>
  );
}
