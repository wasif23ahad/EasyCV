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

const TRACK_OPTIONS: ReadonlyArray<{
  id: ResumeTrack;
  label: string;
  description: string;
  icon: typeof Briefcase;
}> = [
  {
    id: "professional",
    label: "Professional / Industry Resume",
    description:
      "Roles across software, product, design, finance, marketing, or operations.",
    icon: Briefcase,
  },
  {
    id: "academic",
    label: "Academic / Research CV",
    description:
      "Ph.D., postdoc, faculty, grants, teaching, and peer-reviewed publications.",
    icon: BookOpen,
  },
  {
    id: "executive",
    label: "Executive / Leadership",
    description:
      "Director, VP, C-Suite, or strategic advisory roles highlighting P&L and scope.",
    icon: TrendingUp,
  },
  {
    id: "student",
    label: "Student / Entry-Level",
    description:
      "Internships, recent graduates, coursework, and standout technical projects.",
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
  {
    id: "us-ca",
    label: "United States & Canada",
    formatBadge: "US Letter · No Photo",
    hint: "Strict ATS single-column or structured linear format expected.",
  },
  {
    id: "uk-ie",
    label: "United Kingdom & Ireland",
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
}> = [
  {
    id: "no-preference",
    label: "Suggest the best fit",
    badge: "Recommended",
    description:
      "Rank templates automatically from your track, job field, and country.",
  },
  {
    id: "ats-first",
    label: "Maximum ATS Compatibility",
    badge: "Single-Column",
    description:
      "Pure linear single-column flow built for legacy and strict ATS scanners.",
  },
  {
    id: "balanced",
    label: "Balanced Two-Column Mix",
    badge: "Strict ATS DOM",
    description:
      "Full-width header over an asymmetric main + skills/education split.",
  },
  {
    id: "modern-sidebar",
    label: "Modern Editorial Sidebar",
    badge: "Modern ATS",
    description:
      "Tinted left or right credentials rail paired with a clean narrative column.",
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

const STEP_LABELS = [
  "Resume Goal",
  "Field & Country",
  "Style & Focus",
  "Templates",
] as const;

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
    const styleOverrides = recommendation.recommendedOverrides;

    if (!isAuthenticated) {
      const starterDoc = createGuidedStarterDocument(answers);
      saveGuestDraft({
        document: starterDoc,
        templateId: preset.id,
        styleOverrides,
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

    // Signed-in user with empty Master CV: create it directly with tailored starter sections & regional defaults
    setSubmitting(true);
    try {
      const starterDoc = createGuidedStarterDocument(answers, userHints);
      const response = await fetch("/api/v1/master-cv", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          document: starterDoc,
          templateId: preset.id,
          styleOverrides,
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
        ...recommendation.recommendedOverrides,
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
          styleOverrides: recommendation.recommendedOverrides,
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

  return (
    <div className="space-y-7">
      {/* Top Progress Stepper + Escape Hatch */}
      <div className="flex flex-col gap-4 rounded-2xl border border-border/80 bg-white p-4 shadow-xs sm:flex-row sm:items-center sm:justify-between sm:px-6">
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
                    "inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium transition-colors",
                    active
                      ? "bg-primary text-primary-foreground shadow-2xs"
                      : completed
                        ? "bg-emerald-50 text-emerald-800 hover:bg-emerald-100"
                        : "bg-muted/70 text-muted-foreground hover:text-foreground",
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
            <Button size="sm" variant="outline" className="rounded-xl text-xs" asChild>
              <Link href="/import">
                <FileUp className="size-3.5" />
                Import PDF / DOCX
              </Link>
            </Button>
          ) : null}
          <Button size="sm" variant="ghost" className="rounded-xl text-xs" asChild>
            <Link href={skipHref}>
              {isAuthenticated ? "Skip to dashboard" : "Skip to editor"}
            </Link>
          </Button>
        </div>
      </div>

      {/* Step 1: Resume Track & Experience Level */}
      {step === 1 ? (
        <Card className="space-y-6 rounded-2xl border-border/80 bg-white p-6 shadow-xs sm:p-8">
          <div className="space-y-1.5">
            <p className="text-xs font-semibold uppercase tracking-wider text-[var(--studio-accent)]">
              Step 1 of 4
            </p>
            <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
              What type of resume are you building?
            </h1>
            <p className="text-sm text-muted-foreground">
              This helps us order your starter sections (for example, putting
              Education &amp; Publications first for Academic CVs) and suggest
              the cleanest templates.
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
                  onClick={() =>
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
                    }))
                  }
                  className={cn(
                    "flex items-start gap-3.5 rounded-2xl border p-4 text-left transition-all",
                    selected
                      ? "border-primary bg-primary/[0.04] ring-2 ring-primary/15"
                      : "border-border/80 bg-white hover:border-foreground/30 hover:bg-muted/20",
                  )}
                >
                  <span
                    className={cn(
                      "flex size-10 shrink-0 items-center justify-center rounded-xl",
                      selected
                        ? "bg-primary text-primary-foreground"
                        : "bg-muted/80 text-foreground/80",
                    )}
                  >
                    <Icon className="size-5" />
                  </span>
                  <div className="space-y-0.5">
                    <p className="text-sm font-semibold text-foreground">
                      {opt.label}
                    </p>
                    <p className="text-xs leading-relaxed text-muted-foreground">
                      {opt.description}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>

          <div className="space-y-2.5 border-t border-border/70 pt-5">
            <h2 className="text-sm font-semibold text-foreground">
              What is your current experience stage?
            </h2>
            <div className="grid gap-2.5 sm:grid-cols-4">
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
                      "rounded-xl border px-3.5 py-2.5 text-left transition-all",
                      selected
                        ? "border-primary bg-primary/[0.04] ring-2 ring-primary/15"
                        : "border-border/80 bg-white hover:border-foreground/30",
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

          <div className="flex items-center justify-between pt-2">
            <Button variant="outline" className="rounded-xl" asChild>
              <Link href="/templates">Browse all 18 templates directly</Link>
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

      {/* Step 2: Target Field & Target Country / Region */}
      {step === 2 ? (
        <Card className="space-y-6 rounded-2xl border-border/80 bg-white p-6 shadow-xs sm:p-8">
          <div className="space-y-1.5">
            <p className="text-xs font-semibold uppercase tracking-wider text-[var(--studio-accent)]">
              Step 2 of 4
            </p>
            <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
              Target job field &amp; country
            </h1>
            <p className="text-sm text-muted-foreground">
              Hiring norms vary widely by region and industry. We automatically
              adjust paper size (US Letter vs A4), photo defaults, and ATS
              recommendations.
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
                    onClick={() =>
                      setAnswers((prev) => ({ ...prev, field: opt.id }))
                    }
                    className={cn(
                      "rounded-xl border p-3.5 text-left transition-all",
                      selected
                        ? "border-primary bg-primary/[0.04] ring-2 ring-primary/15"
                        : "border-border/80 bg-white hover:border-foreground/30",
                    )}
                  >
                    <p className="text-sm font-semibold text-foreground">
                      {opt.label}
                    </p>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      {opt.hint}
                    </p>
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
                    onClick={() =>
                      setAnswers((prev) => ({ ...prev, country: opt.id }))
                    }
                    className={cn(
                      "rounded-xl border p-3.5 text-left transition-all",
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

          <div className="flex items-center justify-between pt-2">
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

      {/* Step 3: Layout Preference & Content Highlights */}
      {step === 3 ? (
        <Card className="space-y-6 rounded-2xl border-border/80 bg-white p-6 shadow-xs sm:p-8">
          <div className="space-y-1.5">
            <p className="text-xs font-semibold uppercase tracking-wider text-[var(--studio-accent)]">
              Step 3 of 4
            </p>
            <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
              Visual style &amp; key sections
            </h1>
            <p className="text-sm text-muted-foreground">
              Tell us your preferred layout structure and which sections matter
              most — you can always switch templates or add/remove sections
              later in one click.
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
                  onClick={() =>
                    setAnswers((prev) => ({
                      ...prev,
                      layoutPreference: opt.id,
                    }))
                  }
                  className={cn(
                    "rounded-2xl border p-4 text-left transition-all",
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
                      {opt.badge}
                    </Badge>
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                    {opt.description}
                  </p>
                </button>
              );
            })}
          </div>

          <div className="space-y-2.5 border-t border-border/70 pt-5">
            <h2 className="text-sm font-semibold text-foreground">
              Sections to highlight in your starter Master CV (optional)
            </h2>
            <div className="flex flex-wrap gap-2">
              {HIGHLIGHT_OPTIONS.map((opt) => {
                const active = (answers.highlights ?? []).includes(opt.id);
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => toggleHighlight(opt.id)}
                    className={cn(
                      "inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-medium transition-all",
                      active
                        ? "border-primary bg-primary text-primary-foreground"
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

          <div className="flex items-center justify-between pt-2">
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

      {/* Step 4: Suggested Templates + Non-Binding All 18 Templates Live Grid */}
      {step === 4 ? (
        <div className="space-y-7">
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
                  sample CV. Pick any suggestion below or expand all 18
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
                  {recommendation.regionalSummary.photoPolicy}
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
                    document={sampleProfile.document}
                    templateId={item.preset.id}
                    styleOverrides={recommendation.recommendedOverrides}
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

          {/* Non-Binding Full 18-Template Freedom Section */}
          <Card className="space-y-5 rounded-2xl border-border/80 bg-white p-5 shadow-xs sm:p-6">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="space-y-0.5">
                <h2 className="text-base font-bold text-foreground">
                  Prefer a different look? All 18 templates are yours to pick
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
                        document={sampleProfile.document}
                        templateId={preset.id}
                        styleOverrides={recommendation.recommendedOverrides}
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
                  document={sampleProfile.document}
                  templateId={previewPreset.id}
                  styleOverrides={recommendation.recommendedOverrides}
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
