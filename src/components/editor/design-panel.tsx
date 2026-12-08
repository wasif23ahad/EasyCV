"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  AlignCenter,
  AlignJustify,
  AlignLeft,
  AlignRight,
  ArrowDown,
  ArrowUp,
  ChevronDown,
  Eye,
  EyeOff,
  GripVertical,
  LayoutGrid,
  Minus,
  Pipette,
  Plus,
  RotateCcw,
  Scissors,
  UserRound,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import {
  DATE_FORMATS,
  PAGE_SIZES,
  SKILLS_DISPLAY_STYLES,
  type CvAccentTargets,
  type CvDateFormat,
  type CvPageSize,
  type CvSection,
  type CvStyleOverrides,
  type CvTextAlign,
  type SkillsDisplayStyle,
} from "@/lib/cv/schema";
import {
  SELF_HOSTED_FONTS,
  getTemplateOrDefault,
  listTemplates,
  resolveTemplateStyle,
  type CvTemplatePreset,
  type EntryStyle,
  type HeaderAlignment,
  type HeadingCase,
  type HeadingStyle,
  type LayoutPrimitive,
} from "@/lib/cv/templates";
import { cn } from "@/lib/utils";

const ACCENT_SWATCHES = [
  { hex: "#111827", label: "Ink Black" },
  { hex: "#1b365d", label: "Classic Navy" },
  { hex: "#1e293b", label: "Deep Slate" },
  { hex: "#27272a", label: "Graphite" },
  { hex: "#3f3b37", label: "Warm Charcoal" },
  { hex: "#1f3a34", label: "Deep Pine" },
  { hex: "#334155", label: "Muted Steel" },
  { hex: "#4c1d24", label: "Deep Burgundy" },
] as const;

const EXTRA_PALETTE_SWATCHES = [
  "#0f172a",
  "#1e3a8a",
  "#1d4ed8",
  "#0f4c5c",
  "#14532d",
  "#0f766e",
  "#374151",
  "#475569",
  "#57534e",
  "#5b21b6",
  "#7c2d12",
  "#881337",
  "#92400e",
  "#0369a1",
  "#312e81",
  "#000000",
] as const;

const ANCHOR_ITEMS = [
  { id: "document", label: "Document" },
  { id: "templates", label: "Templates" },
  { id: "layout", label: "Layout" },
  { id: "font-size", label: "Font Size" },
  { id: "spacing", label: "Spacing" },
  { id: "entries", label: "Entries" },
  { id: "headings", label: "Headings" },
  { id: "font", label: "Font" },
  { id: "colors", label: "Colors" },
  { id: "header", label: "Header" },
  { id: "photo", label: "Photo" },
  { id: "links", label: "Links" },
  { id: "footer", label: "Footer" },
  { id: "sections", label: "Sections" },
] as const;

type AnchorId = (typeof ANCHOR_ITEMS)[number]["id"];
type LayoutFilter =
  | "all"
  | "strict"
  | "classic"
  | "header-two-column"
  | "sidebar";

export interface DesignPanelProps {
  templateId: string;
  styleOverrides?: CvStyleOverrides;
  onChangeTemplate: (templateId: string) => void;
  onChangeStyle: (next: CvStyleOverrides | undefined) => void;
  sections?: readonly CvSection[];
  onMoveSection?: (fromIndex: number, toIndex: number) => void;
  onToggleSectionVisible?: (sectionId: string) => void;
  onTogglePageBreak?: (sectionId: string) => void;
  hasPhoto?: boolean;
  extraTemplateAction?: ReactNode;
}

function clampAndRound(value: number, min: number, max: number, step: number) {
  const clamped = Math.min(max, Math.max(min, value));
  const decimals = step < 0.1 ? 2 : step < 1 ? 1 : 0;
  return Number((Math.round(clamped / step) * step).toFixed(decimals));
}

function SteppedSliderControl({
  id,
  label,
  value,
  min,
  max,
  step,
  prefix,
  unit,
  onChange,
}: {
  id: string;
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  prefix?: string;
  unit?: string;
  onChange: (next: number) => void;
}) {
  const stepCount = Math.max(2, Math.min(9, Math.round((max - min) / step)));

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <Label htmlFor={id} className="text-xs font-semibold text-foreground">
          {label}
        </Label>
        <span className="font-mono text-xs text-muted-foreground">
          {prefix ?? ""}
          {value}
          {unit ?? ""}
        </span>
      </div>

      <div className="flex items-center gap-2">
        <div className="relative flex flex-1 items-center rounded-xl bg-muted/85 px-3 py-2.5">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-4 flex justify-between"
          >
            {Array.from({ length: stepCount + 1 }, (_, i) => (
              <span key={i} className="h-2.5 w-px bg-foreground/15" />
            ))}
          </div>
          <Slider
            id={id}
            aria-label={label}
            min={min}
            max={max}
            step={step}
            value={[value]}
            onValueChange={(vals) => {
              const first = vals[0];
              if (typeof first === "number") {
                onChange(clampAndRound(first, min, max, step));
              }
            }}
            className="relative z-10 [&_[data-slot=slider-range]]:bg-indigo-600 [&_[data-slot=slider-thumb]]:h-5 [&_[data-slot=slider-thumb]]:w-4 [&_[data-slot=slider-thumb]]:rounded-md [&_[data-slot=slider-thumb]]:border-indigo-600 [&_[data-slot=slider-thumb]]:bg-indigo-600 [&_[data-slot=slider-track]]:h-1.5 [&_[data-slot=slider-track]]:bg-transparent"
          />
        </div>

        <Button
          type="button"
          size="icon"
          variant="outline"
          className="size-9 shrink-0 rounded-xl bg-white"
          aria-label={`Decrease ${label}`}
          disabled={value <= min}
          onClick={() => onChange(clampAndRound(value - step, min, max, step))}
        >
          <Minus className="size-3.5" />
        </Button>
        <Button
          type="button"
          size="icon"
          variant="outline"
          className="size-9 shrink-0 rounded-xl bg-white"
          aria-label={`Increase ${label}`}
          disabled={value >= max}
          onClick={() => onChange(clampAndRound(value + step, min, max, step))}
        >
          <Plus className="size-3.5" />
        </Button>
      </div>
    </div>
  );
}

function TemplateMiniWireframe({
  preset,
  tall = false,
}: {
  preset: CvTemplatePreset;
  tall?: boolean;
}) {
  const accent = preset.defaultStyle.accentColor;
  const centered = preset.defaultStyle.headerAlignment === "center";
  const sidebarBg = preset.defaultStyle.secondaryBackground ?? "#f1f5f9";
  const isBoxed = preset.defaultStyle.headingStyle === "boxed-tint";

  return (
    <div
      aria-hidden="true"
      className={cn(
        "w-full overflow-hidden rounded-lg border border-black/[0.07] bg-white p-2 shadow-2xs",
        tall ? "h-24" : "h-16",
      )}
    >
      {preset.layout === "classic" ? (
        <div className="space-y-1.5">
          <div className={cn("space-y-0.5", centered && "flex flex-col items-center")}>
            <div className="h-1.5 w-12 rounded-full" style={{ backgroundColor: accent }} />
            <div className="h-1 w-16 rounded-full bg-slate-200" />
          </div>
          {isBoxed ? (
            <div
              className="h-2 w-full rounded-xs"
              style={{ backgroundColor: accent, opacity: 0.14 }}
            />
          ) : (
            <div
              className="h-px w-full"
              style={{ backgroundColor: accent, opacity: 0.45 }}
            />
          )}
          <div className="space-y-1">
            <div className="h-1 w-full rounded-full bg-slate-200" />
            <div className="h-1 w-4/5 rounded-full bg-slate-200" />
            <div className="h-1 w-5/6 rounded-full bg-slate-100" />
            {tall ? <div className="h-1 w-3/4 rounded-full bg-slate-100" /> : null}
          </div>
        </div>
      ) : preset.layout === "header-two-column" ? (
        <div className="space-y-1.5">
          <div className={cn("space-y-0.5", centered && "flex flex-col items-center")}>
            <div className="h-1.5 w-14 rounded-full" style={{ backgroundColor: accent }} />
          </div>
          <div className="grid grid-cols-[1.6fr_1fr] gap-1.5">
            <div className="space-y-1">
              <div className="h-1 w-full rounded-full bg-slate-200" />
              <div className="h-1 w-5/6 rounded-full bg-slate-200" />
              <div className="h-1 w-4/5 rounded-full bg-slate-100" />
            </div>
            <div className="space-y-1 rounded-xs p-1" style={{ backgroundColor: sidebarBg }}>
              <div className="h-1 w-full rounded-full bg-slate-300" />
              <div className="h-1 w-3/4 rounded-full bg-slate-200" />
            </div>
          </div>
        </div>
      ) : preset.layout === "sidebar-left" ? (
        <div className="grid h-full grid-cols-[0.85fr_1.65fr] gap-1.5">
          <div className="space-y-1 rounded-xs p-1" style={{ backgroundColor: sidebarBg }}>
            <div className="h-1.5 w-6 rounded-full" style={{ backgroundColor: accent }} />
            <div className="h-1 w-full rounded-full bg-slate-300" />
            <div className="h-1 w-3/4 rounded-full bg-slate-200" />
          </div>
          <div className="space-y-1">
            <div className="h-1.5 w-10 rounded-full" style={{ backgroundColor: accent }} />
            <div className="h-1 w-full rounded-full bg-slate-200" />
            <div className="h-1 w-5/6 rounded-full bg-slate-200" />
            <div className="h-1 w-4/5 rounded-full bg-slate-100" />
          </div>
        </div>
      ) : (
        <div className="grid h-full grid-cols-[1.65fr_0.85fr] gap-1.5">
          <div className="space-y-1">
            <div className="h-1.5 w-10 rounded-full" style={{ backgroundColor: accent }} />
            <div className="h-1 w-full rounded-full bg-slate-200" />
            <div className="h-1 w-5/6 rounded-full bg-slate-200" />
            <div className="h-1 w-4/5 rounded-full bg-slate-100" />
          </div>
          <div className="space-y-1 rounded-xs p-1" style={{ backgroundColor: sidebarBg }}>
            <div className="h-1.5 w-6 rounded-full" style={{ backgroundColor: accent }} />
            <div className="h-1 w-full rounded-full bg-slate-300" />
            <div className="h-1 w-3/4 rounded-full bg-slate-200" />
          </div>
        </div>
      )}
    </div>
  );
}

function layoutGroupFromPrimitive(layout: LayoutPrimitive): "one" | "two" | "mix" {
  if (layout === "classic") return "one";
  if (layout === "header-two-column") return "mix";
  return "two";
}

const FEATURED_TEMPLATE_IDS = [
  "dhaka-professional",
  "us-focus",
  "canada-modern",
  "dublin-essential",
  "sydney-professional",
  "remote-portfolio",
] as const;

function filterTemplates(
  templates: readonly CvTemplatePreset[],
  filter: LayoutFilter,
) {
  return templates.filter((preset) => {
    if (filter === "all") return true;
    if (filter === "strict") return preset.atsCompatibility === "strict";
    if (filter === "sidebar") {
      return (
        preset.layout === "sidebar-left" || preset.layout === "sidebar-right"
      );
    }
    return preset.layout === filter;
  });
}

export function DesignPanel({
  templateId,
  styleOverrides,
  onChangeTemplate,
  onChangeStyle,
  sections,
  onMoveSection,
  onToggleSectionVisible,
  onTogglePageBreak,
  hasPhoto = false,
  extraTemplateAction,
}: DesignPanelProps) {
  const templates = listTemplates();
  const activePreset = getTemplateOrDefault(templateId);
  const resolved = resolveTemplateStyle(templateId, styleOverrides);

  const [activeAnchor, setActiveAnchor] = useState<AnchorId>("document");
  const [layoutFilter, setLayoutFilter] = useState<LayoutFilter>("all");
  const [showAllInlineTemplates, setShowAllInlineTemplates] = useState(false);
  const [modalFilter, setModalFilter] = useState<LayoutFilter>("all");
  const [browseOpen, setBrowseOpen] = useState(false);
  const [entryAdvOpen, setEntryAdvOpen] = useState(false);
  const [hexDraft, setHexDraft] = useState(resolved.accentColor);
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const sectionRefs = useRef<Partial<Record<AnchorId, HTMLDivElement | null>>>({});

  useEffect(() => {
    setHexDraft(resolved.accentColor);
  }, [resolved.accentColor]);

  // Live IntersectionObserver scroll-spy across all 14 Customize sections
  useEffect(() => {
    if (typeof IntersectionObserver === "undefined") return;
    const elements: Array<{ id: AnchorId; el: HTMLDivElement }> = [];
    for (const item of ANCHOR_ITEMS) {
      const el = sectionRefs.current[item.id];
      if (el) elements.push({ id: item.id, el });
    }
    if (elements.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        const top = visible[0];
        if (top) {
          const anchor = (top.target as HTMLElement).dataset
            .customizeAnchor as AnchorId | undefined;
          if (anchor) setActiveAnchor(anchor);
        }
      },
      { rootMargin: "-12% 0px -65% 0px", threshold: 0.05 },
    );

    for (const item of elements) observer.observe(item.el);
    return () => observer.disconnect();
  }, []);

  const filteredInlineTemplates = filterTemplates(templates, layoutFilter);
  const visibleTemplates = (() => {
    if (layoutFilter !== "all" || showAllInlineTemplates) {
      return filteredInlineTemplates;
    }
    const featured = FEATURED_TEMPLATE_IDS.map((id) =>
      templates.find((t) => t.id === id),
    ).filter((t): t is CvTemplatePreset => Boolean(t));
    if (featured.some((t) => t.id === activePreset.id)) {
      return featured;
    }
    return [activePreset, ...featured.slice(0, 5)];
  })();
  const canExpandInlineTemplates =
    layoutFilter === "all" && filteredInlineTemplates.length > visibleTemplates.length;
  const modalTemplates = filterTemplates(templates, modalFilter);

  function updateOverride<K extends keyof CvStyleOverrides>(
    key: K,
    value: CvStyleOverrides[K],
  ) {
    onChangeStyle({
      ...(styleOverrides ?? {}),
      [key]: value,
    });
  }

  function updateAccentTarget<K extends keyof CvAccentTargets>(
    key: K,
    checked: boolean,
  ) {
    updateOverride("accentTargets", {
      ...(resolved.accentTargets ?? {}),
      [key]: checked,
    });
  }

  function jumpToSection(id: AnchorId) {
    setActiveAnchor(id);
    const el = sectionRefs.current[id];
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }

  function handleColumnModeChange(mode: string) {
    if (!mode) return;
    if (mode === "one" && activePreset.layout !== "classic") {
      onChangeTemplate("classic-academic");
    } else if (
      mode === "two" &&
      activePreset.layout !== "sidebar-left" &&
      activePreset.layout !== "sidebar-right"
    ) {
      onChangeTemplate("harbor-rail");
    } else if (mode === "mix" && activePreset.layout !== "header-two-column") {
      onChangeTemplate("keystone-grid");
    }
  }

  const currentColumnMode = layoutGroupFromPrimitive(activePreset.layout);
  const activeEntryStyle: EntryStyle = resolved.entryStyle ?? "inline";
  const effectiveDateFormat: CvDateFormat =
    resolved.dateFormat ??
    (activeEntryStyle === "academic" ? "MMM YYYY" : "YYYY-MM");
  const activeHeadingCase: HeadingCase =
    resolved.headingCase ??
    (resolved.headingStyle === "underline" ||
    resolved.headingStyle === "accent-bar" ||
    resolved.headingStyle === "left-border"
      ? "capitalize"
      : "uppercase");

  const sansFonts = SELF_HOSTED_FONTS.filter((f) => f.category === "sans");
  const serifFonts = SELF_HOSTED_FONTS.filter((f) => f.category === "serif");
  const monoFonts = SELF_HOSTED_FONTS.filter((f) => f.category === "mono");

  return (
    <div className="grid items-start gap-4 sm:grid-cols-[106px_minmax(0,1fr)]">
      {/* Sticky 14-Section Anchor Jump Rail with Scroll-Spy */}
      <aside
        aria-label="Customize sections"
        data-testid="customize-anchor-rail"
        className="flex gap-1 overflow-x-auto pb-1 sm:sticky sm:top-4 sm:flex-col sm:overflow-visible sm:pb-0"
      >
        {ANCHOR_ITEMS.map((item) => {
          const isCurrent = activeAnchor === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => jumpToSection(item.id)}
              className={cn(
                "shrink-0 rounded-lg px-2.5 py-1.5 text-left text-xs transition-colors sm:rounded-none sm:border-l-2 sm:py-1.5 sm:pl-3",
                isCurrent
                  ? "bg-white font-semibold text-indigo-700 sm:border-indigo-600 sm:bg-transparent"
                  : "text-muted-foreground hover:text-foreground sm:border-transparent",
              )}
            >
              {item.label}
            </button>
          );
        })}
      </aside>

      {/* Stacked Customize Cards */}
      <div className="space-y-4">
        {/* 1. Document Settings */}
        <div
          data-customize-anchor="document"
          ref={(el) => {
            sectionRefs.current.document = el;
          }}
          className="scroll-mt-4"
        >
          <Card className="rounded-2xl border-border/80 bg-white shadow-xs">
            <CardHeader className="pb-3">
              <CardTitle className="text-lg">Document Settings</CardTitle>
              <CardDescription className="text-xs">
                Paper format and date formatting across Live Preview and PDF.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label
                    htmlFor="design-page-size"
                    className="text-xs font-semibold"
                  >
                    Page format
                  </Label>
                  <Select
                    value={resolved.pageSize}
                    onValueChange={(value) =>
                      updateOverride("pageSize", value as CvPageSize)
                    }
                  >
                    <SelectTrigger
                      id="design-page-size"
                      aria-label="Page format"
                      className="h-9 w-full rounded-xl bg-white text-xs font-medium"
                    >
                      <SelectValue placeholder="Choose page format" />
                    </SelectTrigger>
                    <SelectContent>
                      {PAGE_SIZES.map((size) => (
                        <SelectItem key={size} value={size} className="text-xs">
                          {size === "A4"
                            ? "A4 (210 × 297 mm)"
                            : "US Letter (8.5 × 11 in)"}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1.5">
                  <Label
                    htmlFor="design-date-format"
                    className="text-xs font-semibold"
                  >
                    Date format
                  </Label>
                  <Select
                    value={effectiveDateFormat}
                    onValueChange={(value) =>
                      updateOverride("dateFormat", value as CvDateFormat)
                    }
                  >
                    <SelectTrigger
                      id="design-date-format"
                      aria-label="Date format"
                      className="h-9 w-full rounded-xl bg-white text-xs font-medium"
                    >
                      <SelectValue placeholder="Choose date format" />
                    </SelectTrigger>
                    <SelectContent>
                      {DATE_FORMATS.map((fmt) => (
                        <SelectItem key={fmt} value={fmt} className="text-xs">
                          {fmt === "MMM YYYY"
                            ? "Jun 2026 (MMM YYYY)"
                            : fmt === "MMMM YYYY"
                              ? "June 2026 (MMMM YYYY)"
                              : fmt === "MM/YYYY"
                                ? "06/2026 (MM/YYYY)"
                                : "2026-06 (YYYY-MM)"}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="flex items-center justify-between gap-2 rounded-xl bg-muted/60 px-3 py-2 text-xs">
                <span className="text-muted-foreground">Active template</span>
                <span className="font-semibold text-foreground">
                  {activePreset.name} ·{" "}
                  {activePreset.atsCompatibility === "strict"
                    ? "Strict ATS"
                    : "Modern ATS"}
                </span>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* 2. Design Templates + Browse All Modal */}
        <div
          data-customize-anchor="templates"
          ref={(el) => {
            sectionRefs.current.templates = el;
          }}
          className="scroll-mt-4"
        >
          <Card className="rounded-2xl border-border/80 bg-white shadow-xs">
            <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-2 space-y-0 pb-3">
              <div>
                <CardTitle className="text-lg">Design Templates</CardTitle>
                <CardDescription className="text-xs">
                  {templates.length} recruiter-tested templates — pixel-exact
                  from editor to PDF.
                </CardDescription>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                {extraTemplateAction}
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="h-8 rounded-xl bg-white text-xs"
                  onClick={() => setBrowseOpen(true)}
                >
                  <LayoutGrid className="size-3.5" />
                  Browse templates
                </Button>
              </div>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex flex-wrap gap-1.5">
                {(
                  [
                    ["all", "All"],
                    ["strict", "Strict ATS"],
                    ["classic", "Single-Column"],
                    ["header-two-column", "Mix"],
                    ["sidebar", "Sidebar"],
                  ] as const
                ).map(([key, label]) => (
                  <Button
                    key={key}
                    type="button"
                    size="sm"
                    variant={layoutFilter === key ? "default" : "outline"}
                    className="h-7 rounded-full px-3 text-xs"
                    onClick={() => setLayoutFilter(key)}
                  >
                    {label}
                  </Button>
                ))}
              </div>

              <div className="grid gap-2.5 sm:grid-cols-2">
                {visibleTemplates.map((preset) => {
                  const selected = preset.id === activePreset.id;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      data-template-option={preset.id}
                      onClick={() => onChangeTemplate(preset.id)}
                      className={cn(
                        "flex flex-col gap-2 rounded-xl border p-2.5 text-left transition-all",
                        selected
                          ? "border-indigo-600 bg-indigo-50/45 ring-2 ring-indigo-600/20"
                          : "border-border/80 bg-white hover:border-foreground/30 hover:bg-muted/30",
                      )}
                    >
                      <TemplateMiniWireframe preset={preset} />
                      <div className="flex items-center justify-between gap-1.5">
                        <span className="truncate text-xs font-semibold text-foreground">
                          {preset.name}
                        </span>
                        <Badge
                          variant={
                            preset.atsCompatibility === "strict"
                              ? "secondary"
                              : "outline"
                          }
                          className={cn(
                            "px-1.5 py-0 text-[10px]",
                            preset.atsCompatibility === "strict"
                              ? "bg-emerald-50 text-emerald-800"
                              : "border-amber-300 bg-amber-50 text-amber-900",
                          )}
                        >
                          {preset.atsCompatibility === "strict"
                            ? "Strict ATS"
                            : "Modern ATS"}
                        </Badge>
                      </div>
                    </button>
                  );
                })}
              </div>

              {layoutFilter === "all" &&
              (canExpandInlineTemplates || showAllInlineTemplates) ? (
                <div className="flex justify-center pt-1">
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    className="h-8 rounded-xl text-xs text-muted-foreground hover:text-foreground"
                    onClick={() => setShowAllInlineTemplates((prev) => !prev)}
                  >
                    {showAllInlineTemplates
                      ? "Show featured templates (6)"
                      : `Show all ${templates.length} templates`}
                  </Button>
                </div>
              ) : null}
            </CardContent>
          </Card>
        </div>

        {/* 3. Layout, Column Ratio & Page Breaks */}
        <div
          data-customize-anchor="layout"
          ref={(el) => {
            sectionRefs.current.layout = el;
          }}
          className="scroll-mt-4"
        >
          <Card className="rounded-2xl border-border/80 bg-white shadow-xs">
            <CardHeader className="pb-3">
              <CardTitle className="text-lg">Layout</CardTitle>
              <CardDescription className="text-xs">
                Switch column structure, reorder sections, and insert manual
                page breaks.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label className="text-xs font-semibold">Columns</Label>
                <ToggleGroup
                  type="single"
                  value={currentColumnMode}
                  onValueChange={handleColumnModeChange}
                  className="grid w-full grid-cols-3 gap-2"
                >
                  <ToggleGroupItem
                    value="one"
                    variant="outline"
                    className="flex h-auto flex-col gap-1.5 rounded-xl py-3 data-[state=on]:border-indigo-600 data-[state=on]:bg-indigo-50/60 data-[state=on]:text-indigo-700"
                  >
                    <div className="flex w-10 flex-col gap-1" aria-hidden="true">
                      <span className="h-1.5 rounded-xs bg-current opacity-85" />
                      <span className="h-1.5 rounded-xs bg-current opacity-55" />
                      <span className="h-1.5 rounded-xs bg-current opacity-55" />
                    </div>
                    <span className="text-xs font-medium">One</span>
                  </ToggleGroupItem>

                  <ToggleGroupItem
                    value="two"
                    variant="outline"
                    className="flex h-auto flex-col gap-1.5 rounded-xl py-3 data-[state=on]:border-indigo-600 data-[state=on]:bg-indigo-50/60 data-[state=on]:text-indigo-700"
                  >
                    <div
                      className="grid w-10 grid-cols-[1fr_1.6fr] gap-1"
                      aria-hidden="true"
                    >
                      <div className="flex flex-col gap-1">
                        <span className="h-1.5 rounded-xs bg-current opacity-55" />
                        <span className="h-1.5 rounded-xs bg-current opacity-55" />
                        <span className="h-1.5 rounded-xs bg-current opacity-55" />
                      </div>
                      <div className="flex flex-col gap-1">
                        <span className="h-1.5 rounded-xs bg-current opacity-85" />
                        <span className="h-1.5 rounded-xs bg-current opacity-55" />
                        <span className="h-1.5 rounded-xs bg-current opacity-55" />
                      </div>
                    </div>
                    <span className="text-xs font-medium">Two</span>
                  </ToggleGroupItem>

                  <ToggleGroupItem
                    value="mix"
                    variant="outline"
                    className="flex h-auto flex-col gap-1.5 rounded-xl py-3 data-[state=on]:border-indigo-600 data-[state=on]:bg-indigo-50/60 data-[state=on]:text-indigo-700"
                  >
                    <div className="flex w-10 flex-col gap-1" aria-hidden="true">
                      <span className="h-1.5 rounded-xs bg-current opacity-85" />
                      <div className="grid grid-cols-[1.5fr_1fr] gap-1">
                        <span className="h-3 rounded-xs bg-current opacity-55" />
                        <span className="h-3 rounded-xs bg-current opacity-35" />
                      </div>
                    </div>
                    <span className="text-xs font-medium">Mix</span>
                  </ToggleGroupItem>
                </ToggleGroup>
              </div>

              {currentColumnMode !== "one" ? (
                <SteppedSliderControl
                  id="design-column-ratio"
                  label="Secondary Column Width"
                  value={resolved.columnRatio ?? 34}
                  min={28}
                  max={44}
                  step={2}
                  unit="%"
                  onChange={(val) => updateOverride("columnRatio", val)}
                />
              ) : null}

              {sections && sections.length > 0 && onMoveSection ? (
                <div className="space-y-2 pt-1">
                  <Label className="text-xs font-semibold">
                    Change Section Layout &amp; Page Breaks
                  </Label>
                  <div className="flex items-center justify-center gap-2 rounded-xl bg-muted/75 px-3 py-3 text-xs font-semibold text-foreground/80">
                    <UserRound className="size-4 text-muted-foreground" />
                    <span>Personal Details</span>
                  </div>
                  <div className="space-y-1.5">
                    {sections.map((section, idx) => (
                      <div key={section.id} className="space-y-1.5">
                        {section.pageBreakBefore ? (
                          <div className="flex items-center gap-2 px-1 text-[11px] font-medium text-indigo-700">
                            <span className="h-px flex-1 border-t border-dashed border-indigo-400" />
                            <span className="inline-flex items-center gap-1 rounded-full bg-indigo-50 px-2 py-0.5">
                              <Scissors className="size-3" />
                              Page break
                            </span>
                            <span className="h-px flex-1 border-t border-dashed border-indigo-400" />
                          </div>
                        ) : null}

                        <div
                          draggable
                          onDragStart={() => setDragIndex(idx)}
                          onDragOver={(ev) => ev.preventDefault()}
                          onDrop={() => {
                            if (dragIndex !== null && dragIndex !== idx) {
                              onMoveSection(dragIndex, idx);
                            }
                            setDragIndex(null);
                          }}
                          onDragEnd={() => setDragIndex(null)}
                          className={cn(
                            "flex items-center gap-2 rounded-xl border border-border/70 bg-muted/35 px-2.5 py-2 text-xs transition-colors hover:bg-muted/65",
                            section.visible === false && "opacity-50",
                          )}
                        >
                          <GripVertical className="size-3.5 shrink-0 cursor-grab text-muted-foreground" />
                          <span className="min-w-0 flex-1 truncate font-medium text-foreground">
                            {section.title}
                          </span>
                          <div className="flex items-center gap-0.5">
                            {onTogglePageBreak && idx > 0 ? (
                              <Button
                                type="button"
                                size="icon"
                                variant={
                                  section.pageBreakBefore ? "secondary" : "ghost"
                                }
                                className={cn(
                                  "size-6 rounded-md",
                                  section.pageBreakBefore &&
                                    "bg-indigo-100 text-indigo-700",
                                )}
                                title={
                                  section.pageBreakBefore
                                    ? `Remove page break before ${section.title}`
                                    : `Start ${section.title} on a new page`
                                }
                                aria-label={`Toggle page break before ${section.title}`}
                                onClick={() => onTogglePageBreak(section.id)}
                              >
                                <Scissors className="size-3" />
                              </Button>
                            ) : null}
                            <Button
                              type="button"
                              size="icon"
                              variant="ghost"
                              className="size-6 rounded-md"
                              disabled={idx === 0}
                              aria-label={`Reorder ${section.title} up`}
                              onClick={() => onMoveSection(idx, idx - 1)}
                            >
                              <ArrowUp className="size-3" />
                            </Button>
                            <Button
                              type="button"
                              size="icon"
                              variant="ghost"
                              className="size-6 rounded-md"
                              disabled={idx === sections.length - 1}
                              aria-label={`Reorder ${section.title} down`}
                              onClick={() => onMoveSection(idx, idx + 1)}
                            >
                              <ArrowDown className="size-3" />
                            </Button>
                            {onToggleSectionVisible ? (
                              <Button
                                type="button"
                                size="icon"
                                variant="ghost"
                                className="size-6 rounded-md"
                                aria-label={
                                  section.visible === false
                                    ? `Reveal ${section.title}`
                                    : `Conceal ${section.title}`
                                }
                                onClick={() =>
                                  onToggleSectionVisible(section.id)
                                }
                              >
                                {section.visible === false ? (
                                  <EyeOff className="size-3" />
                                ) : (
                                  <Eye className="size-3" />
                                )}
                              </Button>
                            ) : null}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ) : null}
            </CardContent>
          </Card>
        </div>

        {/* 4. Font Size (5 Granular Stepped Controls) */}
        <div
          data-customize-anchor="font-size"
          ref={(el) => {
            sectionRefs.current["font-size"] = el;
          }}
          className="scroll-mt-4"
        >
          <Card className="rounded-2xl border-border/80 bg-white shadow-xs">
            <CardHeader className="pb-3">
              <CardTitle className="text-lg">Font Size</CardTitle>
              <CardDescription className="text-xs">
                Independent stepped scale controls for body text, name, title,
                section headings, and entry headers.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <SteppedSliderControl
                id="design-font-size"
                label="Base Font Size"
                value={resolved.baseFontSizePt}
                min={8.5}
                max={13.5}
                step={0.5}
                unit="pt"
                onChange={(val) => updateOverride("baseFontSizePt", val)}
              />
              <SteppedSliderControl
                id="design-name-size"
                label="Full Name"
                value={resolved.nameSizeBoostPt ?? 10}
                min={4}
                max={18}
                step={1}
                prefix="+"
                unit="pt"
                onChange={(val) => updateOverride("nameSizeBoostPt", val)}
              />
              <SteppedSliderControl
                id="design-headline-size"
                label="Professional Title"
                value={resolved.headlineSizeBoostPt ?? 1}
                min={0}
                max={6}
                step={0.5}
                prefix="+"
                unit="pt"
                onChange={(val) => updateOverride("headlineSizeBoostPt", val)}
              />
              <SteppedSliderControl
                id="design-heading-size"
                label="Section Headings"
                value={resolved.headingSizeBoostPt ?? 1}
                min={-1}
                max={6}
                step={0.5}
                prefix={(resolved.headingSizeBoostPt ?? 1) >= 0 ? "+" : ""}
                unit="pt"
                onChange={(val) => updateOverride("headingSizeBoostPt", val)}
              />
              <SteppedSliderControl
                id="design-entry-title-size"
                label="Entry Header"
                value={resolved.entryTitleSizeBoostPt ?? 0}
                min={0}
                max={4}
                step={0.5}
                prefix="+"
                unit="pt"
                onChange={(val) => updateOverride("entryTitleSizeBoostPt", val)}
              />
            </CardContent>
          </Card>
        </div>

        {/* 5. Spacing */}
        <div
          data-customize-anchor="spacing"
          ref={(el) => {
            sectionRefs.current.spacing = el;
          }}
          className="scroll-mt-4"
        >
          <Card className="rounded-2xl border-border/80 bg-white shadow-xs">
            <CardHeader className="pb-3">
              <CardTitle className="text-lg">Spacing</CardTitle>
              <CardDescription className="text-xs">
                Fine-tune vertical rhythm and page margins for crisp 1–2 page
                balance.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <SteppedSliderControl
                id="design-line-height"
                label="Line Height"
                value={resolved.lineHeight}
                min={1.15}
                max={1.7}
                step={0.05}
                onChange={(val) => updateOverride("lineHeight", val)}
              />
              <SteppedSliderControl
                id="design-section-spacing"
                label="Space Between Sections"
                value={resolved.sectionSpacingMm ?? 4.2}
                min={2.5}
                max={9}
                step={0.5}
                unit="mm"
                onChange={(val) => updateOverride("sectionSpacingMm", val)}
              />
              <SteppedSliderControl
                id="design-margin-h"
                label="Left & Right Margin"
                value={resolved.marginHorizontalMm}
                min={10}
                max={24}
                step={1}
                unit="mm"
                onChange={(val) => updateOverride("marginHorizontalMm", val)}
              />
              <SteppedSliderControl
                id="design-margin-v"
                label="Top & Bottom Margin"
                value={resolved.marginVerticalMm}
                min={10}
                max={24}
                step={1}
                unit="mm"
                onChange={(val) => updateOverride("marginVerticalMm", val)}
              />
            </CardContent>
          </Card>
        </div>

        {/* 6. Entry Layout + Advanced Settings */}
        <div
          data-customize-anchor="entries"
          ref={(el) => {
            sectionRefs.current.entries = el;
          }}
          className="scroll-mt-4"
        >
          <Card className="rounded-2xl border-border/80 bg-white shadow-xs">
            <CardHeader className="pb-3">
              <CardTitle className="text-lg">Entry Layout</CardTitle>
              <CardDescription className="text-xs">
                Configure role/company alignment, date placement, and bullet
                style.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label className="text-xs font-semibold">Structure</Label>
                <ToggleGroup
                  type="single"
                  value={activeEntryStyle}
                  onValueChange={(val) => {
                    if (val === "inline" || val === "academic") {
                      updateOverride("entryStyle", val);
                    }
                  }}
                  className="grid w-full grid-cols-2 gap-2.5"
                >
                  <ToggleGroupItem
                    value="inline"
                    variant="outline"
                    className="flex h-auto flex-col gap-1.5 rounded-xl py-3 data-[state=on]:border-indigo-600 data-[state=on]:bg-indigo-50/60 data-[state=on]:text-indigo-700"
                  >
                    <div className="flex w-16 flex-col gap-1" aria-hidden="true">
                      <div className="flex justify-between gap-2">
                        <span className="h-1.5 w-9 rounded-xs bg-current opacity-85" />
                        <span className="h-1.5 w-4 rounded-xs bg-current opacity-40" />
                      </div>
                      <span className="h-1 w-full rounded-xs bg-current opacity-35" />
                      <span className="h-1 w-4/5 rounded-xs bg-current opacity-35" />
                    </div>
                    <span className="text-xs font-medium">Full Width</span>
                  </ToggleGroupItem>

                  <ToggleGroupItem
                    value="academic"
                    variant="outline"
                    className="flex h-auto flex-col gap-1.5 rounded-xl py-3 data-[state=on]:border-indigo-600 data-[state=on]:bg-indigo-50/60 data-[state=on]:text-indigo-700"
                  >
                    <div
                      className="grid w-16 grid-cols-[1.5fr_0.9fr] gap-1.5"
                      aria-hidden="true"
                    >
                      <div className="flex flex-col gap-1">
                        <span className="h-1.5 w-full rounded-xs bg-current opacity-85" />
                        <span className="h-1 w-5/6 rounded-xs bg-current opacity-35" />
                        <span className="h-1 w-4/5 rounded-xs bg-current opacity-35" />
                      </div>
                      <div className="flex flex-col items-end gap-1">
                        <span className="h-1 w-full rounded-xs bg-current opacity-70" />
                        <span className="h-1 w-4/5 rounded-xs bg-current opacity-40" />
                      </div>
                    </div>
                    <span className="text-xs font-medium">Right Dates</span>
                  </ToggleGroupItem>
                </ToggleGroup>
              </div>

              <div className="space-y-2">
                <Label className="text-xs font-semibold">
                  Date &amp; Location Position
                </Label>
                <ToggleGroup
                  type="single"
                  value={resolved.dateLocationPosition ?? "right"}
                  onValueChange={(val) => {
                    if (val === "right" || val === "left" || val === "split") {
                      updateOverride("dateLocationPosition", val);
                    }
                  }}
                  className="grid w-full grid-cols-3 gap-2"
                >
                  {(
                    [
                      ["right", "Right"],
                      ["left", "Left"],
                      ["split", "Split"],
                    ] as const
                  ).map(([val, label]) => (
                    <ToggleGroupItem
                      key={val}
                      value={val}
                      variant="outline"
                      className="h-9 rounded-xl text-xs font-medium data-[state=on]:border-indigo-600 data-[state=on]:bg-indigo-50/60 data-[state=on]:text-indigo-700"
                    >
                      {label}
                    </ToggleGroupItem>
                  ))}
                </ToggleGroup>
              </div>

              <div className="space-y-2">
                <Label className="text-xs font-semibold">
                  Subtitle Placement
                </Label>
                <ToggleGroup
                  type="single"
                  value={resolved.subtitlePlacement ?? "same-line"}
                  onValueChange={(val) => {
                    if (val === "same-line" || val === "below") {
                      updateOverride("subtitlePlacement", val);
                    }
                  }}
                  className="grid w-full grid-cols-2 gap-2"
                >
                  <ToggleGroupItem
                    value="same-line"
                    variant="outline"
                    className="h-9 rounded-xl text-xs font-medium data-[state=on]:border-indigo-600 data-[state=on]:bg-indigo-50/60 data-[state=on]:text-indigo-700"
                  >
                    Try Same Line
                  </ToggleGroupItem>
                  <ToggleGroupItem
                    value="below"
                    variant="outline"
                    className="h-9 rounded-xl text-xs font-medium data-[state=on]:border-indigo-600 data-[state=on]:bg-indigo-50/60 data-[state=on]:text-indigo-700"
                  >
                    Below Title
                  </ToggleGroupItem>
                </ToggleGroup>
              </div>

              <div className="space-y-2">
                <Label className="text-xs font-semibold">
                  Default Body Alignment
                </Label>
                <ToggleGroup
                  type="single"
                  value={resolved.bodyTextAlign ?? "left"}
                  onValueChange={(val) => {
                    if (
                      val === "left" ||
                      val === "center" ||
                      val === "right" ||
                      val === "justify"
                    ) {
                      updateOverride("bodyTextAlign", val as CvTextAlign);
                    }
                  }}
                  className="grid w-full grid-cols-4 gap-2"
                >
                  <ToggleGroupItem
                    value="left"
                    variant="outline"
                    aria-label="Default align left"
                    className="h-9 gap-1 rounded-xl text-xs font-medium data-[state=on]:border-indigo-600 data-[state=on]:bg-indigo-50/60 data-[state=on]:text-indigo-700"
                  >
                    <AlignLeft className="size-3.5" />
                    Left
                  </ToggleGroupItem>
                  <ToggleGroupItem
                    value="center"
                    variant="outline"
                    aria-label="Default align center"
                    className="h-9 gap-1 rounded-xl text-xs font-medium data-[state=on]:border-indigo-600 data-[state=on]:bg-indigo-50/60 data-[state=on]:text-indigo-700"
                  >
                    <AlignCenter className="size-3.5" />
                    Center
                  </ToggleGroupItem>
                  <ToggleGroupItem
                    value="right"
                    variant="outline"
                    aria-label="Default align right"
                    className="h-9 gap-1 rounded-xl text-xs font-medium data-[state=on]:border-indigo-600 data-[state=on]:bg-indigo-50/60 data-[state=on]:text-indigo-700"
                  >
                    <AlignRight className="size-3.5" />
                    Right
                  </ToggleGroupItem>
                  <ToggleGroupItem
                    value="justify"
                    variant="outline"
                    aria-label="Default justify text"
                    className="h-9 gap-1 rounded-xl text-xs font-medium data-[state=on]:border-indigo-600 data-[state=on]:bg-indigo-50/60 data-[state=on]:text-indigo-700"
                  >
                    <AlignJustify className="size-3.5" />
                    Justify
                  </ToggleGroupItem>
                </ToggleGroup>
              </div>

              <Collapsible open={entryAdvOpen} onOpenChange={setEntryAdvOpen}>
                <CollapsibleTrigger asChild>
                  <button
                    type="button"
                    className="flex w-full items-center justify-between rounded-xl border border-border/70 bg-muted/30 px-3 py-2 text-xs font-medium text-muted-foreground hover:text-foreground"
                  >
                    <span>Advanced settings</span>
                    <ChevronDown
                      className={cn(
                        "size-4 transition-transform",
                        entryAdvOpen && "rotate-180",
                      )}
                    />
                  </button>
                </CollapsibleTrigger>
                <CollapsibleContent className="space-y-3 pt-3">
                  <div className="space-y-1.5">
                    <Label className="text-xs font-semibold">
                      Subtitle Typography
                    </Label>
                    <ToggleGroup
                      type="single"
                      value={resolved.subtitleStyle ?? "italic"}
                      onValueChange={(val) => {
                        if (
                          val === "normal" ||
                          val === "italic" ||
                          val === "bold"
                        ) {
                          updateOverride("subtitleStyle", val);
                        }
                      }}
                      className="grid w-full grid-cols-3 gap-2"
                    >
                      <ToggleGroupItem
                        value="normal"
                        variant="outline"
                        className="h-8 rounded-lg text-xs data-[state=on]:border-indigo-600 data-[state=on]:bg-indigo-50/60"
                      >
                        Normal
                      </ToggleGroupItem>
                      <ToggleGroupItem
                        value="italic"
                        variant="outline"
                        className="h-8 rounded-lg text-xs italic data-[state=on]:border-indigo-600 data-[state=on]:bg-indigo-50/60"
                      >
                        Italic
                      </ToggleGroupItem>
                      <ToggleGroupItem
                        value="bold"
                        variant="outline"
                        className="h-8 rounded-lg text-xs font-bold data-[state=on]:border-indigo-600 data-[state=on]:bg-indigo-50/60"
                      >
                        Bold
                      </ToggleGroupItem>
                    </ToggleGroup>
                  </div>

                  <div className="space-y-1.5">
                    <Label className="text-xs font-semibold">List Style</Label>
                    <ToggleGroup
                      type="single"
                      value={resolved.bulletStyle ?? "disc"}
                      onValueChange={(val) => {
                        if (val === "disc" || val === "hyphen") {
                          updateOverride("bulletStyle", val);
                        }
                      }}
                      className="grid w-full grid-cols-2 gap-2"
                    >
                      <ToggleGroupItem
                        value="disc"
                        variant="outline"
                        className="h-8 rounded-lg text-xs data-[state=on]:border-indigo-600 data-[state=on]:bg-indigo-50/60"
                      >
                        • Bullet
                      </ToggleGroupItem>
                      <ToggleGroupItem
                        value="hyphen"
                        variant="outline"
                        className="h-8 rounded-lg text-xs data-[state=on]:border-indigo-600 data-[state=on]:bg-indigo-50/60"
                      >
                        – Hyphen
                      </ToggleGroupItem>
                    </ToggleGroup>
                  </div>

                  <div className="space-y-1.5">
                    <Label className="text-xs font-semibold">
                      Date &amp; Location Order
                    </Label>
                    <ToggleGroup
                      type="single"
                      value={resolved.dateLocationOrder ?? "date-first"}
                      onValueChange={(val) => {
                        if (val === "date-first" || val === "location-first") {
                          updateOverride("dateLocationOrder", val);
                        }
                      }}
                      className="grid w-full grid-cols-2 gap-2"
                    >
                      <ToggleGroupItem
                        value="date-first"
                        variant="outline"
                        className="h-8 rounded-lg text-xs data-[state=on]:border-indigo-600 data-[state=on]:bg-indigo-50/60"
                      >
                        Date – Location
                      </ToggleGroupItem>
                      <ToggleGroupItem
                        value="location-first"
                        variant="outline"
                        className="h-8 rounded-lg text-xs data-[state=on]:border-indigo-600 data-[state=on]:bg-indigo-50/60"
                      >
                        Location – Date
                      </ToggleGroupItem>
                    </ToggleGroup>
                  </div>
                </CollapsibleContent>
              </Collapsible>
            </CardContent>
          </Card>
        </div>

        {/* 7. Section Headings */}
        <div
          data-customize-anchor="headings"
          ref={(el) => {
            sectionRefs.current.headings = el;
          }}
          className="scroll-mt-4"
        >
          <Card className="rounded-2xl border-border/80 bg-white shadow-xs">
            <CardHeader className="pb-3">
              <CardTitle className="text-lg">Section Headings</CardTitle>
              <CardDescription className="text-xs">
                Heading dividers, capitalization, and optional outline icons.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label className="text-xs font-semibold">Style</Label>
                <ToggleGroup
                  type="single"
                  value={resolved.headingStyle}
                  onValueChange={(val) => {
                    if (val) {
                      updateOverride("headingStyle", val as HeadingStyle);
                    }
                  }}
                  className="grid w-full grid-cols-2 gap-2 sm:grid-cols-3"
                >
                  {(
                    [
                      ["underline", "Underline"],
                      ["uppercase-subtle", "Subtle Rule"],
                      ["accent-bar", "Accent Bar"],
                      ["minimal", "Minimal"],
                      ["academic-rule", "Academic Rule"],
                      ["boxed-tint", "Boxed Band"],
                      ["left-border", "Left Border"],
                    ] as const
                  ).map(([styleKey, label]) => (
                    <ToggleGroupItem
                      key={styleKey}
                      value={styleKey}
                      variant="outline"
                      className="flex h-auto flex-col items-start gap-1.5 rounded-xl px-3 py-2.5 data-[state=on]:border-indigo-600 data-[state=on]:bg-indigo-50/60 data-[state=on]:text-indigo-700"
                    >
                      <div
                        className={cn(
                          "flex w-full items-center gap-1 rounded-xs",
                          styleKey === "boxed-tint" && "bg-current/10 px-1 py-0.5",
                          styleKey === "left-border" &&
                            "border-l-2 border-current pl-1",
                        )}
                        aria-hidden="true"
                      >
                        {styleKey === "accent-bar" ? (
                          <span className="h-2.5 w-1 rounded-xs bg-current" />
                        ) : null}
                        <span className="h-1.5 w-10 rounded-xs bg-current opacity-85" />
                      </div>
                      {styleKey === "underline" ||
                      styleKey === "uppercase-subtle" ||
                      styleKey === "academic-rule" ? (
                        <span
                          aria-hidden="true"
                          className={cn(
                            "w-full bg-current",
                            styleKey === "academic-rule"
                              ? "h-[1.5px] opacity-85"
                              : "h-px opacity-35",
                          )}
                        />
                      ) : null}
                      <span className="text-[11px] font-medium">{label}</span>
                    </ToggleGroupItem>
                  ))}
                </ToggleGroup>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label className="text-xs font-semibold">Capitalization</Label>
                  <ToggleGroup
                    type="single"
                    value={activeHeadingCase}
                    onValueChange={(val) => {
                      if (val === "capitalize" || val === "uppercase") {
                        updateOverride("headingCase", val);
                      }
                    }}
                    className="grid w-full grid-cols-2 gap-1.5"
                  >
                    <ToggleGroupItem
                      value="capitalize"
                      variant="outline"
                      className="h-9 rounded-xl text-xs font-medium data-[state=on]:border-indigo-600 data-[state=on]:bg-indigo-50/60 data-[state=on]:text-indigo-700"
                    >
                      Capitalize
                    </ToggleGroupItem>
                    <ToggleGroupItem
                      value="uppercase"
                      variant="outline"
                      className="h-9 rounded-xl text-xs font-medium data-[state=on]:border-indigo-600 data-[state=on]:bg-indigo-50/60 data-[state=on]:text-indigo-700"
                    >
                      Uppercase
                    </ToggleGroupItem>
                  </ToggleGroup>
                </div>

                <div className="space-y-2">
                  <Label className="text-xs font-semibold">Icons</Label>
                  <ToggleGroup
                    type="single"
                    value={resolved.headingIcons ?? "none"}
                    onValueChange={(val) => {
                      if (val === "none" || val === "outline") {
                        updateOverride("headingIcons", val);
                      }
                    }}
                    className="grid w-full grid-cols-2 gap-1.5"
                  >
                    <ToggleGroupItem
                      value="none"
                      variant="outline"
                      className="h-9 rounded-xl text-xs font-medium data-[state=on]:border-indigo-600 data-[state=on]:bg-indigo-50/60 data-[state=on]:text-indigo-700"
                    >
                      None
                    </ToggleGroupItem>
                    <ToggleGroupItem
                      value="outline"
                      variant="outline"
                      className="h-9 rounded-xl text-xs font-medium data-[state=on]:border-indigo-600 data-[state=on]:bg-indigo-50/60 data-[state=on]:text-indigo-700"
                    >
                      Outline
                    </ToggleGroupItem>
                  </ToggleGroup>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* 8. Font */}
        <div
          data-customize-anchor="font"
          ref={(el) => {
            sectionRefs.current.font = el;
          }}
          className="scroll-mt-4"
        >
          <Card className="rounded-2xl border-border/80 bg-white shadow-xs">
            <CardHeader className="pb-3">
              <CardTitle className="text-lg">Font</CardTitle>
              <CardDescription className="text-xs">
                Self-hosted SIL OFL typography bundled locally for reliable PDF
                export.
              </CardDescription>
            </CardHeader>
            <CardContent className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label
                  htmlFor="design-body-font"
                  className="text-xs font-semibold"
                >
                  Body Font
                </Label>
                <Select
                  value={resolved.bodyFont}
                  onValueChange={(value) => updateOverride("bodyFont", value)}
                >
                  <SelectTrigger
                    id="design-body-font"
                    aria-label="Body Font"
                    className="h-9 w-full rounded-xl bg-white text-xs font-medium"
                  >
                    <SelectValue placeholder="Choose body font" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectGroup>
                      <SelectLabel>Sans-Serif</SelectLabel>
                      {sansFonts.map((font) => (
                        <SelectItem
                          key={font.id}
                          value={font.id}
                          className="text-sm"
                          style={{ fontFamily: font.cssStack }}
                        >
                          {font.label}
                        </SelectItem>
                      ))}
                    </SelectGroup>
                    <SelectGroup>
                      <SelectLabel>Serif</SelectLabel>
                      {serifFonts.map((font) => (
                        <SelectItem
                          key={font.id}
                          value={font.id}
                          className="text-sm"
                          style={{ fontFamily: font.cssStack }}
                        >
                          {font.label}
                        </SelectItem>
                      ))}
                    </SelectGroup>
                    <SelectGroup>
                      <SelectLabel>Monospace</SelectLabel>
                      {monoFonts.map((font) => (
                        <SelectItem
                          key={font.id}
                          value={font.id}
                          className="text-sm"
                          style={{ fontFamily: font.cssStack }}
                        >
                          {font.label}
                        </SelectItem>
                      ))}
                    </SelectGroup>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label
                  htmlFor="design-heading-font"
                  className="text-xs font-semibold"
                >
                  Name &amp; Heading Font
                </Label>
                <Select
                  value={resolved.headingFont}
                  onValueChange={(value) =>
                    updateOverride("headingFont", value)
                  }
                >
                  <SelectTrigger
                    id="design-heading-font"
                    aria-label="Name & Heading Font"
                    className="h-9 w-full rounded-xl bg-white text-xs font-medium"
                  >
                    <SelectValue placeholder="Choose heading font" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectGroup>
                      <SelectLabel>Sans-Serif</SelectLabel>
                      {sansFonts.map((font) => (
                        <SelectItem
                          key={font.id}
                          value={font.id}
                          className="text-sm"
                          style={{ fontFamily: font.cssStack }}
                        >
                          {font.label}
                        </SelectItem>
                      ))}
                    </SelectGroup>
                    <SelectGroup>
                      <SelectLabel>Serif</SelectLabel>
                      {serifFonts.map((font) => (
                        <SelectItem
                          key={font.id}
                          value={font.id}
                          className="text-sm"
                          style={{ fontFamily: font.cssStack }}
                        >
                          {font.label}
                        </SelectItem>
                      ))}
                    </SelectGroup>
                    <SelectGroup>
                      <SelectLabel>Monospace</SelectLabel>
                      {monoFonts.map((font) => (
                        <SelectItem
                          key={font.id}
                          value={font.id}
                          className="text-sm"
                          style={{ fontFamily: font.cssStack }}
                        >
                          {font.label}
                        </SelectItem>
                      ))}
                    </SelectGroup>
                  </SelectContent>
                </Select>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* 9. Colors + Granular Accent Target Matrix */}
        <div
          data-customize-anchor="colors"
          ref={(el) => {
            sectionRefs.current.colors = el;
          }}
          className="scroll-mt-4"
        >
          <Card className="rounded-2xl border-border/80 bg-white shadow-xs">
            <CardHeader className="pb-3">
              <CardTitle className="text-lg">Colors</CardTitle>
              <CardDescription className="text-xs">
                Choose an accent color and select which elements adopt it.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex flex-wrap items-center gap-2">
                {ACCENT_SWATCHES.map((swatch) => {
                  const active =
                    resolved.accentColor.toLowerCase() ===
                    swatch.hex.toLowerCase();
                  return (
                    <button
                      key={swatch.hex}
                      type="button"
                      aria-label={`Accent color ${swatch.label}`}
                      onClick={() => updateOverride("accentColor", swatch.hex)}
                      className={cn(
                        "size-7 rounded-full border-2 transition-transform hover:scale-105",
                        active
                          ? "border-indigo-600 ring-2 ring-indigo-600/30 ring-offset-2"
                          : "border-white shadow-xs ring-1 ring-black/10",
                      )}
                      style={{ backgroundColor: swatch.hex }}
                    />
                  );
                })}
                <Popover>
                  <PopoverTrigger asChild>
                    <button
                      type="button"
                      aria-label="Custom accent color"
                      className="inline-flex h-8 cursor-pointer items-center gap-2 rounded-full border border-border bg-muted/40 px-3 text-xs font-medium text-foreground transition-colors hover:bg-muted/70"
                    >
                      <span
                        className="size-3.5 rounded-full ring-1 ring-black/15"
                        style={{ backgroundColor: resolved.accentColor }}
                      />
                      <span className="font-mono text-[11px] uppercase">
                        {resolved.accentColor}
                      </span>
                      <Pipette className="size-3 text-muted-foreground" />
                    </button>
                  </PopoverTrigger>
                  <PopoverContent align="start" className="w-64 space-y-3 p-3.5">
                    <div className="space-y-1">
                      <p className="text-xs font-semibold text-foreground">
                        Custom Accent Color
                      </p>
                      <p className="text-[11px] text-muted-foreground">
                        Pick a refined swatch or enter any 6-digit hex code.
                      </p>
                    </div>
                    <div className="grid grid-cols-8 gap-1.5">
                      {EXTRA_PALETTE_SWATCHES.map((hex) => (
                        <button
                          key={hex}
                          type="button"
                          aria-label={`Select color ${hex}`}
                          onClick={() => updateOverride("accentColor", hex)}
                          className={cn(
                            "size-6 rounded-full border-2 transition-transform hover:scale-110",
                            resolved.accentColor.toLowerCase() === hex
                              ? "border-indigo-600 ring-2 ring-indigo-600/30"
                              : "border-white ring-1 ring-black/10",
                          )}
                          style={{ backgroundColor: hex }}
                        />
                      ))}
                    </div>
                    <div className="flex items-center gap-2 pt-1">
                      <Input
                        aria-label="Hex color value"
                        value={hexDraft}
                        onChange={(e) => {
                          const raw = e.target.value;
                          setHexDraft(raw);
                          if (/^#[0-9a-fA-F]{6}$/.test(raw.trim())) {
                            updateOverride("accentColor", raw.trim());
                          }
                        }}
                        placeholder="#1e3a8a"
                        className="h-8 flex-1 rounded-lg font-mono text-xs uppercase"
                      />
                      <label
                        title="Open system color spectrum"
                        className="flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-input bg-muted/40 hover:bg-muted"
                      >
                        <input
                          type="color"
                          aria-label="System color spectrum"
                          className="size-5 cursor-pointer border-0 bg-transparent p-0"
                          value={resolved.accentColor}
                          onChange={(e) =>
                            updateOverride("accentColor", e.target.value)
                          }
                        />
                      </label>
                    </div>
                  </PopoverContent>
                </Popover>
              </div>

              <div className="space-y-2 border-t border-border/60 pt-3">
                <Label className="text-xs font-semibold">
                  Apply Accent Color To
                </Label>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                  {(
                    [
                      ["name", "Name", true],
                      ["headline", "Job title", false],
                      ["headings", "Headings", true],
                      ["headingLines", "Heading rules", true],
                      ["links", "Links", false],
                      ["dates", "Dates", false],
                      ["subtitles", "Subtitles", false],
                    ] as const
                  ).map(([key, label, def]) => {
                    const checked = resolved.accentTargets?.[key] ?? def;
                    return (
                      <label
                        key={key}
                        className="flex cursor-pointer items-center gap-2 rounded-lg px-1.5 py-1 text-xs hover:bg-muted/40"
                      >
                        <Checkbox
                          checked={checked}
                          onCheckedChange={(v) =>
                            updateAccentTarget(key, v === true)
                          }
                        />
                        <span>{label}</span>
                      </label>
                    );
                  })}
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* 10. Header */}
        <div
          data-customize-anchor="header"
          ref={(el) => {
            sectionRefs.current.header = el;
          }}
          className="scroll-mt-4"
        >
          <Card className="rounded-2xl border-border/80 bg-white shadow-xs">
            <CardHeader className="pb-3">
              <CardTitle className="text-lg">Header</CardTitle>
              <CardDescription className="text-xs">
                Header alignment, contact separator, and title styling.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label className="text-xs font-semibold">Text Alignment</Label>
                <ToggleGroup
                  type="single"
                  value={resolved.headerAlignment}
                  onValueChange={(val) => {
                    if (val === "left" || val === "center") {
                      updateOverride("headerAlignment", val as HeaderAlignment);
                    }
                  }}
                  className="grid w-full grid-cols-2 gap-2"
                >
                  <ToggleGroupItem
                    value="left"
                    variant="outline"
                    className="h-9 rounded-xl text-xs font-medium data-[state=on]:border-indigo-600 data-[state=on]:bg-indigo-50/60 data-[state=on]:text-indigo-700"
                  >
                    Left aligned
                  </ToggleGroupItem>
                  <ToggleGroupItem
                    value="center"
                    variant="outline"
                    className="h-9 rounded-xl text-xs font-medium data-[state=on]:border-indigo-600 data-[state=on]:bg-indigo-50/60 data-[state=on]:text-indigo-700"
                  >
                    Centered
                  </ToggleGroupItem>
                </ToggleGroup>
              </div>

              <div className="space-y-2">
                <Label className="text-xs font-semibold">
                  Details Separator
                </Label>
                <ToggleGroup
                  type="single"
                  value={
                    resolved.headerSeparator ??
                    (activeEntryStyle === "academic" ? "pipe" : "bullet")
                  }
                  onValueChange={(val) => {
                    if (val === "bullet" || val === "pipe" || val === "icons") {
                      updateOverride("headerSeparator", val);
                    }
                  }}
                  className="grid w-full grid-cols-3 gap-2"
                >
                  <ToggleGroupItem
                    value="bullet"
                    variant="outline"
                    className="h-9 rounded-xl text-xs data-[state=on]:border-indigo-600 data-[state=on]:bg-indigo-50/60"
                  >
                    • Bullet
                  </ToggleGroupItem>
                  <ToggleGroupItem
                    value="pipe"
                    variant="outline"
                    className="h-9 rounded-xl text-xs data-[state=on]:border-indigo-600 data-[state=on]:bg-indigo-50/60"
                  >
                    | Bar
                  </ToggleGroupItem>
                  <ToggleGroupItem
                    value="icons"
                    variant="outline"
                    className="h-9 rounded-xl text-xs data-[state=on]:border-indigo-600 data-[state=on]:bg-indigo-50/60"
                  >
                    Icons
                  </ToggleGroupItem>
                </ToggleGroup>
              </div>

              <div className="flex flex-wrap gap-4 pt-1">
                <label className="flex cursor-pointer items-center gap-2 text-xs">
                  <Checkbox
                    checked={resolved.nameBold !== false}
                    onCheckedChange={(v) =>
                      updateOverride("nameBold", v === true)
                    }
                  />
                  <span>Bold full name</span>
                </label>
                <label className="flex cursor-pointer items-center gap-2 text-xs">
                  <Checkbox
                    checked={resolved.headlineItalic === true}
                    onCheckedChange={(v) =>
                      updateOverride("headlineItalic", v === true)
                    }
                  />
                  <span>Italic headline</span>
                </label>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* 11. Photo */}
        <div
          data-customize-anchor="photo"
          ref={(el) => {
            sectionRefs.current.photo = el;
          }}
          className="scroll-mt-4"
        >
          <Card className="rounded-2xl border-border/80 bg-white shadow-xs">
            <CardHeader className="pb-3">
              <CardTitle className="text-lg">Photo</CardTitle>
              <CardDescription className="text-xs">
                Optional profile photo (off by default for strict ATS resumes).
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center justify-between gap-3 rounded-xl border border-border/70 px-3.5 py-2.5">
                <div className="space-y-0.5">
                  <Label
                    htmlFor="design-show-photo"
                    className="text-xs font-semibold"
                  >
                    Show photo in header
                  </Label>
                  <p className="text-[11px] text-muted-foreground">
                    {hasPhoto
                      ? "Photo uploaded in Personal Details."
                      : "Upload a photo in Content → Personal Details first."}
                  </p>
                </div>
                <Switch
                  id="design-show-photo"
                  checked={resolved.showPhoto === true}
                  onCheckedChange={(checked) =>
                    updateOverride("showPhoto", checked)
                  }
                />
              </div>

              {resolved.showPhoto ? (
                <div className="space-y-3">
                  <SteppedSliderControl
                    id="design-photo-size"
                    label="Photo Size"
                    value={resolved.photoSizePx ?? 68}
                    min={48}
                    max={104}
                    step={8}
                    unit="px"
                    onChange={(val) => updateOverride("photoSizePx", val)}
                  />
                  <div className="space-y-1.5">
                    <Label className="text-xs font-semibold">Shape</Label>
                    <ToggleGroup
                      type="single"
                      value={resolved.photoShape ?? "circle"}
                      onValueChange={(val) => {
                        if (
                          val === "circle" ||
                          val === "rounded" ||
                          val === "square"
                        ) {
                          updateOverride("photoShape", val);
                        }
                      }}
                      className="grid w-full grid-cols-3 gap-2"
                    >
                      <ToggleGroupItem
                        value="circle"
                        variant="outline"
                        className="h-8 rounded-lg text-xs data-[state=on]:border-indigo-600 data-[state=on]:bg-indigo-50/60"
                      >
                        Circle
                      </ToggleGroupItem>
                      <ToggleGroupItem
                        value="rounded"
                        variant="outline"
                        className="h-8 rounded-lg text-xs data-[state=on]:border-indigo-600 data-[state=on]:bg-indigo-50/60"
                      >
                        Rounded
                      </ToggleGroupItem>
                      <ToggleGroupItem
                        value="square"
                        variant="outline"
                        className="h-8 rounded-lg text-xs data-[state=on]:border-indigo-600 data-[state=on]:bg-indigo-50/60"
                      >
                        Square
                      </ToggleGroupItem>
                    </ToggleGroup>
                  </div>
                  <label className="flex cursor-pointer items-center gap-2 text-xs">
                    <Checkbox
                      checked={resolved.photoGrayscale === true}
                      onCheckedChange={(v) =>
                        updateOverride("photoGrayscale", v === true)
                      }
                    />
                    <span>Grayscale filter</span>
                  </label>
                </div>
              ) : null}
            </CardContent>
          </Card>
        </div>

        {/* 12. Links */}
        <div
          data-customize-anchor="links"
          ref={(el) => {
            sectionRefs.current.links = el;
          }}
          className="scroll-mt-4"
        >
          <Card className="rounded-2xl border-border/80 bg-white shadow-xs">
            <CardHeader className="pb-3">
              <CardTitle className="text-lg">Link Styling</CardTitle>
              <CardDescription className="text-xs">
                Control how clickable URLs look across header, companies, and
                projects.
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-wrap gap-4">
              <label className="flex cursor-pointer items-center gap-2 text-xs">
                <Checkbox
                  checked={resolved.linkUnderline === true}
                  onCheckedChange={(v) =>
                    updateOverride("linkUnderline", v === true)
                  }
                />
                <span>Underline links</span>
              </label>
              <label className="flex cursor-pointer items-center gap-2 text-xs">
                <Checkbox
                  checked={resolved.linkAccentColor === true}
                  onCheckedChange={(v) =>
                    updateOverride("linkAccentColor", v === true)
                  }
                />
                <span>Accent color links</span>
              </label>
              <label className="flex cursor-pointer items-center gap-2 text-xs">
                <Checkbox
                  checked={
                    resolved.linkShowIcon ?? activeEntryStyle === "academic"
                  }
                  onCheckedChange={(v) =>
                    updateOverride("linkShowIcon", v === true)
                  }
                />
                <span>External link arrow (↗)</span>
              </label>
            </CardContent>
          </Card>
        </div>

        {/* 13. Footer */}
        <div
          data-customize-anchor="footer"
          ref={(el) => {
            sectionRefs.current.footer = el;
          }}
          className="scroll-mt-4"
        >
          <Card className="rounded-2xl border-border/80 bg-white shadow-xs">
            <CardHeader className="pb-3">
              <CardTitle className="text-lg">Footer</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex items-center justify-between gap-3 rounded-xl border border-border/70 px-3.5 py-2.5">
                <div className="space-y-0.5">
                  <Label
                    htmlFor="design-show-page-numbers"
                    className="text-xs font-semibold"
                  >
                    Show page numbers
                  </Label>
                  <p className="text-[11px] text-muted-foreground">
                    Display &ldquo;1 / 2&rdquo; footer counters on multi-page
                    exports.
                  </p>
                </div>
                <Switch
                  id="design-show-page-numbers"
                  checked={resolved.showPageNumbers}
                  onCheckedChange={(checked) =>
                    updateOverride("showPageNumbers", checked)
                  }
                />
              </div>

              <div className="flex flex-wrap gap-4 pt-1">
                <label className="flex cursor-pointer items-center gap-2 text-xs">
                  <Checkbox
                    checked={resolved.footerShowName === true}
                    onCheckedChange={(v) =>
                      updateOverride("footerShowName", v === true)
                    }
                  />
                  <span>Show name</span>
                </label>
                <label className="flex cursor-pointer items-center gap-2 text-xs">
                  <Checkbox
                    checked={resolved.footerShowEmail === true}
                    onCheckedChange={(v) =>
                      updateOverride("footerShowEmail", v === true)
                    }
                  />
                  <span>Show email</span>
                </label>
              </div>

              <div className="space-y-1">
                <Label
                  htmlFor="design-footer-custom"
                  className="text-xs font-semibold"
                >
                  Custom footer text (optional)
                </Label>
                <Input
                  id="design-footer-custom"
                  value={resolved.footerCustomText ?? ""}
                  onChange={(e) =>
                    updateOverride(
                      "footerCustomText",
                      e.target.value || undefined,
                    )
                  }
                  placeholder="e.g., References available upon request"
                  className="h-9 rounded-xl text-xs"
                />
              </div>
            </CardContent>
          </Card>
        </div>

        {/* 14. Section Customizations & Reset */}
        <div
          data-customize-anchor="sections"
          ref={(el) => {
            sectionRefs.current.sections = el;
          }}
          className="scroll-mt-4"
        >
          <Card className="rounded-2xl border-border/80 bg-white shadow-xs">
            <CardHeader className="pb-3">
              <CardTitle className="text-lg">Section Customizations</CardTitle>
              <CardDescription className="text-xs">
                Default layout for Skills sections and Experience/Education
                heading order.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label className="text-xs font-semibold">
                  Skills Display Style
                </Label>
                <ToggleGroup
                  type="single"
                  value={resolved.skillsLayout ?? "grouped"}
                  onValueChange={(val) => {
                    if (val) {
                      updateOverride("skillsLayout", val as SkillsDisplayStyle);
                    }
                  }}
                  className="grid w-full grid-cols-4 gap-1.5"
                >
                  {SKILLS_DISPLAY_STYLES.map((st) => (
                    <ToggleGroupItem
                      key={st}
                      value={st}
                      variant="outline"
                      className="h-8 rounded-lg text-xs capitalize data-[state=on]:border-indigo-600 data-[state=on]:bg-indigo-50/60"
                    >
                      {st}
                    </ToggleGroupItem>
                  ))}
                </ToggleGroup>
              </div>

              <div className="space-y-2">
                <Label className="text-xs font-semibold">Skills Columns</Label>
                <ToggleGroup
                  type="single"
                  value={String(resolved.skillsColumns ?? 1)}
                  onValueChange={(val) => {
                    if (val === "1" || val === "2" || val === "3") {
                      updateOverride(
                        "skillsColumns",
                        Number(val) as 1 | 2 | 3,
                      );
                    }
                  }}
                  className="grid w-full grid-cols-3 gap-2"
                >
                  {([1, 2, 3] as const).map((cols) => (
                    <ToggleGroupItem
                      key={cols}
                      value={String(cols)}
                      variant="outline"
                      className="h-8 rounded-lg text-xs data-[state=on]:border-indigo-600 data-[state=on]:bg-indigo-50/60"
                    >
                      {cols} {cols === 1 ? "Column" : "Columns"}
                    </ToggleGroupItem>
                  ))}
                </ToggleGroup>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold">
                    Work Experience Order
                  </Label>
                  <ToggleGroup
                    type="single"
                    value={resolved.experienceOrder ?? "role-company"}
                    onValueChange={(val) => {
                      if (val === "role-company" || val === "company-role") {
                        updateOverride("experienceOrder", val);
                      }
                    }}
                    className="grid w-full grid-cols-2 gap-1.5"
                  >
                    <ToggleGroupItem
                      value="role-company"
                      variant="outline"
                      className="h-8 rounded-lg text-[11px] data-[state=on]:border-indigo-600 data-[state=on]:bg-indigo-50/60"
                    >
                      Role, Company
                    </ToggleGroupItem>
                    <ToggleGroupItem
                      value="company-role"
                      variant="outline"
                      className="h-8 rounded-lg text-[11px] data-[state=on]:border-indigo-600 data-[state=on]:bg-indigo-50/60"
                    >
                      Company, Role
                    </ToggleGroupItem>
                  </ToggleGroup>
                </div>

                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold">
                    Education Order
                  </Label>
                  <ToggleGroup
                    type="single"
                    value={resolved.educationOrder ?? "degree-school"}
                    onValueChange={(val) => {
                      if (val === "degree-school" || val === "school-degree") {
                        updateOverride("educationOrder", val);
                      }
                    }}
                    className="grid w-full grid-cols-2 gap-1.5"
                  >
                    <ToggleGroupItem
                      value="degree-school"
                      variant="outline"
                      className="h-8 rounded-lg text-[11px] data-[state=on]:border-indigo-600 data-[state=on]:bg-indigo-50/60"
                    >
                      Degree, School
                    </ToggleGroupItem>
                    <ToggleGroupItem
                      value="school-degree"
                      variant="outline"
                      className="h-8 rounded-lg text-[11px] data-[state=on]:border-indigo-600 data-[state=on]:bg-indigo-50/60"
                    >
                      School, Degree
                    </ToggleGroupItem>
                  </ToggleGroup>
                </div>
              </div>

              <Button
                type="button"
                variant="outline"
                size="sm"
                className="w-full rounded-xl"
                onClick={() => onChangeStyle(undefined)}
              >
                <RotateCcw className="mr-1.5 size-3.5" />
                Reset style overrides to template defaults
              </Button>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Wide 4-Column Browse Templates Modal */}
      <Dialog open={browseOpen} onOpenChange={setBrowseOpen}>
        <DialogContent className="max-h-[86vh] sm:max-w-4xl overflow-y-auto rounded-2xl bg-white p-6">
          <DialogHeader>
            <DialogTitle className="text-xl font-bold tracking-tight">
              Browse Design Templates ({templates.length})
            </DialogTitle>
            <DialogDescription className="text-sm">
              Every template uses crisp editorial typography and exports to PDF
              exactly as shown in Live Preview.
            </DialogDescription>
          </DialogHeader>

          <div className="flex flex-wrap gap-1.5">
            {(
              [
                ["all", `All (${templates.length})`],
                ["strict", "Strict ATS"],
                ["classic", "Single-Column"],
                ["header-two-column", "Mix"],
                ["sidebar", "Sidebar"],
              ] as const
            ).map(([key, label]) => (
              <Button
                key={key}
                type="button"
                size="sm"
                variant={modalFilter === key ? "default" : "outline"}
                className="h-8 rounded-full px-3.5 text-xs"
                onClick={() => setModalFilter(key)}
              >
                {label}
              </Button>
            ))}
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {modalTemplates.map((preset) => {
              const selected = preset.id === activePreset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => {
                    onChangeTemplate(preset.id);
                    setBrowseOpen(false);
                  }}
                  className={cn(
                    "flex flex-col gap-2.5 rounded-xl border p-3 text-left transition-all",
                    selected
                      ? "border-indigo-600 bg-indigo-50/45 ring-2 ring-indigo-600/20"
                      : "border-border/80 bg-white hover:border-foreground/35 hover:bg-muted/25",
                  )}
                >
                  <TemplateMiniWireframe preset={preset} tall />
                  <div className="space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-sm font-semibold text-foreground">
                        {preset.name}
                      </span>
                      <Badge
                        variant={
                          preset.atsCompatibility === "strict"
                            ? "secondary"
                            : "outline"
                        }
                        className={cn(
                          "shrink-0 px-1.5 py-0 text-[10px]",
                          preset.atsCompatibility === "strict"
                            ? "bg-emerald-50 text-emerald-800"
                            : "border-amber-300 bg-amber-50 text-amber-900",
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
                  </div>
                </button>
              );
            })}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
