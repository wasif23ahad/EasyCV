"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Briefcase,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Eye,
  FilePlus2,
  FileUp,
  Globe2,
  GraduationCap,
  LayoutGrid,
  MapPin,
  Palette,
  PenLine,
  ShieldCheck,
  Sparkles,
  TrendingUp,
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
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { SECTION_LABELS } from "@/lib/cv/editor-helpers";
import {
  DEFAULT_ONBOARDING_ANSWERS,
  recommendTemplates,
  type ExperienceLevel,
  type JobField,
  type LayoutPreference,
  type OnboardingProfileAnswers,
  type ProfileHighlight,
  type ResumeTrack,
  type TargetCountry,
} from "@/lib/cv/recommend";
import {
  createGuidedStarterDocument,
  getSampleProfile,
} from "@/lib/cv/sample-profiles";
import type { CvDocument, CvStyleOverrides } from "@/lib/cv/schema";
import type { CvTemplatePreset } from "@/lib/cv/templates";
import { saveGuestDraft } from "@/lib/editor/guest-draft";
import { cn } from "@/lib/utils";
import { APPLICATION_MARKETS } from "@/lib/cv/markets";

const TRACK_OPTIONS: ReadonlyArray<{
  id: ResumeTrack;
  label: string;
  description: string;
  badge: string;
  icon: typeof Briefcase;
}> = [
  {
    id: "professional",
    label: "Professional / Industry Resume",
    description:
      "Software, product, design, finance, marketing, or operations roles.",
    badge: "Experience-first",
    icon: Briefcase,
  },
  {
    id: "academic",
    label: "Academic / Research CV",
    description:
      "Ph.D., postdoc, faculty, grants, teaching, and peer-reviewed papers.",
    badge: "Publications & Edu",
    icon: BookOpen,
  },
  {
    id: "executive",
    label: "Executive / Leadership",
    description:
      "Director, VP, C-Suite, or advisory roles emphasizing scope & P&L.",
    badge: "Leadership focus",
    icon: TrendingUp,
  },
  {
    id: "student",
    label: "Student / Entry-Level",
    description:
      "Internships, recent graduates, coursework, and standout projects.",
    badge: "Edu & Projects",
    icon: GraduationCap,
  },
];

const EXPERIENCE_OPTIONS: ReadonlyArray<{
  id: ExperienceLevel;
  label: string;
  hint: string;
}> = [
  { id: "entry", label: "Student / Entry", hint: "0–2 years" },
  { id: "mid", label: "Mid-Level", hint: "2–6 years" },
  { id: "senior", label: "Senior / Staff", hint: "7+ years" },
  { id: "lead", label: "Lead / Executive", hint: "Director+" },
];

const FIELD_OPTIONS: ReadonlyArray<{
  id: JobField;
  label: string;
  hint: string;
}> = [
  {
    id: "engineering-ai",
    label: "Software, AI & Engineering",
    hint: "Backend, ML, Frontend, DevOps, Data",
  },
  {
    id: "research-academia",
    label: "Academia, Science & Research",
    hint: "Labs, R&D, Publications, Grants",
  },
  {
    id: "product-design",
    label: "Product & Design",
    hint: "PM, UX/UI, Brand, Design Systems",
  },
  {
    id: "business-finance",
    label: "Business, Finance & Consulting",
    hint: "Strategy, FP&A, IB, Operations",
  },
  {
    id: "healthcare-operations",
    label: "Healthcare, Policy & Operations",
    hint: "Clinical, Legal, Public Sector, Ops",
  },
  {
    id: "general",
    label: "General / Multi-disciplinary",
    hint: "Flexible across multiple job families",
  },
];

const COUNTRY_OPTIONS: ReadonlyArray<{
  id: TargetCountry;
  label: string;
  formatBadge: string;
  hint: string;
}> = [
  ...APPLICATION_MARKETS.map(market => ({
    id: market.id,
    label: market.name,
    formatBadge: `${market.pageSize === "Letter" ? "US Letter" : "A4"} · Photo-free default`,
    hint: market.description,
  })),
  {
    id: "uk-ie",
    label: "United Kingdom",
    formatBadge: "A4 · No Photo",
    hint: "Crisp A4 CV, 1–2 pages, concise quantified achievements.",
  },
  {
    id: "eu-dach",
    label: "Europe (EU / DACH)",
    formatBadge: "A4 · Optional Photo",
    hint: "Structured two-column & classic layouts both widely accepted.",
  },
  {
    id: "apac-global",
    label: "Asia-Pacific / International",
    formatBadge: "A4 · Global ATS",
    hint: "Clean A4 hierarchy that parses smoothly across regional portals.",
  },
];

const LAYOUT_OPTIONS: ReadonlyArray<{
  id: LayoutPreference;
  label: string;
  badge: string;
  description: string;
  miniKind: "auto" | "classic" | "mix" | "sidebar";
}> = [
  {
    id: "no-preference",
    label: "Suggest the best fit",
    badge: "Recommended",
    description:
      "Rank templates automatically from your track, job field, and country.",
    miniKind: "auto",
  },
  {
    id: "ats-first",
    label: "Maximum ATS Compatibility",
    badge: "Single-Column",
    description:
      "Pure linear single-column flow built for legacy and strict ATS scanners.",
    miniKind: "classic",
  },
  {
    id: "balanced",
    label: "Balanced Two-Column Mix",
    badge: "Strict ATS DOM",
    description:
      "Full-width header over an asymmetric main + skills/education split.",
    miniKind: "mix",
  },
  {
    id: "modern-sidebar",
    label: "Modern Editorial Sidebar",
    badge: "Modern ATS",
    description:
      "Tinted left or right credentials rail paired with a clean narrative column.",
    miniKind: "sidebar",
  },
];

const HIGHLIGHT_OPTIONS: ReadonlyArray<{
  id: ProfileHighlight;
  label: string;
}> = [
  { id: "projects", label: "Projects & Portfolio" },
  { id: "publications", label: "Publications & Papers" },
  { id: "multiple-skills", label: "Multiple Skill Groups" },
  { id: "certifications", label: "Certifications" },
  { id: "languages", label: "Languages" },
  { id: "awards", label: "Awards & Grants" },
];

const ACCENT_SWATCHES: ReadonlyArray<{
  label: string;
  value: string | null;
  swatch: string;
}> = [
  {
    label: "Template default",
    value: null,
    swatch: "conic-gradient(#111827, #1b365d, #334155, #111827)",
  },
  { label: "Ink Black", value: "#111827", swatch: "#111827" },
  { label: "Classic Navy", value: "#1b365d", swatch: "#1b365d" },
  { label: "Deep Slate", value: "#1e293b", swatch: "#1e293b" },
  { label: "Graphite", value: "#27272a", swatch: "#27272a" },
  { label: "Deep Pine", value: "#1f3a34", swatch: "#1f3a34" },
  { label: "Deep Burgundy", value: "#4c1d24", swatch: "#4c1d24" },
];

const STEP_LABELS = [
  "Resume Goal",
  "Field & Country",
  "Style & Focus",
  "Templates",
] as const;

function LayoutMiniSchematic({
  kind,
  selected,
}: {
  kind: "auto" | "classic" | "mix" | "sidebar";
  selected: boolean;
}) {
  const bar = selected ? "bg-primary/70" : "bg-foreground/25";
  const soft = selected ? "bg-primary/20" : "bg-muted-foreground/20";

  if (kind === "classic") {
    return (
      <div className="flex h-11 w-9 shrink-0 flex-col gap-1 rounded-md border border-border/80 bg-white p-1.5 shadow-2xs">
        <div className={cn("h-1.5 w-5 rounded-xs", bar)} />
        <div className={cn("h-1 w-full rounded-xs", soft)} />
        <div className={cn("h-1 w-full rounded-xs", soft)} />
        <div className={cn("h-1 w-4/5 rounded-xs", soft)} />
      </div>
    );
  }
  if (kind === "mix") {
    return (
      <div className="flex h-11 w-9 shrink-0 flex-col gap-1 rounded-md border border-border/80 bg-white p-1.5 shadow-2xs">
        <div className={cn("h-1.5 w-full rounded-xs", bar)} />
        <div className="grid flex-1 grid-cols-[1.5fr_1fr] gap-1">
          <div className="space-y-1">
            <div className={cn("h-1 w-full rounded-xs", soft)} />
            <div className={cn("h-1 w-4/5 rounded-xs", soft)} />
          </div>
          <div className={cn("rounded-xs", soft)} />
        </div>
      </div>
    );
  }
  if (kind === "sidebar") {
    return (
      <div className="grid h-11 w-9 shrink-0 grid-cols-[1fr_1.7fr] gap-1 rounded-md border border-border/80 bg-white p-1 shadow-2xs">
        <div className={cn("rounded-xs", selected ? "bg-primary/25" : "bg-muted")} />
        <div className="space-y-1 py-0.5">
          <div className={cn("h-1.5 w-full rounded-xs", bar)} />
          <div className={cn("h-1 w-full rounded-xs", soft)} />
          <div className={cn("h-1 w-3/4 rounded-xs", soft)} />
        </div>
      </div>
    );
  }
  return (
    <div className="flex h-11 w-9 shrink-0 items-center justify-center rounded-md border border-border/80 bg-gradient-to-br from-white to-muted/70 shadow-2xs">
      <Sparkles className={cn("size-4", selected ? "text-primary" : "text-muted-foreground")} />
    </div>
  );
}

export interface ProfileWizardProps {
  isAuthenticated: boolean;
  hasMasterCv: boolean;
  userHints?: {
    fullName?: string | null;
    email?: string | null;
  };
}

export function ProfileWizard({
  isAuthenticated,
  hasMasterCv,
  userHints,
}: ProfileWizardProps) {
  const router = useRouter();
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [answers, setAnswers] = useState<OnboardingProfileAnswers>(
    DEFAULT_ONBOARDING_ANSWERS,
  );
  const [customHeadline, setCustomHeadline] = useState("");
  const [customLocation, setCustomLocation] = useState("");
  const [customAccentColor, setCustomAccentColor] = useState<string | null>(
    null,
  );
  const [customShowPhoto, setCustomShowPhoto] = useState<boolean | null>(null);
  const [livePreviewRank, setLivePreviewRank] = useState<0 | 1 | 2>(0);
  const [showAllTemplates, setShowAllTemplates] = useState(false);
  const [previewPreset, setPreviewPreset] = useState<CvTemplatePreset | null>(
    null,
  );
  const [applyPreset, setApplyPreset] = useState<CvTemplatePreset | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const recommendation = useMemo(() => recommendTemplates(answers), [answers]);
  const sampleProfile = useMemo(
    () => getSampleProfile(recommendation.sampleProfileId),
    [recommendation.sampleProfileId],
  );

  const effectiveOverrides: CvStyleOverrides = useMemo(
    () => ({
      ...recommendation.recommendedOverrides,
      ...(customAccentColor ? { accentColor: customAccentColor } : {}),
      ...(customShowPhoto !== null ? { showPhoto: customShowPhoto } : {}),
    }),
    [recommendation.recommendedOverrides, customAccentColor, customShowPhoto],
  );

  // Step 4 template gallery document reflects typed headline & city while keeping domain persona names for clear comparison
  const interactivePreviewDoc: CvDocument = useMemo(() => {
    const trimmedHeadline = customHeadline.trim();
    const trimmedLocation = customLocation.trim();
    if (!trimmedHeadline && !trimmedLocation) {
      return sampleProfile.document;
    }
    return {
      ...sampleProfile.document,
      basics: {
        ...sampleProfile.document.basics,
        ...(trimmedHeadline ? { headline: trimmedHeadline } : {}),
        ...(trimmedLocation ? { location: trimmedLocation } : {}),
      },
    };
  }, [sampleProfile.document, customHeadline, customLocation]);

  // Steps 1–3 right-side Live Blueprint preview personalizes the header with the signed-in user's real name
  const liveBlueprintDoc: CvDocument = useMemo(() => {
    const userFullName = userHints?.fullName?.trim();
    const userEmail = userHints?.email?.trim();
    if (!userFullName && !userEmail) {
      return interactivePreviewDoc;
    }
    return {
      ...interactivePreviewDoc,
      basics: {
        ...interactivePreviewDoc.basics,
        ...(userFullName ? { fullName: userFullName } : {}),
        ...(userEmail ? { email: userEmail } : {}),
      },
    };
  }, [interactivePreviewDoc, userHints?.fullName, userHints?.email]);

  const activeLiveMatch =
    recommendation.topMatches[livePreviewRank] ?? recommendation.topMatches[0]!;

  function toggleHighlight(id: ProfileHighlight) {
    setAnswers((prev) => {
      const current = prev.highlights ?? [];
      const exists = current.includes(id);
      return {
        ...prev,
        highlights: exists
          ? current.filter((item) => item !== id)
          : [...current, id],
      };
    });
  }

  async function handleSelectTemplate(preset: CvTemplatePreset) {
    const mergedUserHints = {
      fullName: userHints?.fullName,
      email: userHints?.email,
      headline: customHeadline.trim() || undefined,
      location: customLocation.trim() || undefined,
    };

    if (!isAuthenticated) {
      const starterDoc = createGuidedStarterDocument(answers, mergedUserHints);
      saveGuestDraft({
        document: starterDoc,
        templateId: preset.id,
        styleOverrides: effectiveOverrides,
      });
      toast.success(`Started with ${preset.name}`);
      router.push("/try?from=onboarding");
      return;
    }

    if (hasMasterCv) {
      setPreviewPreset(null);
      setApplyPreset(preset);
      return;
    }

    setSubmitting(true);
    try {
      const starterDoc = createGuidedStarterDocument(answers, mergedUserHints);
      const response = await fetch("/api/v1/master-cv", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          document: starterDoc,
          expectedRevision: 0,
          templateId: preset.id,
          styleOverrides: effectiveOverrides,
          mode: "replace",
        }),
      });
      if (!response.ok) {
        toast.error("Could not save Master CV setup.");
        return;
      }
      toast.success(`Master CV created with ${preset.name}`);
      router.push("/master-cv");
      router.refresh();
    } catch {
      toast.error("Network error saving Master CV.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleApplyToExistingMaster(preset: CvTemplatePreset) {
    setSubmitting(true);
    try {
      const getRes = await fetch("/api/v1/master-cv");
      if (!getRes.ok) {
        toast.error("Could not load your Master CV.");
        return;
      }
      const existing = (await getRes.json()) as {
        document: CvDocument;
        styleOverrides?: CvStyleOverrides | null;
        revision: number;
      };

      const mergedOverrides: CvStyleOverrides = {
        ...(existing.styleOverrides ?? {}),
        ...effectiveOverrides,
      };

      const putRes = await fetch("/api/v1/master-cv", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          document: existing.document,
          templateId: preset.id,
          styleOverrides: mergedOverrides,
          expectedRevision: existing.revision,
          mode: "replace",
        }),
      });
      if (!putRes.ok) {
        toast.error("Could not update Master CV template.");
        return;
      }
      setApplyPreset(null);
      toast.success(`Applied ${preset.name} and regional defaults to Master CV`);
      router.push("/master-cv");
      router.refresh();
    } catch {
      toast.error("Network error updating Master CV.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleCreateVersionFromExistingMaster(
    preset: CvTemplatePreset,
  ) {
    setSubmitting(true);
    try {
      const response = await fetch("/api/v1/versions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fromMaster: true,
          templateId: preset.id,
          styleOverrides: effectiveOverrides,
          title: `${
            answers.resumeTrack === "academic" ? "Academic CV" : "Resume"
          } (${preset.name})`,
        }),
      });
      if (!response.ok) {
        toast.error("Could not create tailored resume version.");
        return;
      }
      const data = (await response.json()) as { version?: { id: string } };
      setApplyPreset(null);
      toast.success(`Created tailored version with ${preset.name}`);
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

  const skipHref = isAuthenticated ? "/dashboard" : "/try";
  const progressPct = step * 25;
  const effectiveShowPhoto =
    customShowPhoto ?? Boolean(recommendation.recommendedOverrides.showPhoto);

  return (
    <div className="space-y-6">
      {/* Top Interactive Progress Bar & Stepper */}
      <div className="overflow-hidden rounded-2xl border border-border/80 bg-white shadow-xs">
        <div className="h-1 w-full bg-muted/80">
          <div
            className="h-full bg-[var(--studio-accent)] transition-all duration-300 ease-out"
            style={{ width: `${progressPct}%` }}
          />
        </div>
        <div className="flex flex-col gap-3 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <ol className="flex flex-wrap items-center gap-2">
            {STEP_LABELS.map((label, idx) => {
              const num = (idx + 1) as 1 | 2 | 3 | 4;
              const active = step === num;
              const completed = step > num;
              return (
                <li key={label} className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setStep(num)}
                    className={cn(
                      "inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium transition-all",
                      active
                        ? "bg-primary text-primary-foreground shadow-2xs"
                        : completed
                          ? "bg-emerald-50 text-emerald-800 hover:bg-emerald-100"
                          : "bg-muted/70 text-muted-foreground hover:bg-muted hover:text-foreground",
                    )}
                  >
                    {completed ? (
                      <Check className="size-3" />
                    ) : (
                      <span>{num}.</span>
                    )}
                    <span>{label}</span>
                  </button>
                </li>
              );
            })}
          </ol>

          <div className="flex flex-wrap items-center gap-2">
            {isAuthenticated ? (
              <Button
                size="sm"
                variant="outline"
                className="rounded-xl text-xs"
                asChild
              >
                <Link href="/import">
                  <FileUp className="size-3.5" />
                  Import PDF / DOCX
                </Link>
              </Button>
            ) : null}
            <Button
              size="sm"
              variant="ghost"
              className="rounded-xl text-xs"
              asChild
            >
              <Link href={skipHref}>
                {isAuthenticated ? "Skip to dashboard" : "Skip to editor"}
              </Link>
            </Button>
          </div>
        </div>
      </div>

      {/* Steps 1–3: Split Interactive Questionnaire + Live Real-Time Resume Blueprint */}
      {step !== 4 ? (
        <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1.25fr)_370px]">
          {/* Left Interactive Step Card */}
          <div className="min-w-0 animate-in fade-in-0 slide-in-from-bottom-1 duration-200">
            {/* Step 1: Resume Track, Experience Level & Live Target Headline */}
            {step === 1 ? (
              <Card className="space-y-6 rounded-2xl border-border/80 bg-white p-6 shadow-xs sm:p-7">
                <div className="space-y-1.5">
                  <p className="text-xs font-semibold uppercase tracking-wider text-[var(--studio-accent)]">
                    Step 1 of 4
                  </p>
                  <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
                    {userHints?.fullName
                      ? `Welcome, ${userHints.fullName.split(" ")[0]} — what are you building?`
                      : "What type of resume are you building?"}
                  </h1>
                  <p className="text-sm text-muted-foreground">
                    Click any option and watch your live template blueprint
                    adapt on the right in real time.
                  </p>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  {TRACK_OPTIONS.map((opt) => {
                    const Icon = opt.icon;
                    const selected = answers.resumeTrack === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        data-onboarding-track={opt.id}
                        onClick={() => {
                          setLivePreviewRank(0);
                          setAnswers((prev) => ({
                            ...prev,
                            resumeTrack: opt.id,
                            ...(opt.id === "academic"
                              ? { field: "research-academia" }
                              : opt.id === "student"
                                ? { experienceLevel: "entry" }
                                : opt.id === "executive"
                                  ? { experienceLevel: "lead" }
                                  : {}),
                          }));
                        }}
                        className={cn(
                          "group relative flex items-start gap-3.5 rounded-2xl border p-4 text-left transition-all duration-150 hover:-translate-y-0.5 hover:shadow-xs",
                          selected
                            ? "border-primary bg-primary/[0.04] ring-2 ring-primary/15 shadow-xs"
                            : "border-border/80 bg-white hover:border-foreground/30 hover:bg-muted/15",
                        )}
                      >
                        <span
                          className={cn(
                            "flex size-10 shrink-0 items-center justify-center rounded-xl transition-colors",
                            selected
                              ? "bg-primary text-primary-foreground"
                              : "bg-muted/80 text-foreground/80 group-hover:bg-muted",
                          )}
                        >
                          <Icon className="size-5" />
                        </span>
                        <div className="min-w-0 flex-1 space-y-1 pr-5">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <p className="text-sm font-semibold text-foreground">
                              {opt.label}
                            </p>
                          </div>
                          <p className="text-xs leading-relaxed text-muted-foreground">
                            {opt.description}
                          </p>
                          <span className="inline-block rounded-full bg-muted/70 px-2 py-0.5 text-[10px] font-medium text-foreground/75">
                            {opt.badge}
                          </span>
                        </div>
                        <span
                          className={cn(
                            "absolute top-3.5 right-3.5 flex size-5 items-center justify-center rounded-full border transition-all",
                            selected
                              ? "scale-100 border-primary bg-primary text-primary-foreground"
                              : "scale-90 border-border/80 bg-white text-transparent",
                          )}
                        >
                          <Check className="size-3" />
                        </span>
                      </button>
                    );
                  })}
                </div>

                <div className="space-y-2.5 border-t border-border/70 pt-5">
                  <h2 className="text-sm font-semibold text-foreground">
                    Experience stage
                  </h2>
                  <div className="grid gap-2 sm:grid-cols-4">
                    {EXPERIENCE_OPTIONS.map((opt) => {
                      const selected = answers.experienceLevel === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          data-onboarding-exp={opt.id}
                          onClick={() =>
                            setAnswers((prev) => ({
                              ...prev,
                              experienceLevel: opt.id,
                            }))
                          }
                          className={cn(
                            "rounded-xl border px-3 py-2.5 text-left transition-all hover:border-foreground/30",
                            selected
                              ? "border-primary bg-primary/[0.04] ring-2 ring-primary/15"
                              : "border-border/80 bg-white",
                          )}
                        >
                          <p className="text-xs font-semibold text-foreground">
                            {opt.label}
                          </p>
                          <p className="text-[11px] text-muted-foreground">
                            {opt.hint}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="space-y-1.5 border-t border-border/70 pt-4">
                  <Label
                    htmlFor="onboarding-target-headline"
                    className="text-xs font-semibold text-foreground"
                  >
                    Target role or headline{" "}
                    <span className="font-normal text-muted-foreground">
                      (optional — updates preview &amp; pre-fills your Master CV)
                    </span>
                  </Label>
                  <Input
                    id="onboarding-target-headline"
                    value={customHeadline}
                    onChange={(e) => setCustomHeadline(e.target.value)}
                    placeholder={
                      answers.resumeTrack === "academic"
                        ? "e.g. Ph.D. Candidate in Machine Learning"
                        : answers.resumeTrack === "student"
                          ? "e.g. Computer Science Student · Full-Stack Intern"
                          : "e.g. Senior Backend & AI Engineer"
                    }
                    className="rounded-xl"
                  />
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <Button variant="outline" className="rounded-xl" asChild>
                    <Link href="/templates">Browse all 24 templates directly</Link>
                  </Button>
                  <Button
                    type="button"
                    className="rounded-xl px-6 font-semibold"
                    onClick={() => setStep(2)}
                  >
                    Continue
                    <ArrowRight className="size-4" />
                  </Button>
                </div>
              </Card>
            ) : null}

            {/* Step 2: Target Field, Country / Region & Optional Location */}
            {step === 2 ? (
              <Card className="space-y-6 rounded-2xl border-border/80 bg-white p-6 shadow-xs sm:p-7">
                <div className="space-y-1.5">
                  <p className="text-xs font-semibold uppercase tracking-wider text-[var(--studio-accent)]">
                    Step 2 of 4
                  </p>
                  <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
                    Target job field &amp; country
                  </h1>
                  <p className="text-sm text-muted-foreground">
                    Hiring norms vary by region and industry. Watch paper size
                    (US Letter vs A4), photo defaults, and recommended templates
                    update live as you choose.
                  </p>
                </div>

                <div className="space-y-2.5">
                  <h2 className="text-sm font-semibold text-foreground">
                    Which job field are you targeting?
                  </h2>
                  <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                    {FIELD_OPTIONS.map((opt) => {
                      const selected = answers.field === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          data-onboarding-field={opt.id}
                          onClick={() => {
                            setLivePreviewRank(0);
                            setAnswers((prev) => ({ ...prev, field: opt.id }));
                          }}
                          className={cn(
                            "relative rounded-xl border p-3.5 text-left transition-all duration-150 hover:-translate-y-0.5 hover:shadow-xs",
                            selected
                              ? "border-primary bg-primary/[0.04] ring-2 ring-primary/15"
                              : "border-border/80 bg-white hover:border-foreground/30",
                          )}
                        >
                          <p className="pr-5 text-sm font-semibold text-foreground">
                            {opt.label}
                          </p>
                          <p className="mt-0.5 text-xs text-muted-foreground">
                            {opt.hint}
                          </p>
                          {selected ? (
                            <span className="absolute top-3 right-3 flex size-4 items-center justify-center rounded-full bg-primary text-primary-foreground">
                              <Check className="size-2.5" />
                            </span>
                          ) : null}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="space-y-2.5 border-t border-border/70 pt-5">
                  <div className="flex items-center gap-2">
                    <Globe2 className="size-4 text-muted-foreground" />
                    <h2 className="text-sm font-semibold text-foreground">
                      Where are you applying for jobs?
                    </h2>
                  </div>
                  <div className="grid gap-2.5 sm:grid-cols-2">
                    {COUNTRY_OPTIONS.map((opt) => {
                      const selected = answers.country === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          data-onboarding-country={opt.id}
                          onClick={() => {
                            setLivePreviewRank(0);
                            setAnswers((prev) => ({
                              ...prev,
                              country: opt.id,
                            }));
                          }}
                          className={cn(
                            "rounded-xl border p-3.5 text-left transition-all duration-150 hover:-translate-y-0.5 hover:shadow-xs",
                            selected
                              ? "border-primary bg-primary/[0.04] ring-2 ring-primary/15"
                              : "border-border/80 bg-white hover:border-foreground/30",
                          )}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <p className="text-sm font-semibold text-foreground">
                              {opt.label}
                            </p>
                            <Badge
                              variant="secondary"
                              className="rounded-full text-[10px]"
                            >
                              {opt.formatBadge}
                            </Badge>
                          </div>
                          <p className="mt-1 text-xs text-muted-foreground">
                            {opt.hint}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="space-y-1.5 border-t border-border/70 pt-4">
                  <Label
                    htmlFor="onboarding-location"
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-foreground"
                  >
                    <MapPin className="size-3.5 text-muted-foreground" />
                    Your city / location{" "}
                    <span className="font-normal text-muted-foreground">
                      (optional — updates live header preview)
                    </span>
                  </Label>
                  <Input
                    id="onboarding-location"
                    value={customLocation}
                    onChange={(e) => setCustomLocation(e.target.value)}
                    placeholder={
                      answers.country === "bd" || answers.country === "remote"
                        ? "e.g. Dhaka, Bangladesh"
                        : answers.country === "us-ca"
                        ? "e.g. San Francisco, CA"
                        : answers.country === "uk-ie"
                          ? "e.g. London, UK"
                          : answers.country === "eu-dach"
                            ? "e.g. Berlin, Germany"
                            : "e.g. Singapore / Remote"
                    }
                    className="rounded-xl"
                  />
                </div>

                <div className="flex items-center justify-between pt-1">
                  <Button
                    type="button"
                    variant="outline"
                    className="rounded-xl"
                    onClick={() => setStep(1)}
                  >
                    <ArrowLeft className="size-4" />
                    Back
                  </Button>
                  <Button
                    type="button"
                    className="rounded-xl px-6 font-semibold"
                    onClick={() => setStep(3)}
                  >
                    Continue
                    <ArrowRight className="size-4" />
                  </Button>
                </div>
              </Card>
            ) : null}

            {/* Step 3: Visual Style, Interactive Accent Color, Photo & Section Focus */}
            {step === 3 ? (
              <Card className="space-y-6 rounded-2xl border-border/80 bg-white p-6 shadow-xs sm:p-7">
                <div className="space-y-1.5">
                  <p className="text-xs font-semibold uppercase tracking-wider text-[var(--studio-accent)]">
                    Step 3 of 4
                  </p>
                  <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
                    Visual style &amp; key sections
                  </h1>
                  <p className="text-sm text-muted-foreground">
                    Experiment with layouts, accent colors, and starter sections
                    — every toggle updates your live preview instantly.
                  </p>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  {LAYOUT_OPTIONS.map((opt) => {
                    const selected = answers.layoutPreference === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        data-onboarding-layout={opt.id}
                        onClick={() => {
                          setLivePreviewRank(0);
                          setAnswers((prev) => ({
                            ...prev,
                            layoutPreference: opt.id,
                          }));
                        }}
                        className={cn(
                          "flex items-start gap-3 rounded-2xl border p-3.5 text-left transition-all duration-150 hover:-translate-y-0.5 hover:shadow-xs",
                          selected
                            ? "border-primary bg-primary/[0.04] ring-2 ring-primary/15"
                            : "border-border/80 bg-white hover:border-foreground/30",
                        )}
                      >
                        <LayoutMiniSchematic
                          kind={opt.miniKind}
                          selected={selected}
                        />
                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex flex-wrap items-center justify-between gap-1.5">
                            <p className="text-sm font-semibold text-foreground">
                              {opt.label}
                            </p>
                            <Badge
                              variant="secondary"
                              className="rounded-full text-[10px]"
                            >
                              {opt.badge}
                            </Badge>
                          </div>
                          <p className="text-xs leading-relaxed text-muted-foreground">
                            {opt.description}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>

                {/* Live Accent Color & Photo Etiquette Controls */}
                <div className="grid gap-4 rounded-xl border border-border/70 bg-muted/25 p-4 sm:grid-cols-[1fr_auto] sm:items-center">
                  <div className="space-y-2">
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
                      <Palette className="size-3.5 text-muted-foreground" />
                      <span>Accent color tone</span>
                      <span className="font-normal text-muted-foreground">
                        (
                        {ACCENT_SWATCHES.find(
                          (s) => s.value === customAccentColor,
                        )?.label ?? "Template default"}
                        )
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      {ACCENT_SWATCHES.map((sw) => {
                        const active = customAccentColor === sw.value;
                        return (
                          <button
                            key={sw.label}
                            type="button"
                            aria-label={sw.label}
                            title={sw.label}
                            onClick={() => setCustomAccentColor(sw.value)}
                            className={cn(
                              "flex size-7 items-center justify-center rounded-full border-2 transition-transform hover:scale-110",
                              active
                                ? "scale-110 border-foreground ring-2 ring-ring/30"
                                : "border-white shadow-xs",
                            )}
                            style={{ background: sw.swatch }}
                          >
                            {active ? (
                              <Check className="size-3.5 text-white drop-shadow-xs" />
                            ) : null}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-3 border-t border-border/60 pt-3 sm:border-t-0 sm:border-l sm:pt-0 sm:pl-4">
                    <div>
                      <p className="text-xs font-semibold text-foreground">
                        Header photo
                      </p>
                      <p className="text-[11px] text-muted-foreground">
                        {answers.country === "eu-dach"
                          ? "Optional in EU"
                          : "Off by default"}
                      </p>
                    </div>
                    <Switch
                      aria-label="Include profile photo slot"
                      checked={effectiveShowPhoto}
                      onCheckedChange={(checked) => setCustomShowPhoto(checked)}
                    />
                  </div>
                </div>

                <div className="space-y-2.5 border-t border-border/70 pt-5">
                  <h2 className="text-sm font-semibold text-foreground">
                    Toggle sections to include in your starter Master CV
                  </h2>
                  <div className="flex flex-wrap gap-2">
                    {HIGHLIGHT_OPTIONS.map((opt) => {
                      const active = (answers.highlights ?? []).includes(
                        opt.id,
                      );
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => toggleHighlight(opt.id)}
                          className={cn(
                            "inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-medium transition-all hover:scale-[1.02]",
                            active
                              ? "border-primary bg-primary text-primary-foreground shadow-2xs"
                              : "border-border/80 bg-white text-foreground/85 hover:border-foreground/30",
                          )}
                        >
                          {active ? <Check className="size-3" /> : null}
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="flex items-center justify-between pt-1">
                  <Button
                    type="button"
                    variant="outline"
                    className="rounded-xl"
                    onClick={() => setStep(2)}
                  >
                    <ArrowLeft className="size-4" />
                    Back
                  </Button>
                  <Button
                    type="button"
                    className="rounded-xl px-6 font-semibold"
                    onClick={() => setStep(4)}
                  >
                    See suggested templates
                    <ArrowRight className="size-4" />
                  </Button>
                </div>
              </Card>
            ) : null}
          </div>

          {/* Right Sticky Live Resume Blueprint & Top-Match Preview */}
          <aside
            data-testid="onboarding-live-blueprint"
            className="space-y-3.5 rounded-2xl border border-border/80 bg-white p-4 shadow-xs lg:sticky lg:top-20"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <span className="size-2 animate-pulse rounded-full bg-emerald-500" />
                <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Live Blueprint Preview
                </span>
              </div>
              <Badge variant="secondary" className="rounded-full text-[10px]">
                {recommendation.regionalSummary.pageSize} ·{" "}
                {activeLiveMatch.preset.atsCompatibility === "strict"
                  ? "Strict ATS"
                  : "Modern ATS"}
              </Badge>
            </div>

            {/* Interactive Top-3 Match Switcher Tabs */}
            <div
              role="group"
              aria-label="Preview top matches"
              className="grid grid-cols-3 gap-1 rounded-xl bg-muted/60 p-1"
            >
              {recommendation.topMatches.map((match, idx) => {
                const isSelected = livePreviewRank === idx;
                return (
                  <button
                    key={match.preset.id}
                    type="button"
                    onClick={() => setLivePreviewRank(idx as 0 | 1 | 2)}
                    className={cn(
                      "truncate rounded-lg px-2 py-1.5 text-[11px] font-medium transition-all",
                      isSelected
                        ? "bg-white font-semibold text-foreground shadow-2xs"
                        : "text-muted-foreground hover:text-foreground",
                    )}
                    title={match.preset.name}
                  >
                    #{idx + 1} {match.preset.name.split(" ")[0]}
                  </button>
                );
              })}
            </div>

            {/* Real-Time Rendered Live Mini CV */}
            <div className="group relative rounded-xl bg-muted/45 p-3">
              <ScaledCvThumbnail
                fitSampleToPage
                document={liveBlueprintDoc}
                templateId={activeLiveMatch.preset.id}
                styleOverrides={effectiveOverrides}
                showBottomFade={false}
                initialScale={0.39}
                className="shadow-sm ring-1 ring-black/[0.08] transition-all duration-200"
              />
              <button
                type="button"
                onClick={() => setPreviewPreset(activeLiveMatch.preset)}
                className="absolute right-5 bottom-5 inline-flex items-center gap-1 rounded-full bg-white/95 px-2.5 py-1 text-[11px] font-semibold text-foreground shadow-sm ring-1 ring-black/10 transition-transform hover:scale-105"
              >
                <Eye className="size-3" />
                Zoom
              </button>
            </div>

            {/* Live Match Explanation & Auto-Ordered Sections */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <p className="truncate text-sm font-bold text-foreground">
                  {activeLiveMatch.preset.name}
                </p>
                <span className="shrink-0 text-[11px] font-medium text-emerald-700">
                  {activeLiveMatch.matchLabel}
                </span>
              </div>
              <p className="text-xs leading-relaxed text-muted-foreground">
                {activeLiveMatch.reasons[0]}
              </p>

              <div className="space-y-1.5 border-t border-border/70 pt-2.5">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  Starter Sections ({recommendation.suggestedSections.length})
                </p>
                <div className="flex flex-wrap gap-1">
                  {recommendation.suggestedSections.map((sec, idx) => (
                    <Badge
                      key={sec}
                      variant="outline"
                      className="rounded-full bg-muted/35 px-2 py-0 text-[10px] font-medium text-foreground/85"
                    >
                      {idx + 1}. {SECTION_LABELS[sec]}
                    </Badge>
                  ))}
                </div>
              </div>

              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={submitting}
                className="w-full rounded-xl text-xs font-semibold"
                onClick={() => setStep(4)}
              >
                Compare all suggested templates
                <ArrowRight className="size-3.5" />
              </Button>
            </div>
          </aside>
        </div>
      ) : null}

      {/* Step 4: Suggested Templates + Non-Binding All 24 Templates Live Grid */}
      {step === 4 ? (
        <div className="space-y-7 animate-in fade-in-0 slide-in-from-bottom-1 duration-200">
          {/* Regional & Track Auto-Settings Banner */}
          <Card
            data-testid="onboarding-regional-summary"
            className="space-y-4 rounded-2xl border-border/80 bg-white p-5 shadow-xs sm:p-6"
          >
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <div className="space-y-1">
                <div className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[var(--studio-accent)]">
                  <Sparkles className="size-3.5" />
                  Tailored Suggestions (Non-Binding)
                </div>
                <h1 className="text-2xl font-bold tracking-tight">
                  Top suggested templates for your profile
                </h1>
                <p className="text-sm text-muted-foreground">
                  Previewed live with a{" "}
                  <strong className="text-foreground">
                    {sampleProfile.label}
                  </strong>{" "}
                  sample CV. Pick any suggestion below or expand all 24
                  templates — you are never locked in.
                </p>
              </div>
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="shrink-0 rounded-xl"
                onClick={() => setStep(1)}
              >
                <ArrowLeft className="size-3.5" />
                Adjust answers
              </Button>
            </div>

            <div className="grid gap-3 rounded-xl border border-border/70 bg-muted/35 p-3.5 text-xs sm:grid-cols-3">
              <div>
                <span className="font-semibold text-foreground">
                  Regional Paper Format
                </span>
                <p className="mt-0.5 text-muted-foreground">
                  {recommendation.regionalSummary.pageSize === "Letter"
                    ? "US Letter (8.5 × 11 in)"
                    : "A4 (210 × 297 mm)"}
                </p>
              </div>
              <div>
                <span className="font-semibold text-foreground">
                  Photo Default
                </span>
                <p className="mt-0.5 text-muted-foreground">
                  {effectiveShowPhoto
                    ? "Photo enabled in header"
                    : recommendation.regionalSummary.photoPolicy}
                </p>
              </div>
              <div>
                <span className="font-semibold text-foreground">
                  Starter Section Order
                </span>
                <p className="mt-0.5 text-muted-foreground">
                  {recommendation.suggestedSections
                    .map((s) => SECTION_LABELS[s])
                    .join(" → ")}
                </p>
              </div>
            </div>

            <ul className="space-y-1 text-xs text-muted-foreground">
              {recommendation.regionalTips.map((tip) => (
                <li key={tip} className="flex items-start gap-2">
                  <ShieldCheck className="mt-0.5 size-3.5 shrink-0 text-emerald-600" />
                  <span>{tip}</span>
                </li>
              ))}
            </ul>
          </Card>

          {/* Top 3 Suggested Templates */}
          <section
            data-testid="onboarding-suggested-templates"
            className="grid gap-6 lg:grid-cols-3"
          >
            {recommendation.topMatches.map((item, idx) => (
              <article
                key={item.preset.id}
                data-suggested-template={item.preset.id}
                className={cn(
                  "group flex flex-col overflow-hidden rounded-2xl border bg-white shadow-xs transition-all hover:-translate-y-0.5 hover:shadow-md",
                  idx === 0
                    ? "border-primary/50 ring-2 ring-primary/15"
                    : "border-border/80",
                )}
              >
                <div className="flex items-center justify-between gap-2 border-b border-border/60 bg-white px-4 py-2.5">
                  <Badge
                    className={cn(
                      "rounded-full px-2.5 py-0.5 text-[11px] font-semibold shadow-2xs",
                      idx === 0
                        ? "bg-primary text-primary-foreground"
                        : "bg-muted text-foreground",
                    )}
                  >
                    {item.matchLabel}
                  </Badge>
                  <Badge
                    variant="secondary"
                    className={cn(
                      "rounded-full text-[10px]",
                      item.preset.atsCompatibility === "strict"
                        ? "bg-emerald-50 text-emerald-800"
                        : "bg-amber-50 text-amber-900",
                    )}
                  >
                    {item.preset.atsCompatibility === "strict"
                      ? "Strict ATS"
                      : "Modern ATS"}
                  </Badge>
                </div>

                <div className="bg-muted/45 p-4 pb-3">
                  <ScaledCvThumbnail
                fitSampleToPage
                    document={interactivePreviewDoc}
                    templateId={item.preset.id}
                    styleOverrides={effectiveOverrides}
                    showBottomFade={false}
                    initialScale={0.38}
                    className="shadow-sm ring-1 ring-black/[0.08]"
                  />
                </div>

                <div className="flex flex-1 flex-col justify-between gap-4 p-4">
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <h2 className="text-base font-bold text-foreground">
                        {item.preset.name}
                      </h2>
                      <span className="text-[11px] font-medium text-muted-foreground">
                        {recommendation.regionalSummary.pageSize}
                      </span>
                    </div>

                    <ul className="space-y-1.5 text-xs text-muted-foreground">
                      {item.reasons.map((reason) => (
                        <li key={reason} className="flex items-start gap-1.5">
                          <CheckCircle2 className="mt-0.5 size-3.5 shrink-0 text-emerald-600" />
                          <span>{reason}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="flex items-center gap-2 pt-1">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      className="h-9 rounded-xl px-3 text-xs"
                      onClick={() => setPreviewPreset(item.preset)}
                    >
                      <Eye className="size-3.5" />
                      Preview
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      disabled={submitting}
                      className="h-9 flex-1 rounded-xl text-xs font-semibold"
                      onClick={() => void handleSelectTemplate(item.preset)}
                    >
                      Start with {item.preset.name}
                    </Button>
                  </div>
                </div>
              </article>
            ))}
          </section>

          {/* Non-Binding Full 24-Template Freedom Section */}
          <Card className="space-y-5 rounded-2xl border-border/80 bg-white p-5 shadow-xs sm:p-6">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="space-y-0.5">
                <h2 className="text-base font-bold text-foreground">
                  Prefer a different look? All 24 templates are yours to pick
                </h2>
                <p className="text-xs text-muted-foreground">
                  Suggestions are purely helpful starting points. Expand the
                  other {recommendation.otherTemplates.length} templates below
                  or switch anytime inside the editor.
                </p>
              </div>
              <Button
                type="button"
                variant="outline"
                className="shrink-0 rounded-xl text-xs font-semibold"
                onClick={() => setShowAllTemplates((prev) => !prev)}
              >
                <LayoutGrid className="size-3.5" />
                {showAllTemplates
                  ? "Hide other templates"
                  : `Browse all ${
                      recommendation.topMatches.length +
                      recommendation.otherTemplates.length
                    } templates`}
                {showAllTemplates ? (
                  <ChevronUp className="size-3.5" />
                ) : (
                  <ChevronDown className="size-3.5" />
                )}
              </Button>
            </div>

            {showAllTemplates ? (
              <div
                data-testid="onboarding-other-templates"
                className="grid gap-5 pt-2 sm:grid-cols-2 lg:grid-cols-3"
              >
                {recommendation.otherTemplates.map((preset) => (
                  <article
                    key={preset.id}
                    data-other-template={preset.id}
                    className="flex flex-col overflow-hidden rounded-2xl border border-border/80 bg-white shadow-2xs transition-all hover:shadow-md"
                  >
                    <div className="bg-muted/40 p-3.5">
                      <ScaledCvThumbnail
                fitSampleToPage
                        document={interactivePreviewDoc}
                        templateId={preset.id}
                        styleOverrides={effectiveOverrides}
                        showBottomFade={false}
                        initialScale={0.34}
                      />
                    </div>
                    <div className="flex flex-1 flex-col justify-between gap-3 p-3.5">
                      <div className="space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <h3 className="text-sm font-semibold text-foreground">
                            {preset.name}
                          </h3>
                          <Badge
                            variant="secondary"
                            className="rounded-full text-[10px]"
                          >
                            {preset.atsCompatibility === "strict"
                              ? "Strict ATS"
                              : "Modern ATS"}
                          </Badge>
                        </div>
                        <p className="line-clamp-2 text-xs text-muted-foreground">
                          {preset.summary}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          className="h-8 rounded-xl px-2.5 text-xs"
                          onClick={() => setPreviewPreset(preset)}
                        >
                          <Eye className="size-3.5" />
                          Preview
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="secondary"
                          disabled={submitting}
                          className="h-8 flex-1 rounded-xl text-xs font-semibold"
                          onClick={() => void handleSelectTemplate(preset)}
                        >
                          Use {preset.name}
                        </Button>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            ) : null}
          </Card>
        </div>
      ) : null}

      {/* Full-Size Live Preview Modal */}
      <Dialog
        open={Boolean(previewPreset)}
        onOpenChange={(open) => {
          if (!open) setPreviewPreset(null);
        }}
      >
        {previewPreset ? (
          <DialogContent className="max-h-[92vh] sm:max-w-4xl overflow-y-auto rounded-2xl bg-white p-0">
            <div className="sticky top-0 z-10 flex flex-wrap items-center justify-between gap-3 border-b border-border/80 bg-white/95 px-6 py-4 backdrop-blur-xs">
              <DialogHeader className="space-y-0.5 pr-8 text-left">
                <DialogTitle className="text-lg font-bold">
                  {previewPreset.name} ·{" "}
                  {recommendation.regionalSummary.pageSize}
                </DialogTitle>
                <DialogDescription className="text-xs">
                  {previewPreset.summary}
                </DialogDescription>
              </DialogHeader>
              <Button
                type="button"
                size="sm"
                disabled={submitting}
                className="h-9 rounded-xl px-4 text-xs font-semibold"
                onClick={() => void handleSelectTemplate(previewPreset)}
              >
                Start with {previewPreset.name}
                <ArrowRight className="size-3.5" />
              </Button>
            </div>
            <div className="bg-muted/45 p-4 sm:p-6">
              <div className="mx-auto max-w-[680px]">
                <ScaledCvThumbnail
                fitSampleToPage
                  document={interactivePreviewDoc}
                  templateId={previewPreset.id}
                  styleOverrides={effectiveOverrides}
                  showBottomFade={false}
                  initialScale={0.82}
                  className="shadow-lg ring-1 ring-black/10"
                />
              </div>
            </div>
          </DialogContent>
        ) : null}
      </Dialog>

      {/* Signed-In Existing Master CV Safe Chooser */}
      <Dialog
        open={Boolean(applyPreset)}
        onOpenChange={(open) => {
          if (!open) setApplyPreset(null);
        }}
      >
        {applyPreset ? (
          <DialogContent className="sm:max-w-md rounded-2xl bg-white p-6">
            <DialogHeader>
              <DialogTitle>Apply {applyPreset.name} safely</DialogTitle>
              <DialogDescription>
                You already have a saved Master CV. Choose how to apply your
                chosen template and regional settings without losing any data.
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-2.5 py-2">
              <button
                type="button"
                disabled={submitting}
                onClick={() => void handleApplyToExistingMaster(applyPreset)}
                className="flex w-full items-start gap-3 rounded-xl border border-border/80 bg-white p-3.5 text-left transition-colors hover:border-primary/50 hover:bg-muted/30"
              >
                <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                  <PenLine className="size-4" />
                </span>
                <div className="space-y-0.5">
                  <p className="text-sm font-semibold text-foreground">
                    Apply template &amp; regional format to Master CV
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Keeps every section and entry in your Master CV while
                    switching to {applyPreset.name} (
                    {recommendation.regionalSummary.pageSize}).
                  </p>
                </div>
              </button>

              <button
                type="button"
                disabled={submitting}
                onClick={() =>
                  void handleCreateVersionFromExistingMaster(applyPreset)
                }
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
                    Creates a fresh snapshot from your Master CV styled with{" "}
                    {applyPreset.name} ({recommendation.regionalSummary.pageSize}
                    ).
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
    </div>
  );
}
