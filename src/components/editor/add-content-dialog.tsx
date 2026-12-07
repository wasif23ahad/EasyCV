"use client";

import Link from "next/link";
import {
  Award,
  BadgeCheck,
  BookOpen,
  Briefcase,
  FileUp,
  FolderKanban,
  Globe,
  GraduationCap,
  Heart,
  HeartHandshake,
  Layers,
  Plus,
  Sparkles,
  UserRound,
  Users,
  Wrench,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { CvSection, CvSectionType } from "@/lib/cv/schema";

interface CatalogPreset {
  key: string;
  type: CvSectionType;
  title: string;
  description: string;
  icon: typeof Briefcase;
  multiHint?: boolean;
}

const SECTION_CATALOG: readonly CatalogPreset[] = [
  {
    key: "summary",
    type: "summary",
    title: "Profile / Summary",
    description: "Role-tailored career overview; keep multiple variants hidden.",
    icon: UserRound,
  },
  {
    key: "experience",
    type: "experience",
    title: "Experience",
    description: "Jobs, internships, and quantified impact bullets.",
    icon: Briefcase,
  },
  {
    key: "projects",
    type: "projects",
    title: "Projects",
    description: "Engineering, product, or research builds with tech stacks.",
    icon: FolderKanban,
  },
  {
    key: "skills",
    type: "skills",
    title: "Skills",
    description: "Add multiple skill sections (e.g. Core Stack, Agentic AI).",
    icon: Wrench,
    multiHint: true,
  },
  {
    key: "education",
    type: "education",
    title: "Education",
    description: "Degrees, universities, coursework, and GPA/CGPA.",
    icon: GraduationCap,
  },
  {
    key: "certifications",
    type: "certifications",
    title: "Certifications",
    description: "Licenses, cloud credentials, and verification links.",
    icon: BadgeCheck,
  },
  {
    key: "publications",
    type: "publications",
    title: "Publications",
    description: "Papers, articles, patents, and conference talks.",
    icon: BookOpen,
  },
  {
    key: "awards",
    type: "awards",
    title: "Awards",
    description: "Honors, scholarships, and competition placements.",
    icon: Award,
  },
  {
    key: "languages",
    type: "languages",
    title: "Languages",
    description: "Spoken languages with proficiency levels.",
    icon: Globe,
  },
  {
    key: "volunteering",
    type: "volunteering",
    title: "Volunteering",
    description: "Community leadership, mentoring, and pro-bono roles.",
    icon: HeartHandshake,
  },
  {
    key: "custom-courses",
    type: "custom",
    title: "Courses & Training",
    description: "Specialized bootcamps, workshops, and technical training.",
    icon: Sparkles,
  },
  {
    key: "custom-extracurricular",
    type: "custom",
    title: "Extracurricular Activities",
    description: "Clubs, hackathons, student leadership, and events.",
    icon: Users,
  },
  {
    key: "custom-references",
    type: "custom",
    title: "References",
    description: "Professional or academic referees with contact details.",
    icon: UserRound,
  },
  {
    key: "custom-interests",
    type: "custom",
    title: "Interests",
    description: "Personal hobbies and areas of curiosity.",
    icon: Heart,
  },
  {
    key: "custom-blank",
    type: "custom",
    title: "Custom Section",
    description: "Flexible section for any extra expertise or skill matrix.",
    icon: Layers,
    multiHint: true,
  },
];

export interface AddContentDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  existingSections: readonly CvSection[];
  onAddSection: (type: CvSectionType, customTitle?: string) => void;
  showImportLink?: boolean;
}

export function AddContentDialog({
  open,
  onOpenChange,
  existingSections,
  onAddSection,
  showImportLink = true,
}: AddContentDialogProps) {
  const countByType = new Map<CvSectionType, number>();
  for (const sec of existingSections) {
    countByType.set(sec.type, (countByType.get(sec.type) ?? 0) + 1);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[85vh] sm:max-w-3xl overflow-y-auto rounded-2xl bg-white p-6">
        <DialogHeader>
          <DialogTitle className="text-xl font-bold tracking-tight">
            Add Content
          </DialogTitle>
          <DialogDescription className="text-sm">
            Add any section to your resume — including multiple{" "}
            <strong>Skills</strong> or <strong>Custom</strong> sections with
            their own titles and layouts.
          </DialogDescription>
        </DialogHeader>

        {showImportLink ? (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border/80 bg-muted/45 px-4 py-3">
            <div className="space-y-0.5">
              <p className="text-sm font-semibold text-foreground">
                Have an existing resume PDF or DOCX?
              </p>
              <p className="text-xs text-muted-foreground">
                Extract your existing sections into your Master CV and review
                every field before saving.
              </p>
            </div>
            <Button size="sm" variant="outline" className="rounded-xl bg-white" asChild>
              <Link href="/import" onClick={() => onOpenChange(false)}>
                <FileUp className="size-3.5" />
                Import resume
              </Link>
            </Button>
          </div>
        ) : null}

        <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
          {SECTION_CATALOG.map((item) => {
            const Icon = item.icon;
            const existingCount =
              item.type === "custom" ? 0 : (countByType.get(item.type) ?? 0);

            return (
              <button
                key={item.key}
                type="button"
                onClick={() => {
                  const titleOverride =
                    item.key.startsWith("custom-") && item.key !== "custom-blank"
                      ? item.title
                      : item.type === "skills" && existingCount > 0
                        ? `Skills ${existingCount + 1}`
                        : undefined;
                  onAddSection(item.type, titleOverride);
                  onOpenChange(false);
                }}
                className="group flex flex-col items-start gap-2 rounded-xl border border-border/80 bg-white p-3.5 text-left transition-all hover:border-foreground/35 hover:bg-muted/35 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <div className="flex w-full items-center justify-between gap-2">
                  <span className="flex size-8 items-center justify-center rounded-lg bg-muted/70 text-foreground/85 transition-colors group-hover:bg-primary group-hover:text-primary-foreground">
                    <Icon className="size-4" aria-hidden="true" />
                  </span>
                  {existingCount > 0 ? (
                    <Badge
                      variant="secondary"
                      className="rounded-full text-[10px] font-medium"
                    >
                      {existingCount} added · + Add another
                    </Badge>
                  ) : item.multiHint ? (
                    <Badge
                      variant="outline"
                      className="rounded-full text-[10px] text-muted-foreground"
                    >
                      <Plus className="size-2.5" />
                      Multi-section
                    </Badge>
                  ) : null}
                </div>
                <div className="space-y-0.5">
                  <p className="text-sm font-semibold text-foreground">
                    {item.title}
                  </p>
                  <p className="text-xs leading-relaxed text-muted-foreground">
                    {item.description}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </DialogContent>
    </Dialog>
  );
}
