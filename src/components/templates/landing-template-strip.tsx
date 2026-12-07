"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRight, Compass } from "lucide-react";
import { ScaledCvThumbnail } from "@/components/cv/scaled-cv-thumbnail";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { SampleProfileId } from "@/lib/cv/recommend";
import { SAMPLE_PROFILES, getSampleProfile } from "@/lib/cv/sample-profiles";
import { getTemplateOrDefault } from "@/lib/cv/templates";
import { cn } from "@/lib/utils";

const LANDING_SHOWCASE_IDS = [
  "classic-clean",
  "classic-academic",
  "keystone-grid",
  "harbor-rail",
] as const;

export function LandingTemplateStrip() {
  const [personaId, setPersonaId] =
    useState<SampleProfileId>("engineering-ai");
  const activeProfile = getSampleProfile(personaId);
  const presets = LANDING_SHOWCASE_IDS.map((id) => getTemplateOrDefault(id));

  return (
    <section
      aria-label="Live template showcase"
      className="space-y-5 rounded-3xl border border-border/80 bg-white/90 p-5 shadow-xs sm:p-7"
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1">
          <p className="text-xs font-semibold uppercase tracking-wider text-[var(--studio-accent)]">
            Live Pre-Sign-In Preview
          </p>
          <h2 className="text-2xl font-bold tracking-tight text-foreground">
            See how real resumes look across 18 clean-room templates
          </h2>
          <p className="text-sm text-muted-foreground">
            Switch personas below or open the full gallery — zero account
            required.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="outline" className="rounded-xl" asChild>
            <Link href="/onboarding">
              <Compass className="size-3.5" />
              Guided setup
            </Link>
          </Button>
          <Button size="sm" className="rounded-xl font-semibold" asChild>
            <Link href="/templates">
              Explore all 18 templates
              <ArrowRight className="size-3.5" />
            </Link>
          </Button>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        {SAMPLE_PROFILES.map((profile) => (
          <Button
            key={profile.id}
            type="button"
            size="sm"
            variant={personaId === profile.id ? "default" : "outline"}
            className={cn(
              "h-8 rounded-full px-3 text-xs",
              personaId !== profile.id && "bg-white text-foreground/80",
            )}
            onClick={() => setPersonaId(profile.id)}
          >
            {profile.shortLabel}
          </Button>
        ))}
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {presets.map((preset) => (
          <div
            key={preset.id}
            className="group relative flex flex-col gap-2.5 rounded-2xl border border-border/80 bg-muted/30 p-3 transition-all hover:-translate-y-0.5 hover:border-foreground/25 hover:bg-white hover:shadow-md"
          >
            <ScaledCvThumbnail
              document={activeProfile.document}
              templateId={preset.id}
              showBottomFade={false}
              initialScale={0.28}
            />
            <div className="flex items-center justify-between gap-1.5 px-0.5">
              <span className="truncate text-xs font-semibold text-foreground group-hover:underline">
                {preset.name}
              </span>
              <Badge
                variant="secondary"
                className={cn(
                  "shrink-0 rounded-full px-1.5 py-0 text-[10px]",
                  preset.atsCompatibility === "strict"
                    ? "bg-emerald-50 text-emerald-800"
                    : "bg-amber-50 text-amber-900",
                )}
              >
                {preset.atsCompatibility === "strict" ? "Strict ATS" : "Modern"}
              </Badge>
            </div>
            <Link
              href={`/try?template=${encodeURIComponent(preset.id)}`}
              aria-label={`Try ${preset.name} template`}
              className="absolute inset-0 z-10 rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />
          </div>
        ))}
      </div>
    </section>
  );
}
