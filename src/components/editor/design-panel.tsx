"use client";

import { RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { PAGE_SIZES, type CvPageSize, type CvStyleOverrides } from "@/lib/cv/schema";
import {
  HEADER_ALIGNMENTS,
  HEADING_STYLES,
  SELF_HOSTED_FONTS,
  TEMPLATE_PRESETS,
  resolveTemplateStyle,
  type HeaderAlignment,
  type HeadingStyle,
} from "@/lib/cv/templates";

const ACCENT_SWATCHES = [
  "#1e3a8a",
  "#0f172a",
  "#0f766e",
  "#1d4ed8",
  "#7c2d12",
  "#4c1d95",
  "#14532d",
  "#991b1b",
] as const;

export interface DesignPanelProps {
  templateId: string;
  styleOverrides?: CvStyleOverrides;
  onChangeTemplate: (templateId: string) => void;
  onChangeStyle: (overrides: CvStyleOverrides | undefined) => void;
}

export function DesignPanel({
  templateId,
  styleOverrides,
  onChangeTemplate,
  onChangeStyle,
}: DesignPanelProps) {
  const effective = resolveTemplateStyle(templateId, styleOverrides);

  function patchStyle<K extends keyof CvStyleOverrides>(
    key: K,
    value: CvStyleOverrides[K],
  ) {
    onChangeStyle({
      ...(styleOverrides ?? {}),
      [key]: value,
    });
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-semibold">Design &amp; Template</h2>
          <p className="text-xs text-muted-foreground">
            Changes apply immediately to both the live preview and Chromium PDF.
          </p>
        </div>
        {styleOverrides && Object.keys(styleOverrides).length > 0 ? (
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => onChangeStyle(undefined)}
          >
            <RotateCcw className="mr-1.5 h-3.5 w-3.5" />
            Reset style
          </Button>
        ) : null}
      </div>

      {/* Template Gallery */}
      <div className="space-y-2">
        <Label className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          Template ({TEMPLATE_PRESETS.length} original presets)
        </Label>
        <div className="grid gap-2 sm:grid-cols-2">
          {TEMPLATE_PRESETS.map((preset) => {
            const active = preset.id === templateId;
            return (
              <button
                key={preset.id}
                type="button"
                data-template-option={preset.id}
                onClick={() => onChangeTemplate(preset.id)}
                className={`rounded-lg border p-2.5 text-left transition-colors ${
                  active
                    ? "border-primary bg-primary/5 ring-1 ring-primary"
                    : "border-border hover:bg-muted/40"
                }`}
              >
                <div className="flex items-center justify-between gap-1.5">
                  <span className="text-xs font-semibold text-foreground">
                    {preset.name}
                  </span>
                  <span
                    className="h-3 w-3 rounded-full border"
                    style={{ backgroundColor: preset.defaultStyle.accentColor }}
                  />
                </div>
                <p className="mt-0.5 text-[11px] text-muted-foreground">
                  {preset.layout}
                  {preset.atsCompatibility === "modern-only"
                    ? " · Modern ATS only"
                    : " · Strict ATS"}
                </p>
              </button>
            );
          })}
        </div>
      </div>

      {/* Page & Typography */}
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1">
          <Label htmlFor="design-page-size" className="text-xs">
            Page format
          </Label>
          <select
            id="design-page-size"
            className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-xs"
            value={effective.pageSize}
            onChange={(e) =>
              patchStyle("pageSize", e.target.value as CvPageSize)
            }
          >
            {PAGE_SIZES.map((size) => (
              <option key={size} value={size}>
                {size}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-1">
          <Label htmlFor="design-heading-style" className="text-xs">
            Section heading style
          </Label>
          <select
            id="design-heading-style"
            className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-xs"
            value={effective.headingStyle}
            onChange={(e) =>
              patchStyle("headingStyle", e.target.value as HeadingStyle)
            }
          >
            {HEADING_STYLES.map((style) => (
              <option key={style} value={style}>
                {style}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-1">
          <Label htmlFor="design-body-font" className="text-xs">
            Body font (self-hosted OFL)
          </Label>
          <select
            id="design-body-font"
            className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-xs"
            value={effective.bodyFont}
            onChange={(e) => patchStyle("bodyFont", e.target.value)}
          >
            {SELF_HOSTED_FONTS.map((font) => (
              <option key={font.id} value={font.id}>
                {font.label} ({font.category})
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-1">
          <Label htmlFor="design-heading-font" className="text-xs">
            Heading font
          </Label>
          <select
            id="design-heading-font"
            className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-xs"
            value={effective.headingFont}
            onChange={(e) => patchStyle("headingFont", e.target.value)}
          >
            {SELF_HOSTED_FONTS.map((font) => (
              <option key={font.id} value={font.id}>
                {font.label} ({font.category})
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Sizing & Margins */}
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1">
          <div className="flex justify-between text-xs">
            <Label htmlFor="design-font-size">Base font size</Label>
            <span className="font-mono text-muted-foreground">
              {effective.baseFontSizePt}pt
            </span>
          </div>
          <input
            id="design-font-size"
            type="range"
            min={8.5}
            max={13}
            step={0.5}
            value={effective.baseFontSizePt}
            onChange={(e) =>
              patchStyle("baseFontSizePt", Number(e.target.value))
            }
            className="w-full"
          />
        </div>

        <div className="space-y-1">
          <div className="flex justify-between text-xs">
            <Label htmlFor="design-line-height">Line height</Label>
            <span className="font-mono text-muted-foreground">
              {effective.lineHeight.toFixed(2)}
            </span>
          </div>
          <input
            id="design-line-height"
            type="range"
            min={1.15}
            max={1.7}
            step={0.05}
            value={effective.lineHeight}
            onChange={(e) => patchStyle("lineHeight", Number(e.target.value))}
            className="w-full"
          />
        </div>

        <div className="space-y-1">
          <div className="flex justify-between text-xs">
            <Label htmlFor="design-margin-x">Horizontal margin</Label>
            <span className="font-mono text-muted-foreground">
              {effective.marginHorizontalMm}mm
            </span>
          </div>
          <input
            id="design-margin-x"
            type="range"
            min={10}
            max={25}
            step={1}
            value={effective.marginHorizontalMm}
            onChange={(e) =>
              patchStyle("marginHorizontalMm", Number(e.target.value))
            }
            className="w-full"
          />
        </div>

        <div className="space-y-1">
          <div className="flex justify-between text-xs">
            <Label htmlFor="design-margin-y">Vertical margin</Label>
            <span className="font-mono text-muted-foreground">
              {effective.marginVerticalMm}mm
            </span>
          </div>
          <input
            id="design-margin-y"
            type="range"
            min={10}
            max={25}
            step={1}
            value={effective.marginVerticalMm}
            onChange={(e) =>
              patchStyle("marginVerticalMm", Number(e.target.value))
            }
            className="w-full"
          />
        </div>
      </div>

      {/* Accent Color & Header Alignment */}
      <div className="space-y-3">
        <div className="space-y-1.5">
          <Label className="text-xs">Accent color</Label>
          <div className="flex flex-wrap items-center gap-2">
            {ACCENT_SWATCHES.map((hex) => (
              <button
                key={hex}
                type="button"
                aria-label={`Accent ${hex}`}
                onClick={() => patchStyle("accentColor", hex)}
                className={`h-6 w-6 rounded-full border-2 ${
                  effective.accentColor.toLowerCase() === hex
                    ? "border-foreground scale-110"
                    : "border-transparent"
                }`}
                style={{ backgroundColor: hex }}
              />
            ))}
            <input
              type="color"
              aria-label="Custom accent color"
              value={effective.accentColor}
              onChange={(e) => patchStyle("accentColor", e.target.value)}
              className="h-7 w-9 cursor-pointer rounded border bg-transparent p-0.5"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 pt-1">
          <div className="flex items-center gap-2">
            <Label className="text-xs">Header alignment:</Label>
            {HEADER_ALIGNMENTS.map((align) => (
              <Button
                key={align}
                type="button"
                size="sm"
                variant={
                  effective.headerAlignment === align ? "default" : "outline"
                }
                className="h-7 px-2.5 text-xs capitalize"
                onClick={() =>
                  patchStyle("headerAlignment", align as HeaderAlignment)
                }
              >
                {align}
              </Button>
            ))}
          </div>

          <label className="flex items-center gap-2 text-xs">
            <input
              type="checkbox"
              checked={effective.showPageNumbers}
              onChange={(e) => patchStyle("showPageNumbers", e.target.checked)}
            />
            Show page numbers
          </label>
        </div>
      </div>
    </div>
  );
}
