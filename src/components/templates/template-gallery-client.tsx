"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  ArrowRight,
  Check,
  CheckCircle2,
  Columns2,
  Eye,
  FilePlus2,
  Globe2,
  PenLine,
  Search,
  Sparkles,
  X,
} from "lucide-react";
import { ScaledCvThumbnail } from "@/components/cv/scaled-cv-thumbnail";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { createStarterCvDocument } from "@/lib/cv/editor-helpers";
import type { SampleProfileId } from "@/lib/cv/recommend";
import {
  SAMPLE_PROFILES,
  getSampleProfile,
} from "@/lib/cv/sample-profiles";
import type { CvDocument, CvStyleOverrides } from "@/lib/cv/schema";
import { listTemplates, type CvTemplatePreset } from "@/lib/cv/templates";
import { cn } from "@/lib/utils";
import { APPLICATION_MARKETS, getApplicationMarket, getMarketStyleOverrides, type ApplicationMarketId } from "@/lib/cv/markets";

type GalleryFilter =
  | "all"
  | "strict"
  | "academic"
  | "classic"
  | "header-two-column"
  | "sidebar";

const FILTER_OPTIONS: ReadonlyArray<{ id: GalleryFilter; label: string }> = [
  { id: "all", label: "All styles" },
  { id: "strict", label: "Simple / ATS" },
  { id: "classic", label: "Single-Column" },
  { id: "header-two-column", label: "Two-Column Mix" },
  { id: "sidebar", label: "Sidebar" },
  { id: "academic", label: "Academic CV" },
];

function getLayoutLabel(layout: CvTemplatePreset["layout"]): string {
  switch (layout) {
    case "classic":
      return "Single-Column";
    case "header-two-column":
      return "Two-Column Mix";
    case "sidebar-left":
      return "Left Sidebar";
    case "sidebar-right":
      return "Right Sidebar";
  }
}

function matchesGalleryFilter(
  preset: CvTemplatePreset,
  filter: GalleryFilter,
): boolean {
  if (filter === "all") return true;
  if (filter === "strict") return preset.atsCompatibility === "strict";
  if (filter === "academic") {
    return (
      preset.id === "classic-academic" ||
      preset.id === "academic-minimal" ||
      preset.id === "alder-serif" ||
      preset.defaultStyle.entryStyle === "academic"
    );
  }
  if (filter === "sidebar") {
    return (
      preset.layout === "sidebar-left" || preset.layout === "sidebar-right"
    );
  }
  return preset.layout === filter;
}

export interface TemplateGalleryClientProps {
  isAuthenticated: boolean;
  hasMasterCv: boolean;
  initialPersonaId?: SampleProfileId;
  initialMarketId?: ApplicationMarketId;
}

export function TemplateGalleryClient({
  isAuthenticated,
  hasMasterCv,
  initialPersonaId = "bangladesh",
  initialMarketId,
}: TemplateGalleryClientProps) {
  const router = useRouter();
  const templates = useMemo(() => listTemplates(), []);

  const [personaId, setPersonaId] = useState<SampleProfileId>(initialPersonaId);
  const [filter, setFilter] = useState<GalleryFilter>("all");
  const [query, setQuery] = useState("");
  const [marketId, setMarketId] = useState<ApplicationMarketId | "all">(initialMarketId ?? "all");
  const market = getApplicationMarket(marketId);
  const marketOverrides = getMarketStyleOverrides(marketId);
  const [previewPreset, setPreviewPreset] = useState<CvTemplatePreset | null>(
    null,
  );
  const [applyPreset, setApplyPreset] = useState<CvTemplatePreset | null>(null);
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [compareOpen, setCompareOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const activeProfile = useMemo(() => getSampleProfile(personaId), [personaId]);

  const comparePresets = useMemo(
    () =>
      compareIds
        .map((id) => templates.find((t) => t.id === id))
        .filter((t): t is CvTemplatePreset => Boolean(t)),
    [compareIds, templates],
  );

  function toggleCompare(presetId: string) {
    setCompareIds((prev) => {
      if (prev.includes(presetId)) {
        return prev.filter((id) => id !== presetId);
      }
      if (prev.length >= 2) {
        toast.info(
          "Comparing up to 2 templates at once — replaced the second selection.",
        );
        return [prev[0]!, presetId];
      }
      return [...prev, presetId];
    });
  }

  const filteredTemplates = useMemo(() => {
    const q = query.trim().toLowerCase();
    return templates.filter((preset) => {
      if (market && !market.templateIds.includes(preset.id)) return false;
      if (!matchesGalleryFilter(preset, filter)) return false;
      if (!q) return true;
      return (
        preset.name.toLowerCase().includes(q) ||
        preset.summary.toLowerCase().includes(q) ||
        (preset.marketTag?.toLowerCase().includes(q) ?? false) ||
        (preset.bestFor?.some((tag) => tag.toLowerCase().includes(q)) ??
          false) ||
        preset.defaultStyle.bodyFont.toLowerCase().includes(q) ||
        getLayoutLabel(preset.layout).toLowerCase().includes(q)
      );
    });
  }, [templates, filter, query, market]);

  async function handleUseTemplate(preset: CvTemplatePreset) {
    if (!isAuthenticated) {
      router.push(`/try?template=${encodeURIComponent(preset.id)}${market ? `&market=${market.id}` : ""}`);
      return;
    }

    if (hasMasterCv) {
      setPreviewPreset(null);
      setApplyPreset(preset);
      return;
    }

    // Signed-in user with no Master CV yet: initialize cleanly with this template
    setSubmitting(true);
    try {
      const response = await fetch("/api/v1/master-cv", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          document: createStarterCvDocument(),
          templateId: preset.id,
          styleOverrides: marketOverrides,
          mode: "replace",
        }),
      });
      if (!response.ok) {
        toast.error("Could not initialize Master CV with this template.");
        return;
      }
      toast.success(`Master CV started with ${preset.name}`);
      router.push("/master-cv");
      router.refresh();
    } catch {
      toast.error("Network error while saving template.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleApplyToMaster(preset: CvTemplatePreset) {
    setSubmitting(true);
    try {
      const getRes = await fetch("/api/v1/master-cv");
      if (!getRes.ok) {
        toast.error("Could not load your current Master CV.");
        return;
      }
      const existing = (await getRes.json()) as {
        document: CvDocument;
        styleOverrides?: CvStyleOverrides | null;
        revision: number;
      };

      const putRes = await fetch("/api/v1/master-cv", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          document: existing.document,
          templateId: preset.id,
          styleOverrides: { ...existing.styleOverrides, ...marketOverrides },
          expectedRevision: existing.revision,
          mode: "replace",
        }),
      });
      if (!putRes.ok) {
        toast.error("Could not apply template to Master CV.");
        return;
      }
      setApplyPreset(null);
      toast.success(`Applied ${preset.name} to your Master CV`);
      router.push("/master-cv");
      router.refresh();
    } catch {
      toast.error("Network error updating Master CV.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleCreateVersionWithTemplate(preset: CvTemplatePreset) {
    setSubmitting(true);
    try {
      const response = await fetch("/api/v1/versions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fromMaster: true,
          templateId: preset.id,
          styleOverrides: marketOverrides,
          title: `Tailored Resume (${preset.name})`,
        }),
      });
      if (!response.ok) {
        toast.error("Could not create resume version.");
        return;
      }
      const data = (await response.json()) as { version?: { id: string } };
      setApplyPreset(null);
      toast.success(`Created resume version with ${preset.name}`);
      if (data.version?.id) {
        router.push(`/versions/${data.version.id}`);
      } else {
        router.push("/dashboard");
      }
      router.refresh();
    } catch {
      toast.error("Network error creating resume version.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-7 pb-12">
      {/* Page Hero */}
      <section className="relative overflow-hidden rounded-3xl border border-teal-900/10 bg-[#edf5f3] px-6 py-8 sm:px-10 sm:py-10">
        <Badge
          variant="secondary"
          className="rounded-full bg-white px-3 py-1 text-xs font-medium shadow-2xs ring-1 ring-border/70"
        >
          <Globe2 className="mr-1.5 size-3.5" />
          {templates.length} original templates · Find your format
        </Badge>
        <h1 className="mt-5 max-w-2xl font-display text-3xl font-bold tracking-tight text-foreground sm:text-5xl sm:leading-[1.12]">
          Your experience.<br />A better first impression.
        </h1>
        <p className="mt-4 max-w-xl text-sm leading-relaxed text-muted-foreground sm:text-base">
          From your next role in Bangladesh to your first international offer.
          Find a professional layout, see a complete example, and make it yours.
        </p>
      </section>

      <section aria-label="Application destination" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-semibold">Where are you applying?</h2>
          <span className="text-xs text-muted-foreground">Your location stays yours. Choose the employer’s market.</span>
        </div>
        <div role="group" aria-label="Application market" className="flex flex-wrap gap-2">
          <Button type="button" variant={marketId === "all" ? "default" : "outline"} aria-pressed={marketId === "all"} onClick={() => setMarketId("all")} className="h-10 rounded-xl">All destinations</Button>
          {APPLICATION_MARKETS.map(item => (
            <Button key={item.id} type="button" data-market={item.id} aria-pressed={marketId === item.id} variant={marketId === item.id ? "default" : "outline"} onClick={() => setMarketId(item.id)} className="h-10 rounded-xl bg-white aria-pressed:bg-primary">
              <span className="text-[10px] font-bold uppercase opacity-60">{item.id === "remote" ? <Globe2 className="size-3.5" /> : item.id}</span>{item.shortName}
            </Button>
          ))}
        </div>
        {market ? (
          <div data-testid="market-guidance" className="grid gap-4 rounded-2xl border border-primary/15 bg-white p-5 md:grid-cols-[1fr_1.2fr]">
            <div><p className="font-semibold">{market.name} <span className="ml-2 rounded-md bg-secondary px-2 py-1 text-xs font-medium text-primary">{market.pageSize === "Letter" ? "US Letter" : "A4"}</span></p><p className="mt-2 text-sm leading-relaxed text-muted-foreground">{market.description}</p><p className="mt-2 text-xs font-medium text-primary">{market.photoGuidance}</p></div>
            <ul className="space-y-2 text-sm leading-relaxed text-muted-foreground">{market.tips.map(tip => <li key={tip} className="flex gap-2"><CheckCircle2 className="mt-1 size-3.5 shrink-0 text-primary" /><span>{tip}</span></li>)}</ul>
          </div>
        ) : null}
      </section>

      {/* Interactive Sample Persona Switcher + Filter Bar */}
      <section className="space-y-4 rounded-2xl border border-border/80 bg-white p-4 shadow-xs sm:p-5">
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div className="space-y-0.5">
            <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Choose an example
            </span>
            <p className="text-xs text-muted-foreground">
              Previewing as{" "}
              <strong className="text-foreground">
                {activeProfile.document.basics.fullName}
              </strong>{" "}
              — {activeProfile.tagline}
            </p>
          </div>

          <div
            role="group"
            aria-label="Sample CV persona"
            className="flex flex-wrap gap-1.5"
          >
            {SAMPLE_PROFILES.map((profile) => {
              const active = profile.id === personaId;
              return (
                <Button
                  key={profile.id}
                  type="button"
                  size="sm"
                  variant={active ? "default" : "outline"}
                  data-sample-persona={profile.id}
                  aria-pressed={active}
                  className={cn(
                    "h-8 rounded-full px-3 text-xs",
                    !active && "bg-white text-foreground/80",
                  )}
                  onClick={() => setPersonaId(profile.id)}
                >
                  {profile.shortLabel}
                </Button>
              );
            })}
          </div>
        </div>

        <div className="flex flex-col gap-3 border-t border-border/70 pt-3.5 md:flex-row md:items-center md:justify-between">
          <div className="flex flex-wrap gap-1.5">
            {FILTER_OPTIONS.map((opt) => (
              <Button
                key={opt.id}
                type="button"
                size="sm"
                variant={filter === opt.id ? "secondary" : "ghost"}
                className={cn(
                  "h-8 rounded-full px-3 text-xs font-medium",
                  filter === opt.id &&
                    "bg-primary/10 font-semibold text-primary hover:bg-primary/15",
                )}
                onClick={() => setFilter(opt.id)}
                aria-pressed={filter === opt.id}
              >
                {opt.label}
              </Button>
            ))}
          </div>

          <div className="relative w-full md:w-64">
            <Search
              aria-hidden="true"
              className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-muted-foreground"
            />
            <Input
              aria-label="Search templates"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search name, country or style"
              className="h-9 rounded-xl pl-8 text-xs"
            />
          </div>
        </div>
      </section>

      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground" aria-live="polite">
        <p><strong className="text-foreground">{filteredTemplates.length} templates</strong> · {market?.name ?? "Every destination"}</p>
        <p>Fictional examples · Complete one-page previews · Your CV can be longer</p>
      </div>
      {filteredTemplates.length === 0 ? (
        <Card className="rounded-2xl border-dashed bg-white p-12 text-center text-sm text-muted-foreground">
          No templates match &ldquo;{query}&rdquo; in this category.{" "}
          <button
            type="button"
            className="font-semibold text-foreground underline underline-offset-4"
            onClick={() => {
              setFilter("all");
              setQuery("");
              setMarketId("all");
            }}
          >
            Reset filters
          </button>
        </Card>
      ) : (
        <div
          data-testid="public-template-grid"
          className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3"
        >
          {filteredTemplates.map((preset) => {
            const isComparing = compareIds.includes(preset.id);
            return (
              <article
                key={preset.id}
                data-testid="template-gallery-card"
                data-template-id={preset.id}
                className={cn(
                  "group flex flex-col overflow-hidden rounded-2xl border bg-white transition-all duration-200 hover:border-primary/40 hover:shadow-lg hover:shadow-slate-900/5",
                  isComparing
                    ? "border-primary ring-2 ring-primary/20"
                    : "border-border/80",
                )}
              >
                <div className="relative bg-[#edf0f3] p-5 pb-5 sm:p-6">
                  <ScaledCvThumbnail
                    document={activeProfile.document}
                    fitSampleToPage
                    templateId={preset.id}
                    styleOverrides={marketOverrides}
                    showBottomFade={false}
                    initialScale={0.38}
                    className="rounded-sm shadow-md ring-1 ring-black/[0.06]"
                  />
                  <button
                    type="button"
                    onClick={() => setPreviewPreset(preset)}
                    aria-label={`Preview ${preset.name}`}
                    className="absolute inset-5 flex items-end justify-center rounded-sm bg-black/0 p-3 opacity-0 transition-all group-hover:bg-black/10 group-hover:opacity-100 focus-visible:bg-black/10 focus-visible:opacity-100 focus-visible:outline-none sm:inset-6"
                  >
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-white px-3.5 py-1.5 text-xs font-semibold text-foreground shadow-md">
                      <Eye className="size-3.5" />
                      Full Preview
                    </span>
                  </button>
                </div>

                <div className="flex flex-1 flex-col justify-between gap-3.5 p-4">
                  <div className="space-y-1.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <h2 className="truncate text-base font-semibold tracking-tight text-foreground">
                          {preset.name}
                        </h2>
                        {preset.marketTag ? (
                          <p className="truncate text-[11px] font-medium text-muted-foreground">
                            {preset.marketTag}
                          </p>
                        ) : null}
                      </div>
                      <Badge
                        variant={
                          preset.atsCompatibility === "strict"
                            ? "secondary"
                            : "outline"
                        }
                        className={cn(
                          "shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold",
                          preset.atsCompatibility === "strict"
                            ? "bg-emerald-50 text-emerald-800"
                            : "border-slate-300 bg-slate-50 text-slate-700",
                        )}
                      >
                        {preset.atsCompatibility === "strict"
                          ? "Strict ATS"
                          : "Modern ATS"}
                      </Badge>
                    </div>

                    <p className="line-clamp-2 text-xs leading-relaxed text-muted-foreground">
                      {preset.summary}
                    </p>

                    <div className="flex flex-wrap items-center gap-1.5 pt-0.5 text-[11px] text-muted-foreground">
                      <span className="rounded-md bg-muted/70 px-2 py-0.5 font-medium text-foreground/80">
                        {getLayoutLabel(preset.layout)}
                      </span>
                      <span className="rounded-md bg-muted/70 px-2 py-0.5">
                        {market?.pageSize ?? preset.defaultStyle.pageSize}
                      </span>
                      <span className="text-primary">Photo-free by default</span>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 pt-1">
                    <Button
                      type="button"
                      size="sm"
                      variant={isComparing ? "secondary" : "outline"}
                      aria-pressed={isComparing}
                      aria-label={`Compare ${preset.name}`}
                      data-compare-toggle={preset.id}
                      className={cn(
                        "h-9 rounded-xl px-2.5 text-xs",
                        isComparing &&
                          "border-primary/40 bg-primary/10 font-semibold text-primary",
                      )}
                      onClick={() => toggleCompare(preset.id)}
                    >
                      {isComparing ? (
                        <Check className="size-3.5" />
                      ) : (
                        <Columns2 className="size-3.5" />
                      )}
                      <span className="sr-only sm:not-sr-only">
                        {isComparing ? "Added" : "Compare"}
                      </span>
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      className="h-9 rounded-xl px-2.5 text-xs"
                      onClick={() => setPreviewPreset(preset)}
                    >
                      <Eye className="size-3.5" />
                      Preview
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      disabled={submitting}
                      className="h-9 flex-1 rounded-xl text-xs font-semibold"
                      onClick={() => void handleUseTemplate(preset)}
                    >
                      Use template
                    </Button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Full-Size Live Preview Modal */}
      <Dialog
        open={Boolean(previewPreset)}
        onOpenChange={(open) => {
          if (!open) setPreviewPreset(null);
        }}
      >
        {previewPreset ? (
          <DialogContent
            data-testid="template-preview-modal"
            className="max-h-[92vh] sm:max-w-4xl overflow-y-auto rounded-2xl bg-white p-0"
          >
            <div className="sticky top-0 z-10 border-b border-border/80 bg-white/95 px-6 py-4 backdrop-blur-xs">
              <DialogHeader className="space-y-1 pr-8 text-left">
                <div className="flex flex-wrap items-center gap-2">
                  <DialogTitle className="text-xl font-bold">
                    {previewPreset.name}
                  </DialogTitle>
                  <Badge
                    variant="secondary"
                    className={cn(
                      "rounded-full text-[11px]",
                      previewPreset.atsCompatibility === "strict"
                        ? "bg-emerald-50 text-emerald-800"
                        : "bg-amber-50 text-amber-900",
                    )}
                  >
                    {previewPreset.atsCompatibility === "strict"
                      ? "Strict ATS Compatible"
                      : "Modern ATS"}
                  </Badge>
                  {previewPreset.marketTag ? (
                    <Badge variant="outline" className="rounded-full text-[11px]">
                      {previewPreset.marketTag}
                    </Badge>
                  ) : null}
                  <Badge variant="outline" className="rounded-full text-[11px]">
                    {getLayoutLabel(previewPreset.layout)} ·{" "}
                    {previewPreset.defaultStyle.pageSize}
                  </Badge>
                </div>
                <DialogDescription className="text-xs leading-relaxed">
                  {previewPreset.summary} {previewPreset.atsNote}
                </DialogDescription>
              </DialogHeader>

              <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[11px] font-medium text-muted-foreground">
                    Sample CV:
                  </span>
                  {SAMPLE_PROFILES.map((profile) => (
                    <button
                      key={profile.id}
                      type="button"
                      onClick={() => setPersonaId(profile.id)}
                      className={cn(
                        "rounded-full px-2.5 py-1 text-[11px] font-medium transition-colors",
                        personaId === profile.id
                          ? "bg-primary text-primary-foreground"
                          : "bg-muted/70 text-foreground/80 hover:bg-muted",
                      )}
                    >
                      {profile.shortLabel}
                    </button>
                  ))}
                </div>

                <Button
                  type="button"
                  size="sm"
                  disabled={submitting}
                  className="h-9 rounded-xl px-4 text-xs font-semibold"
                  onClick={() => void handleUseTemplate(previewPreset)}
                >
                  Use {previewPreset.name}
                  <ArrowRight className="size-3.5" />
                </Button>
              </div>
            </div>

            <div className="bg-muted/45 p-4 sm:p-6">
              <div className="mx-auto max-w-[680px]">
                <ScaledCvThumbnail
                  document={activeProfile.document}
                  templateId={previewPreset.id}
                  fitSampleToPage
                  styleOverrides={marketOverrides}
                  showBottomFade={false}
                  initialScale={0.82}
                  className="shadow-lg ring-1 ring-black/10"
                />
              </div>
            </div>
          </DialogContent>
        ) : null}
      </Dialog>

      {/* Signed-In Existing Master CV Chooser Dialog */}
      <Dialog
        open={Boolean(applyPreset)}
        onOpenChange={(open) => {
          if (!open) setApplyPreset(null);
        }}
      >
        {applyPreset ? (
          <DialogContent className="sm:max-w-md rounded-2xl bg-white p-6">
            <DialogHeader>
              <DialogTitle>Use {applyPreset.name}</DialogTitle>
              <DialogDescription>
                Choose how you want to use this template with your existing
                Master CV. None of your saved career entries will be deleted.
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-2.5 py-2">
              <button
                type="button"
                disabled={submitting}
                onClick={() => void handleApplyToMaster(applyPreset)}
                className="flex w-full items-start gap-3 rounded-xl border border-border/80 bg-white p-3.5 text-left transition-colors hover:border-primary/50 hover:bg-muted/30"
              >
                <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                  <PenLine className="size-4" />
                </span>
                <div className="space-y-0.5">
                  <p className="text-sm font-semibold text-foreground">
                    Apply to my Master CV
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Switch your Master CV template to {applyPreset.name} while
                    keeping all sections and entries intact.
                  </p>
                </div>
              </button>

              <button
                type="button"
                disabled={submitting}
                onClick={() => void handleCreateVersionWithTemplate(applyPreset)}
                className="flex w-full items-start gap-3 rounded-xl border border-border/80 bg-white p-3.5 text-left transition-colors hover:border-primary/50 hover:bg-muted/30"
              >
                <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg bg-indigo-50 text-indigo-700">
                  <FilePlus2 className="size-4" />
                </span>
                <div className="space-y-0.5">
                  <p className="text-sm font-semibold text-foreground">
                    Create a new tailored version
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Snapshot your Master CV into a fresh tailored resume styled
                    with {applyPreset.name}.
                  </p>
                </div>
              </button>
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                className="rounded-xl"
                onClick={() => setApplyPreset(null)}
              >
                Cancel
              </Button>
            </DialogFooter>
          </DialogContent>
        ) : null}
      </Dialog>

      {/* Side-by-Side Compare Modal */}
      <Dialog open={compareOpen} onOpenChange={setCompareOpen}>
        <DialogContent
          data-testid="template-compare-modal"
          className="max-h-[92vh] sm:max-w-5xl overflow-y-auto rounded-2xl bg-white p-0"
        >
          <div className="sticky top-0 z-10 border-b border-border/80 bg-white/95 px-6 py-4 backdrop-blur-xs">
            <DialogHeader className="space-y-1 pr-8 text-left">
              <DialogTitle className="font-display text-xl font-bold">
                Side-by-Side Template Comparison
              </DialogTitle>
              <DialogDescription className="text-xs">
                Inspecting both layouts with{" "}
                <strong className="text-foreground">
                  {activeProfile.document.basics.fullName}
                </strong>
                . Switch sample personas to compare hierarchy and density.
              </DialogDescription>
            </DialogHeader>
            <div className="mt-3 flex flex-wrap items-center gap-1.5">
              {SAMPLE_PROFILES.map((profile) => (
                <button
                  key={profile.id}
                  type="button"
                  onClick={() => setPersonaId(profile.id)}
                  className={cn(
                    "rounded-full px-2.5 py-1 text-[11px] font-medium transition-colors",
                    personaId === profile.id
                      ? "bg-primary text-primary-foreground"
                      : "bg-muted/70 text-foreground/80 hover:bg-muted",
                  )}
                >
                  {profile.shortLabel}
                </button>
              ))}
            </div>
          </div>

          <div className="grid gap-5 bg-muted/35 p-4 sm:p-6 md:grid-cols-2">
            {comparePresets.map((preset) => (
              <div
                key={preset.id}
                data-compare-column={preset.id}
                className="flex flex-col gap-3 rounded-2xl border border-border/80 bg-white p-4 shadow-xs"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-base font-bold text-foreground">
                      {preset.name}
                    </h3>
                    <p className="text-xs text-muted-foreground">
                      {preset.marketTag ?? getLayoutLabel(preset.layout)}
                    </p>
                  </div>
                  <Badge
                    variant="secondary"
                    className={cn(
                      "rounded-full text-[10px] font-semibold",
                      preset.atsCompatibility === "strict"
                        ? "bg-emerald-50 text-emerald-800"
                        : "bg-slate-100 text-slate-700",
                    )}
                  >
                    {preset.atsCompatibility === "strict"
                      ? "Strict ATS"
                      : "Modern ATS"}
                  </Badge>
                </div>

                <div className="flex flex-wrap gap-1.5 text-[11px] text-muted-foreground">
                  <span className="rounded-md bg-muted/70 px-2 py-0.5 font-medium text-foreground/85">
                    {getLayoutLabel(preset.layout)}
                  </span>
                  <span className="rounded-md bg-muted/70 px-2 py-0.5">
                    {preset.defaultStyle.pageSize}
                  </span>
                  <span className="rounded-md bg-muted/70 px-2 py-0.5 capitalize">
                    {preset.defaultStyle.bodyFont.replace(/-/g, " ")}
                  </span>
                </div>

                <div className="rounded-xl bg-muted/40 p-3">
                  <ScaledCvThumbnail
                    document={activeProfile.document}
                    fitSampleToPage
                    styleOverrides={marketOverrides}
                    templateId={preset.id}
                    showBottomFade={false}
                    initialScale={0.5}
                    className="shadow-md ring-1 ring-black/10"
                  />
                </div>

                <p className="text-xs leading-relaxed text-muted-foreground">
                  {preset.atsNote}
                </p>

                <Button
                  type="button"
                  size="sm"
                  disabled={submitting}
                  className="mt-auto h-9 w-full rounded-xl text-xs font-semibold"
                  onClick={() => {
                    setCompareOpen(false);
                    void handleUseTemplate(preset);
                  }}
                >
                  Use {preset.name}
                  <ArrowRight className="size-3.5" />
                </Button>
              </div>
            ))}
          </div>
        </DialogContent>
      </Dialog>

      {/* Floating Sticky Compare Bar */}
      {comparePresets.length > 0 ? (
        <div
          data-testid="template-compare-bar"
          className="fixed right-4 bottom-4 left-4 z-40 mx-auto flex max-w-2xl flex-wrap items-center justify-between gap-3 rounded-2xl border border-border/90 bg-white/95 px-4 py-3 shadow-xl backdrop-blur-md"
        >
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-foreground">
              <Columns2 className="size-4 text-primary" />
              Compare ({comparePresets.length}/2)
            </span>
            {comparePresets.map((preset) => (
              <span
                key={preset.id}
                className="inline-flex items-center gap-1 rounded-full bg-muted px-2.5 py-1 text-xs font-medium text-foreground"
              >
                {preset.name}
                <button
                  type="button"
                  aria-label={`Remove ${preset.name} from compare`}
                  onClick={() => toggleCompare(preset.id)}
                  className="rounded-full p-0.5 text-muted-foreground hover:bg-white hover:text-foreground"
                >
                  <X className="size-3" />
                </button>
              </span>
            ))}
            {comparePresets.length === 1 ? (
              <span className="text-xs text-muted-foreground">
                Pick 1 more template
              </span>
            ) : null}
          </div>

          <div className="flex items-center gap-2">
            <Button
              type="button"
              size="sm"
              variant="ghost"
              className="h-8 rounded-xl text-xs"
              onClick={() => setCompareIds([])}
            >
              Clear
            </Button>
            <Button
              type="button"
              size="sm"
              disabled={comparePresets.length < 2}
              className="h-8 rounded-xl px-3.5 text-xs font-semibold"
              onClick={() => setCompareOpen(true)}
            >
              Compare side-by-side
            </Button>
          </div>
        </div>
      ) : null}

      {/* Bottom Trust Strip */}
      <section className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-border/80 bg-white px-5 py-4 text-xs text-muted-foreground shadow-xs">
        <div className="flex flex-wrap items-center gap-4">
          <span className="inline-flex items-center gap-1.5 text-foreground">
            <CheckCircle2 className="size-4 text-emerald-600" />
            Switch templates anytime without re-typing a single word
          </span>
          <span className="inline-flex items-center gap-1.5 text-foreground">
            <Sparkles className="size-4 text-indigo-600" />
            100% free live preview &amp; unlimited tailored versions
          </span>
        </div>
        <Button size="sm" variant="outline" className="rounded-xl" asChild>
          <Link href={isAuthenticated ? "/dashboard" : "/sign-up"}>
            {isAuthenticated
              ? "Back to dashboard →"
              : "Create free account →"}
          </Link>
        </Button>
      </section>
    </div>
  );
}
