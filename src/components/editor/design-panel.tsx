"use client";

import { useRef, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  Eye,
  EyeOff,
  GripVertical,
  Minus,
  Plus,
  RotateCcw,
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
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import {
  PAGE_SIZES,
  type CvPageSize,
  type CvSection,
  type CvStyleOverrides,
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
  { hex: "#0f172a", label: "Obsidian" },
  { hex: "#111827", label: "Academic Ink" },
  { hex: "#1d4ed8", label: "Royal Blue" },
  { hex: "#0f766e", label: "Teal" },
  { hex: "#334155", label: "Slate" },
  { hex: "#4338ca", label: "Indigo" },
  { hex: "#be123c", label: "Rose" },
  { hex: "#7c2d12", label: "Terracotta" },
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
  { id: "footer", label: "Footer" },
] as const;

type AnchorId = (typeof ANCHOR_ITEMS)[number]["id"];
type LayoutFilter = "all" | "classic" | "header-two-column" | "sidebar";

export interface DesignPanelProps {
  templateId: string;
  styleOverrides?: CvStyleOverrides;
  onChangeTemplate: (templateId: string) => void;
  onChangeStyle: (next: CvStyleOverrides | undefined) => void;
  sections?: readonly CvSection[];
  onMoveSection?: (fromIndex: number, toIndex: number) => void;
  onToggleSectionVisible?: (sectionId: string) => void;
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
  unit,
  onChange,
}: {
  id: string;
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  unit?: string;
  onChange: (next: number) => void;
}) {
  const stepCount = Math.max(2, Math.min(10, Math.round((max - min) / step)));

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <Label htmlFor={id} className="text-xs font-semibold text-foreground">
          {label}
        </Label>
        <span className="font-mono text-xs text-muted-foreground">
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

function TemplateMiniWireframe({ preset }: { preset: CvTemplatePreset }) {
  const accent = preset.defaultStyle.accentColor;
  const centered = preset.defaultStyle.headerAlignment === "center";
  const sidebarBg = preset.defaultStyle.secondaryBackground ?? "#f1f5f9";

  return (
    <div
      aria-hidden="true"
      className="h-16 w-full overflow-hidden rounded-lg border border-black/[0.07] bg-white p-2 shadow-2xs"
    >
      {preset.layout === "classic" ? (
        <div className="space-y-1.5">
          <div className={cn("space-y-0.5", centered && "flex flex-col items-center")}>
            <div className="h-1.5 w-12 rounded-full" style={{ backgroundColor: accent }} />
            <div className="h-1 w-16 rounded-full bg-slate-200" />
          </div>
          <div className="h-px w-full" style={{ backgroundColor: accent, opacity: 0.45 }} />
          <div className="space-y-1">
            <div className="h-1 w-full rounded-full bg-slate-200" />
            <div className="h-1 w-4/5 rounded-full bg-slate-200" />
            <div className="h-1 w-5/6 rounded-full bg-slate-100" />
          </div>
        </div>
      ) : preset.layout === "header-two-column" ? (
        <div className="space-y-1.5">
          <div className="h-1.5 w-14 rounded-full" style={{ backgroundColor: accent }} />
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

export function DesignPanel({
  templateId,
  styleOverrides,
  onChangeTemplate,
  onChangeStyle,
  sections,
  onMoveSection,
  onToggleSectionVisible,
}: DesignPanelProps) {
  const templates = listTemplates();
  const activePreset = getTemplateOrDefault(templateId);
  const resolved = resolveTemplateStyle(templateId, styleOverrides);

  const [activeAnchor, setActiveAnchor] = useState<AnchorId>("document");
  const [layoutFilter, setLayoutFilter] = useState<LayoutFilter>("all");
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const sectionRefs = useRef<Partial<Record<AnchorId, HTMLDivElement | null>>>({});

  const visibleTemplates = templates.filter((preset) => {
    if (layoutFilter === "all") return true;
    if (layoutFilter === "sidebar") {
      return preset.layout === "sidebar-left" || preset.layout === "sidebar-right";
    }
    return preset.layout === layoutFilter;
  });

  function updateOverride<K extends keyof CvStyleOverrides>(
    key: K,
    value: CvStyleOverrides[K],
  ) {
    onChangeStyle({
      ...(styleOverrides ?? {}),
      [key]: value,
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
      onChangeTemplate("executive-split");
    }
  }

  const currentColumnMode = layoutGroupFromPrimitive(activePreset.layout);
  const activeEntryStyle: EntryStyle = resolved.entryStyle ?? "inline";
  const activeHeadingCase: HeadingCase =
    resolved.headingCase ??
    (resolved.headingStyle === "underline" || resolved.headingStyle === "accent-bar"
      ? "capitalize"
      : "uppercase");

  return (
    <div className="grid gap-4 sm:grid-cols-[106px_minmax(0,1fr)] items-start">
      {/* Sticky Anchor Jump Rail */}
      <aside
        aria-label="Customize sections"
        data-testid="customize-anchor-rail"
        className="flex gap-1 overflow-x-auto pb-1 sm:sticky sm:top-2 sm:flex-col sm:overflow-visible sm:pb-0"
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
          ref={(el) => {
            sectionRefs.current.document = el;
          }}
          className="scroll-mt-4"
        >
          <Card className="rounded-2xl border-border/80 bg-white shadow-xs">
            <CardHeader className="pb-3">
              <CardTitle className="text-lg">Document Settings</CardTitle>
              <CardDescription className="text-xs">
                Paper dimensions and ATS profile for Chromium PDF export.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="space-y-1.5">
                <Label htmlFor="design-page-size" className="text-xs font-semibold">
                  Page format
                </Label>
                <NativeSelect
                  id="design-page-size"
                  value={resolved.pageSize}
                  onChange={(e) =>
                    updateOverride("pageSize", e.target.value as CvPageSize)
                  }
                >
                  {PAGE_SIZES.map((size) => (
                    <option key={size} value={size}>
                      {size === "A4" ? "A4 (210 × 297 mm)" : "US Letter (8.5 × 11 in)"}
                    </option>
                  ))}
                </NativeSelect>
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

        {/* 2. Design Templates */}
        <div
          ref={(el) => {
            sectionRefs.current.templates = el;
          }}
          className="scroll-mt-4"
        >
          <Card className="rounded-2xl border-border/80 bg-white shadow-xs">
            <CardHeader className="pb-3">
              <CardTitle className="text-lg">Design Templates</CardTitle>
              <CardDescription className="text-xs">
                Switch your entire resume layout with one click. All {templates.length}{" "}
                presets render identically in Live Preview and PDF.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex flex-wrap gap-1.5">
                {(
                  [
                    ["all", "All"],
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
            </CardContent>
          </Card>
        </div>

        {/* 3. Layout & Section Order */}
        <div
          ref={(el) => {
            sectionRefs.current.layout = el;
          }}
          className="scroll-mt-4"
        >
          <Card className="rounded-2xl border-border/80 bg-white shadow-xs">
            <CardHeader className="pb-3">
              <CardTitle className="text-lg">Layout</CardTitle>
              <CardDescription className="text-xs">
                Choose column structure and reorder resume sections.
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
                    <div className="grid w-10 grid-cols-[1fr_1.6fr] gap-1" aria-hidden="true">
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

              {sections && sections.length > 0 && onMoveSection ? (
                <div className="space-y-2 pt-1">
                  <Label className="text-xs font-semibold">
                    Change Section Layout
                  </Label>
                  <div className="flex items-center justify-center gap-2 rounded-xl bg-muted/75 px-3 py-3 text-xs font-semibold text-foreground/80">
                    <UserRound className="size-4 text-muted-foreground" />
                    <span>Personal Details</span>
                  </div>
                  <div className="space-y-1.5">
                    {sections.map((section, idx) => (
                      <div
                        key={section.id}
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
                              onClick={() => onToggleSectionVisible(section.id)}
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
                    ))}
                  </div>
                </div>
              ) : null}
            </CardContent>
          </Card>
        </div>

        {/* 4. Font Size */}
        <div
          ref={(el) => {
            sectionRefs.current["font-size"] = el;
          }}
          className="scroll-mt-4"
        >
          <Card className="rounded-2xl border-border/80 bg-white shadow-xs">
            <CardHeader className="pb-3">
              <CardTitle className="text-lg">Font Size</CardTitle>
              <CardDescription className="text-xs">
                Adjust body scale; headings and metadata scale proportionally.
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
            </CardContent>
          </Card>
        </div>

        {/* 5. Spacing */}
        <div
          ref={(el) => {
            sectionRefs.current.spacing = el;
          }}
          className="scroll-mt-4"
        >
          <Card className="rounded-2xl border-border/80 bg-white shadow-xs">
            <CardHeader className="pb-3">
              <CardTitle className="text-lg">Spacing</CardTitle>
              <CardDescription className="text-xs">
                Fine-tune reading density and page margins to fit cleanly on 1–2 pages.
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

        {/* 6. Entry Layout */}
        <div
          ref={(el) => {
            sectionRefs.current.entries = el;
          }}
          className="scroll-mt-4"
        >
          <Card className="rounded-2xl border-border/80 bg-white shadow-xs">
            <CardHeader className="pb-3">
              <CardTitle className="text-lg">Entry Layout</CardTitle>
              <CardDescription className="text-xs">
                Choose how roles, organizations, dates, and locations align.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-2">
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
                  <div className="grid w-16 grid-cols-[1.5fr_0.9fr] gap-1.5" aria-hidden="true">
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
            </CardContent>
          </Card>
        </div>

        {/* 7. Section Headings */}
        <div
          ref={(el) => {
            sectionRefs.current.headings = el;
          }}
          className="scroll-mt-4"
        >
          <Card className="rounded-2xl border-border/80 bg-white shadow-xs">
            <CardHeader className="pb-3">
              <CardTitle className="text-lg">Section Headings</CardTitle>
              <CardDescription className="text-xs">
                Select divider style and capitalization for section titles.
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
                    ] as const
                  ).map(([styleKey, label]) => (
                    <ToggleGroupItem
                      key={styleKey}
                      value={styleKey}
                      variant="outline"
                      className="flex h-auto flex-col items-start gap-1.5 rounded-xl px-3 py-2.5 data-[state=on]:border-indigo-600 data-[state=on]:bg-indigo-50/60 data-[state=on]:text-indigo-700"
                    >
                      <div className="flex w-full items-center gap-1" aria-hidden="true">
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
                  className="grid w-full grid-cols-2 gap-2"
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
            </CardContent>
          </Card>
        </div>

        {/* 8. Font */}
        <div
          ref={(el) => {
            sectionRefs.current.font = el;
          }}
          className="scroll-mt-4"
        >
          <Card className="rounded-2xl border-border/80 bg-white shadow-xs">
            <CardHeader className="pb-3">
              <CardTitle className="text-lg">Font</CardTitle>
              <CardDescription className="text-xs">
                Self-hosted SIL OFL typography bundled locally for reliable PDF export.
              </CardDescription>
            </CardHeader>
            <CardContent className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="design-body-font" className="text-xs font-semibold">
                  Body Font
                </Label>
                <NativeSelect
                  id="design-body-font"
                  value={resolved.bodyFont}
                  onChange={(e) => updateOverride("bodyFont", e.target.value)}
                >
                  {SELF_HOSTED_FONTS.map((font) => (
                    <option key={font.id} value={font.id}>
                      {font.label}
                    </option>
                  ))}
                </NativeSelect>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="design-heading-font" className="text-xs font-semibold">
                  Heading Font
                </Label>
                <NativeSelect
                  id="design-heading-font"
                  value={resolved.headingFont}
                  onChange={(e) => updateOverride("headingFont", e.target.value)}
                >
                  {SELF_HOSTED_FONTS.map((font) => (
                    <option key={font.id} value={font.id}>
                      {font.label}
                    </option>
                  ))}
                </NativeSelect>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* 9. Colors */}
        <div
          ref={(el) => {
            sectionRefs.current.colors = el;
          }}
          className="scroll-mt-4"
        >
          <Card className="rounded-2xl border-border/80 bg-white shadow-xs">
            <CardHeader className="pb-3">
              <CardTitle className="text-lg">Colors</CardTitle>
              <CardDescription className="text-xs">
                Primary accent color used for headings, links, and borders.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                {ACCENT_SWATCHES.map((swatch) => {
                  const active =
                    resolved.accentColor.toLowerCase() === swatch.hex.toLowerCase();
                  return (
                    <button
                      key={swatch.hex}
                      type="button"
                      aria-label={`Accent color ${swatch.label}`}
                      onClick={() => updateOverride("accentColor", swatch.hex)}
                      className={cn(
                        "size-8 rounded-full border-2 transition-transform hover:scale-105",
                        active
                          ? "border-indigo-600 ring-2 ring-indigo-600/30 ring-offset-2"
                          : "border-white shadow-xs ring-1 ring-black/10",
                      )}
                      style={{ backgroundColor: swatch.hex }}
                    />
                  );
                })}
                <label className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-border bg-muted/40 px-3 py-1 text-xs font-medium text-foreground hover:bg-muted/70">
                  <input
                    type="color"
                    aria-label="Custom accent color"
                    className="size-4 cursor-pointer border-0 bg-transparent p-0"
                    value={resolved.accentColor}
                    onChange={(e) => updateOverride("accentColor", e.target.value)}
                  />
                  <span className="font-mono text-[11px] uppercase">
                    {resolved.accentColor}
                  </span>
                </label>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* 10. Header */}
        <div
          ref={(el) => {
            sectionRefs.current.header = el;
          }}
          className="scroll-mt-4"
        >
          <Card className="rounded-2xl border-border/80 bg-white shadow-xs">
            <CardHeader className="pb-3">
              <CardTitle className="text-lg">Header</CardTitle>
              <CardDescription className="text-xs">
                Align name, headline, and contact row at the top of your resume.
              </CardDescription>
            </CardHeader>
            <CardContent>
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
                  className="h-10 rounded-xl text-xs font-medium data-[state=on]:border-indigo-600 data-[state=on]:bg-indigo-50/60 data-[state=on]:text-indigo-700"
                >
                  Left aligned
                </ToggleGroupItem>
                <ToggleGroupItem
                  value="center"
                  variant="outline"
                  className="h-10 rounded-xl text-xs font-medium data-[state=on]:border-indigo-600 data-[state=on]:bg-indigo-50/60 data-[state=on]:text-indigo-700"
                >
                  Centered
                </ToggleGroupItem>
              </ToggleGroup>
            </CardContent>
          </Card>
        </div>

        {/* 11. Footer & Reset */}
        <div
          ref={(el) => {
            sectionRefs.current.footer = el;
          }}
          className="scroll-mt-4"
        >
          <Card className="rounded-2xl border-border/80 bg-white shadow-xs">
            <CardHeader className="pb-3">
              <CardTitle className="text-lg">Footer</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center justify-between gap-3 rounded-xl border border-border/70 px-3.5 py-2.5">
                <div className="space-y-0.5">
                  <Label
                    htmlFor="design-show-page-numbers"
                    className="text-xs font-semibold"
                  >
                    Show page numbers
                  </Label>
                  <p className="text-[11px] text-muted-foreground">
                    Display &ldquo;1 / 2&rdquo; footer counters on multi-page exports.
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
    </div>
  );
}
