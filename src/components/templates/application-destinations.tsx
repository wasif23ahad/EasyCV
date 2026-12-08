import Link from "next/link";
import { ArrowUpRight, Globe2 } from "lucide-react";
import { APPLICATION_MARKETS } from "@/lib/cv/markets";

export function ApplicationDestinations() {
  return (
    <section aria-labelledby="destinations-heading" className="space-y-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <div className="space-y-2">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-primary">LOCAL ROOTS. GLOBAL AMBITION.</p>
          <h2 id="destinations-heading" className="font-display text-2xl font-bold tracking-tight sm:text-3xl">Where will your career take you?</h2>
        </div>
        <p className="max-w-sm text-sm leading-relaxed text-muted-foreground">Start in Bangladesh. Choose a format for the team you want to join.</p>
      </div>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-6">
        {APPLICATION_MARKETS.map(market => (
          <Link key={market.id} href={`/templates?market=${market.id}`} className="group rounded-2xl border border-border bg-white p-4 transition-colors hover:border-primary/40 hover:bg-secondary/40 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary">
            <div className="mb-6 flex items-center justify-between">
              <span className="flex size-9 items-center justify-center rounded-xl bg-secondary text-xs font-bold uppercase tracking-wide text-primary">{market.id === "remote" ? <Globe2 className="size-4" /> : market.id}</span>
              <ArrowUpRight className="size-4 text-muted-foreground transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
            </div>
            <p className="text-sm font-semibold">{market.shortName}</p>
            <p className="mt-1 text-xs text-muted-foreground">{market.pageSize === "Letter" ? "US Letter" : "A4"} · Professional</p>
          </Link>
        ))}
      </div>
    </section>
  );
}
