"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRight, CheckCircle2 } from "lucide-react";
import { ScaledCvThumbnail } from "@/components/cv/scaled-cv-thumbnail";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { getSampleProfile } from "@/lib/cv/sample-profiles";
import { getTemplateOrDefault } from "@/lib/cv/templates";
import { cn } from "@/lib/utils";

const HERO_PRESETS = [
  {
    templateId: "dhaka-professional",
    profileId: "bangladesh" as const,
    tabLabel: "Bangladesh",
  },
  {
    templateId: "us-focus",
    profileId: "bangladesh" as const,
    tabLabel: "International",
  },
  {
    templateId: "remote-portfolio",
    profileId: "bangladesh" as const,
    tabLabel: "Remote",
  },
] as const;

export function LandingHeroPreview() {
  const [activeIndex, setActiveIndex] = useState(0);
  const active = HERO_PRESETS[activeIndex] ?? HERO_PRESETS[0];
  const preset = getTemplateOrDefault(active.templateId);
  const sample = getSampleProfile(active.profileId);

  return (
    <div
      data-testid="landing-hero-preview"
      className="relative flex min-w-0 flex-col gap-3 rounded-3xl border border-border/80 bg-white p-4 shadow-[0_24px_70px_-32px_rgba(21,59,69,0.25)] sm:p-5"
    >
      {/* Interactive switcher bar */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div
          role="tablist"
          aria-label="Preview template style"
          className="inline-flex items-center gap-1 rounded-xl border border-border/70 bg-muted/55 p-1"
        >
          {HERO_PRESETS.map((item, idx) => {
            const isSelected = idx === activeIndex;
            return (
              <button
                key={item.templateId}
                type="button"
                role="tab"
                aria-selected={isSelected}
                onClick={() => setActiveIndex(idx)}
                className={cn(
                  "rounded-lg px-2.5 py-1 text-xs font-medium transition-all",
                  isSelected
                    ? "bg-white text-foreground shadow-2xs ring-1 ring-border/70"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                {item.tabLabel}
              </button>
            );
          })}
        </div>

        <Badge
          variant="secondary"
          className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-medium text-emerald-800"
        >
          <CheckCircle2 className="mr-1 size-3" />
          {preset.atsCompatibility === "strict" ? "Simple / ATS" : "Two columns"}
        </Badge>
      </div>

      {/* Live 1-Page Document Sheet Frame */}
      <div className="overflow-hidden rounded-xl bg-[#e8efed] p-4 sm:p-5">
        <div className="mx-auto max-w-[360px]">
          <ScaledCvThumbnail
            document={sample.document}
            fitSampleToPage
            templateId={preset.id}
            showBottomFade={false}
            initialScale={0.44}
            className="rounded-sm"
          />
        </div>
      </div>

      {/* Footer caption + direct action */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-0.5">
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-foreground">
            {preset.name}
          </p>
          <p className="truncate text-xs text-muted-foreground">
            {preset.marketTag ?? preset.summary}
          </p>
        </div>
        <Button
          size="sm"
          variant="outline"
          className="h-8 rounded-xl bg-white text-xs font-semibold"
          asChild
        >
          <Link href={`/try?template=${encodeURIComponent(preset.id)}`}>
            Use this template
            <ArrowRight className="size-3.5" />
          </Link>
        </Button>
      </div>
    </div>
  );
}
