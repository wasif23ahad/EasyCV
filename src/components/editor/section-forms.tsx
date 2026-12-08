"use client";

import { useRef, useState } from "react";
import {
  AlignCenter,
  AlignJustify,
  AlignLeft,
  AlignRight,
  ArrowDown,
  ArrowUp,
  Bold,
  Calendar,
  Camera,
  ChevronLeft,
  ChevronRight,
  Eye,
  EyeOff,
  GripVertical,
  Italic,
  Link2,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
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
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import {
  LANGUAGE_PROFICIENCY_LEVELS,
  type CvBasics,
  type CvEntry,
  type CvSection,
  type CvSectionType,
  type CvTextAlign,
  type LanguageProficiency,
} from "@/lib/cv/schema";
import { createDefaultEntry, reorderItems } from "@/lib/cv/editor-helpers";

const MONTH_LABELS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
] as const;

function CvMonthYearInput({
  value,
  onChange,
  placeholder,
  disabled,
}: {
  value: string;
  onChange: (next: string) => void;
  placeholder?: string;
  disabled?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const parsedMatch = /^(\d{4})(?:-(\d{2}))?$/.exec(value.trim());
  const defaultYear = parsedMatch?.[1]
    ? Number(parsedMatch[1])
    : new Date().getFullYear();
  const selectedMonth = parsedMatch?.[2] ? Number(parsedMatch[2]) : null;
  const [pickerYear, setPickerYear] = useState<number>(defaultYear);

  return (
    <div className="relative flex flex-1 items-center">
      <Input
        disabled={disabled}
        value={value}
        onChange={(ev) => onChange(ev.target.value)}
        placeholder={placeholder ?? "YYYY-MM"}
        className="pr-9"
      />
      {!disabled ? (
        <Popover
          open={open}
          onOpenChange={(nextOpen) => {
            if (nextOpen) {
              setPickerYear(defaultYear);
            }
            setOpen(nextOpen);
          }}
        >
          <PopoverTrigger asChild>
            <button
              type="button"
              aria-label="Pick month and year"
              className="absolute right-1.5 flex size-6 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            >
              <Calendar className="size-3.5" />
            </button>
          </PopoverTrigger>
          <PopoverContent align="end" className="w-60 space-y-3 p-3">
            <div className="flex items-center justify-between">
              <Button
                type="button"
                size="icon"
                variant="ghost"
                className="size-7 rounded-lg"
                aria-label="Previous year"
                onClick={() => setPickerYear((y) => y - 1)}
              >
                <ChevronLeft className="size-3.5" />
              </Button>
              <span className="text-xs font-semibold tabular-nums">
                {pickerYear}
              </span>
              <Button
                type="button"
                size="icon"
                variant="ghost"
                className="size-7 rounded-lg"
                aria-label="Next year"
                onClick={() => setPickerYear((y) => y + 1)}
              >
                <ChevronRight className="size-3.5" />
              </Button>
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              {MONTH_LABELS.map((month, idx) => {
                const monthNum = idx + 1;
                const isSelected =
                  parsedMatch?.[1] === String(pickerYear) &&
                  selectedMonth === monthNum;
                return (
                  <button
                    key={month}
                    type="button"
                    onClick={() => {
                      onChange(
                        `${pickerYear}-${String(monthNum).padStart(2, "0")}`,
                      );
                      setOpen(false);
                    }}
                    className={`rounded-lg px-2 py-1.5 text-xs font-medium transition-colors ${
                      isSelected
                        ? "bg-primary text-primary-foreground"
                        : "hover:bg-muted text-foreground"
                    }`}
                  >
                    {month}
                  </button>
                );
              })}
            </div>
            <div className="flex items-center justify-between border-t border-border/60 pt-2">
              <Button
                type="button"
                size="sm"
                variant="ghost"
                className="h-7 rounded-lg px-2 text-xs text-muted-foreground"
                onClick={() => {
                  onChange(String(pickerYear));
                  setOpen(false);
                }}
              >
                Year only ({pickerYear})
              </Button>
              {value ? (
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  className="h-7 rounded-lg px-2 text-xs text-muted-foreground hover:text-destructive"
                  onClick={() => {
                    onChange("");
                    setOpen(false);
                  }}
                >
                  Clear
                </Button>
              ) : null}
            </div>
          </PopoverContent>
        </Popover>
      ) : null}
    </div>
  );
}

const QUICK_LINK_PRESETS = [
  { label: "LinkedIn", placeholder: "https://linkedin.com/in/username" },
  { label: "GitHub", placeholder: "https://github.com/username" },
  { label: "Portfolio", placeholder: "https://yourportfolio.dev" },
  { label: "Website", placeholder: "https://example.com" },
  { label: "ORCID", placeholder: "https://orcid.org/0000-0000-0000-0000" },
  { label: "Medium", placeholder: "https://medium.com/@username" },
  { label: "X", placeholder: "https://x.com/username" },
] as const;

const QUICK_EXTRA_DETAIL_LABELS = [
  "Nationality",
  "Visa / Work Auth",
  "Availability",
  "Date of Birth",
  "Pronouns",
] as const;

async function resizePhotoToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Could not read image file."));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("Invalid image file."));
      img.onload = () => {
        const maxDim = 256;
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          reject(new Error("Canvas unavailable."));
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL("image/jpeg", 0.82));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

function wrapTextareaSelection(
  textarea: HTMLTextAreaElement | null,
  currentValue: string,
  prefix: string,
  suffix: string,
  placeholder: string,
): string {
  if (!textarea) {
    return `${currentValue}${currentValue ? " " : ""}${prefix}${placeholder}${suffix}`;
  }
  const start = textarea.selectionStart ?? currentValue.length;
  const end = textarea.selectionEnd ?? currentValue.length;
  const selected = currentValue.slice(start, end) || placeholder;
  return `${currentValue.slice(0, start)}${prefix}${selected}${suffix}${currentValue.slice(end)}`;
}

export function BasicsForm({
  basics,
  onChange,
  onEnablePhoto,
  hideHeader = false,
}: {
  basics: CvBasics;
  onChange: (next: CvBasics) => void;
  onEnablePhoto?: () => void;
  hideHeader?: boolean;
}) {
  const [linkDragIdx, setLinkDragIdx] = useState<number | null>(null);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const photoInputRef = useRef<HTMLInputElement | null>(null);

  function updateField<K extends keyof CvBasics>(key: K, value: CvBasics[K]) {
    onChange({ ...basics, [key]: value });
  }

  function updateLink(index: number, field: "label" | "url", value: string) {
    const nextLinks = basics.links.map((item, idx) =>
      idx === index ? { ...item, [field]: value } : item,
    );
    updateField("links", nextLinks);
  }

  function addLink(label = "Portfolio", url = "https://example.com") {
    updateField("links", [...basics.links, { label, url }]);
  }

  function removeLink(index: number) {
    updateField(
      "links",
      basics.links.filter((_, idx) => idx !== index),
    );
  }

  function moveLink(from: number, to: number) {
    updateField("links", reorderItems(basics.links, from, to));
  }

  const extraDetails = basics.extraDetails ?? [];

  function addExtraDetail(label: string) {
    updateField("extraDetails", [...extraDetails, { label, value: "" }]);
  }

  function updateExtraDetail(
    index: number,
    field: "label" | "value",
    value: string,
  ) {
    const next = extraDetails.map((item, idx) =>
      idx === index ? { ...item, [field]: value } : item,
    );
    updateField("extraDetails", next);
  }

  function removeExtraDetail(index: number) {
    const next = extraDetails.filter((_, idx) => idx !== index);
    updateField("extraDetails", next.length > 0 ? next : undefined);
  }

  async function handlePhotoUpload(file: File | undefined) {
    if (!file) return;
    setPhotoError(null);
    if (!file.type.startsWith("image/")) {
      setPhotoError("Please select a PNG, JPEG, or WebP image.");
      return;
    }
    try {
      const dataUrl = await resizePhotoToDataUrl(file);
      updateField("photoUrl", dataUrl);
      onEnablePhoto?.();
    } catch {
      setPhotoError("Could not process image file.");
    }
  }

  return (
    <div className="space-y-4">
      <div
        className={
          hideHeader
            ? "flex flex-wrap items-center justify-between gap-2"
            : "flex flex-wrap items-center justify-between gap-3"
        }
      >
        {hideHeader ? (
          <p className="text-xs font-medium text-muted-foreground">
            Contact links, optional details &amp; profile photo
          </p>
        ) : (
          <div>
            <h2 className="text-base font-semibold">Contact &amp; Basics</h2>
            <p className="text-xs text-muted-foreground">
              Header identity, contact links, optional details, and photo.
            </p>
          </div>
        )}

        {/* Optional Profile Photo Upload */}
        <div className="flex items-center gap-2">
          <input
            ref={photoInputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            className="hidden"
            onChange={(e) => {
              void handlePhotoUpload(e.target.files?.[0]);
              e.target.value = "";
            }}
          />
          {basics.photoUrl ? (
            <div className="flex items-center gap-2">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={basics.photoUrl}
                alt="Profile thumbnail"
                className="size-9 rounded-full object-cover ring-1 ring-border"
              />
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="h-8 rounded-xl text-xs"
                onClick={() => photoInputRef.current?.click()}
              >
                Change
              </Button>
              <Button
                type="button"
                size="icon"
                variant="ghost"
                className="size-8 rounded-xl text-muted-foreground hover:text-destructive"
                aria-label="Remove profile photo"
                onClick={() => updateField("photoUrl", undefined)}
              >
                <X className="size-3.5" />
              </Button>
            </div>
          ) : (
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="h-8 rounded-xl text-xs"
              onClick={() => photoInputRef.current?.click()}
            >
              <Camera className="size-3.5" />
              Add photo
            </Button>
          )}
        </div>
      </div>

      {photoError ? (
        <p className="text-xs text-destructive">{photoError}</p>
      ) : null}

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1">
          <Label htmlFor="cv-full-name">Full name</Label>
          <Input
            id="cv-full-name"
            value={basics.fullName}
            onChange={(e) => updateField("fullName", e.target.value)}
            placeholder="Alex Rivera"
          />
        </div>
        <div className="space-y-1">
          <Label htmlFor="cv-headline">Headline / Title</Label>
          <Input
            id="cv-headline"
            value={basics.headline ?? ""}
            onChange={(e) =>
              updateField("headline", e.target.value || undefined)
            }
            placeholder="Senior Software Engineer"
          />
        </div>
        <div className="space-y-1">
          <Label htmlFor="cv-email">Email</Label>
          <Input
            id="cv-email"
            type="email"
            value={basics.email}
            onChange={(e) => updateField("email", e.target.value)}
            placeholder="alex@example.com"
          />
        </div>
        <div className="space-y-1">
          <Label htmlFor="cv-phone">Phone</Label>
          <Input
            id="cv-phone"
            value={basics.phone ?? ""}
            onChange={(e) => updateField("phone", e.target.value || undefined)}
            placeholder="+880 1712 345678"
          />
        </div>
        <div className="space-y-1 sm:col-span-2">
          <Label htmlFor="cv-location">Location</Label>
          <Input
            id="cv-location"
            value={basics.location ?? ""}
            onChange={(e) =>
              updateField("location", e.target.value || undefined)
            }
            placeholder="Dhaka, Bangladesh"
          />
        </div>
      </div>

      {/* Drag-Reorderable Links */}
      <div className="space-y-2 pt-2">
        <div className="flex items-center justify-between">
          <Label>Links</Label>
          <Button
            type="button"
            size="sm"
            variant="outline"
            className="h-8 rounded-xl text-xs"
            onClick={() => addLink()}
          >
            <Plus className="mr-1 h-3.5 w-3.5" />
            Add link
          </Button>
        </div>
        {basics.links.length === 0 ? (
          <p className="text-xs text-muted-foreground">No links added yet.</p>
        ) : (
          <div className="space-y-2">
            {basics.links.map((link, idx) => (
              <div
                key={`link-${idx}`}
                draggable
                onDragStart={() => setLinkDragIdx(idx)}
                onDragOver={(ev) => ev.preventDefault()}
                onDrop={() => {
                  if (linkDragIdx !== null && linkDragIdx !== idx) {
                    moveLink(linkDragIdx, idx);
                  }
                  setLinkDragIdx(null);
                }}
                onDragEnd={() => setLinkDragIdx(null)}
                className="grid grid-cols-[auto_0.9fr_1.5fr_auto] items-center gap-1.5"
              >
                <GripVertical
                  className="size-4 cursor-grab text-muted-foreground/50"
                  aria-hidden="true"
                />
                <Input
                  aria-label={`Link label ${idx + 1}`}
                  value={link.label}
                  onChange={(e) => updateLink(idx, "label", e.target.value)}
                  placeholder="GitHub"
                />
                <Input
                  aria-label={`Link URL ${idx + 1}`}
                  value={link.url}
                  onChange={(e) => updateLink(idx, "url", e.target.value)}
                  placeholder="https://github.com/username"
                />
                <Button
                  type="button"
                  size="icon"
                  variant="ghost"
                  aria-label="Remove link"
                  onClick={() => removeLink(idx)}
                >
                  <Trash2 className="h-4 w-4 text-muted-foreground" />
                </Button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Extra Personal Details */}
      {extraDetails.length > 0 ? (
        <div className="space-y-2 pt-1">
          <Label>Additional Details</Label>
          <div className="space-y-2">
            {extraDetails.map((item, idx) => (
              <div
                key={`extra-${idx}`}
                className="grid grid-cols-[0.9fr_1.5fr_auto] items-center gap-2"
              >
                <Input
                  aria-label={`Detail label ${idx + 1}`}
                  value={item.label}
                  onChange={(e) =>
                    updateExtraDetail(idx, "label", e.target.value)
                  }
                  placeholder="Nationality"
                />
                <Input
                  aria-label={`Detail value ${idx + 1}`}
                  value={item.value}
                  onChange={(e) =>
                    updateExtraDetail(idx, "value", e.target.value)
                  }
                  placeholder="Value..."
                />
                <Button
                  type="button"
                  size="icon"
                  variant="ghost"
                  aria-label="Remove detail"
                  onClick={() => removeExtraDetail(idx)}
                >
                  <Trash2 className="h-4 w-4 text-muted-foreground" />
                </Button>
              </div>
            ))}
          </div>
        </div>
      ) : null}

      {/* Progressive + Add Details Chips */}
      <div className="space-y-2 rounded-xl border border-border/70 bg-muted/30 p-3">
        <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
          + Add details
        </p>
        <div className="flex flex-wrap gap-1.5">
          {QUICK_LINK_PRESETS.filter(
            (preset) =>
              !basics.links.some(
                (l) => l.label.toLowerCase() === preset.label.toLowerCase(),
              ),
          ).map((preset) => (
            <button
              key={preset.label}
              type="button"
              onClick={() => addLink(preset.label, preset.placeholder)}
              className="inline-flex items-center gap-1 rounded-full border border-border/80 bg-white px-2.5 py-1 text-xs font-medium text-foreground/85 transition-colors hover:border-foreground/35 hover:bg-muted/60"
            >
              <Plus className="size-3 text-muted-foreground" />
              {preset.label}
            </button>
          ))}
          {QUICK_EXTRA_DETAIL_LABELS.filter(
            (lbl) =>
              !extraDetails.some(
                (d) => d.label.toLowerCase() === lbl.toLowerCase(),
              ),
          ).map((lbl) => (
            <button
              key={lbl}
              type="button"
              onClick={() => addExtraDetail(lbl)}
              className="inline-flex items-center gap-1 rounded-full border border-border/80 bg-white px-2.5 py-1 text-xs font-medium text-foreground/85 transition-colors hover:border-foreground/35 hover:bg-muted/60"
            >
              <Plus className="size-3 text-muted-foreground" />
              {lbl}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

const TEXT_ALIGN_CLASS: Record<CvTextAlign, string> = {
  left: "text-left",
  center: "text-center",
  right: "text-right",
  justify: "text-justify",
};

const TEXT_ALIGN_OPTIONS: ReadonlyArray<{
  value: CvTextAlign;
  label: string;
  Icon: typeof AlignLeft;
}> = [
  { value: "left", label: "Align left", Icon: AlignLeft },
  { value: "center", label: "Align center", Icon: AlignCenter },
  { value: "right", label: "Align right", Icon: AlignRight },
  { value: "justify", label: "Justify text", Icon: AlignJustify },
];

function TextAlignToolbar({
  value,
  onChange,
}: {
  value?: CvTextAlign;
  onChange: (align: CvTextAlign) => void;
}) {
  const active: CvTextAlign = value ?? "left";
  return (
    <div
      role="group"
      aria-label="Text alignment"
      className="inline-flex items-center gap-0.5 rounded-md border border-border/70 bg-muted/40 p-0.5"
    >
      {TEXT_ALIGN_OPTIONS.map(({ value: option, label, Icon }) => {
        const isActive = active === option;
        return (
          <button
            key={option}
            type="button"
            title={label}
            aria-label={label}
            aria-pressed={isActive}
            onClick={() => onChange(option)}
            className={`flex size-5 items-center justify-center rounded-sm transition-colors ${
              isActive
                ? "bg-white text-foreground shadow-2xs ring-1 ring-border/70"
                : "text-muted-foreground hover:bg-white/70 hover:text-foreground"
            }`}
          >
            <Icon className="size-3" />
          </button>
        );
      })}
    </div>
  );
}

function FormattedTextarea({
  value,
  onChange,
  rows = 3,
  placeholder,
  className,
  textAlign,
  onChangeTextAlign,
}: {
  value: string;
  onChange: (next: string) => void;
  rows?: number;
  placeholder?: string;
  className?: string;
  textAlign?: CvTextAlign;
  onChangeTextAlign?: (align: CvTextAlign) => void;
}) {
  const ref = useRef<HTMLTextAreaElement | null>(null);
  const alignClass = textAlign ? TEXT_ALIGN_CLASS[textAlign] : "";

  return (
    <div className="flex-1 space-y-1">
      <div className="flex flex-wrap items-center gap-1">
        <Button
          type="button"
          size="icon"
          variant="ghost"
          className="size-6 rounded-md text-muted-foreground hover:text-foreground"
          title="Bold (**text**)"
          aria-label="Wrap selection in bold"
          onClick={() =>
            onChange(
              wrapTextareaSelection(ref.current, value, "**", "**", "bold text"),
            )
          }
        >
          <Bold className="size-3" />
        </Button>
        <Button
          type="button"
          size="icon"
          variant="ghost"
          className="size-6 rounded-md text-muted-foreground hover:text-foreground"
          title="Italic (*text*)"
          aria-label="Wrap selection in italic"
          onClick={() =>
            onChange(
              wrapTextareaSelection(ref.current, value, "*", "*", "italic text"),
            )
          }
        >
          <Italic className="size-3" />
        </Button>
        <Button
          type="button"
          size="icon"
          variant="ghost"
          className="size-6 rounded-md text-muted-foreground hover:text-foreground"
          title="Insert link ([label](https://...))"
          aria-label="Insert markdown link"
          onClick={() =>
            onChange(
              wrapTextareaSelection(
                ref.current,
                value,
                "[",
                "](https://example.com)",
                "link label",
              ),
            )
          }
        >
          <Link2 className="size-3" />
        </Button>
        {onChangeTextAlign ? (
          <>
            <span
              aria-hidden="true"
              className="mx-0.5 h-3.5 w-px bg-border/80"
            />
            <TextAlignToolbar value={textAlign} onChange={onChangeTextAlign} />
          </>
        ) : null}
        <Badge
          variant="secondary"
          className="ml-auto rounded-full bg-muted/60 px-1.5 py-0 text-[10px] font-normal text-muted-foreground"
        >
          Markdown
        </Badge>
      </div>
      <Textarea
        ref={ref}
        rows={rows}
        className={`${className ?? ""} ${alignClass}`.trim()}
        value={value}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
      />
    </div>
  );
}

function BulletsField({
  bullets,
  onChange,
  textAlign,
  onChangeTextAlign,
}: {
  bullets: readonly string[];
  onChange: (next: string[]) => void;
  textAlign?: CvTextAlign;
  onChangeTextAlign?: (align: CvTextAlign) => void;
}) {
  return (
    <div className="space-y-1.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Label className="text-xs">
          Bullets (supports **bold**, *italic*, [label](https://...))
        </Label>
        <div className="flex items-center gap-2">
          {onChangeTextAlign ? (
            <TextAlignToolbar value={textAlign} onChange={onChangeTextAlign} />
          ) : null}
          <Button
            type="button"
            size="sm"
            variant="ghost"
            className="h-6 px-2 text-xs"
            onClick={() => onChange([...bullets, ""])}
          >
            <Plus className="mr-1 h-3 w-3" />
            Add bullet
          </Button>
        </div>
      </div>
      <div className="space-y-2">
        {bullets.map((bullet, idx) => (
          <div key={idx} className="flex items-start gap-1.5">
            <FormattedTextarea
              rows={2}
              className="min-h-[52px] text-xs"
              value={bullet}
              textAlign={textAlign}
              placeholder="Quantified achievement or responsibility..."
              onChange={(nextVal) =>
                onChange(
                  bullets.map((item, bIdx) => (bIdx === idx ? nextVal : item)),
                )
              }
            />
            <Button
              type="button"
              size="icon"
              variant="ghost"
              className="mt-7 h-7 w-7 shrink-0"
              aria-label="Remove bullet"
              onClick={() =>
                onChange(bullets.filter((_, bIdx) => bIdx !== idx))
              }
            >
              <Trash2 className="h-3.5 w-3.5 text-muted-foreground" />
            </Button>
          </div>
        ))}
      </div>
    </div>
  );
}

export function SingleEntryFields({
  sectionType,
  entry,
  onPatch,
}: {
  sectionType: CvSectionType;
  entry: CvEntry;
  onPatch: (patch: Record<string, unknown>) => void;
}) {
  const updateEntry = (_unusedIndex: number, patch: Record<string, unknown>) =>
    onPatch(patch);
  const index = 0;

  switch (sectionType) {
      case "summary": {
        const e = entry as Extract<
          CvSection,
          { type: "summary" }
        >["entries"][number];
        return (
          <div className="space-y-1">
            <Label className="text-xs">Summary text</Label>
            <FormattedTextarea
              rows={4}
              value={e.content}
              textAlign={e.textAlign}
              onChangeTextAlign={(textAlign) => updateEntry(index, { textAlign })}
              onChange={(content) => updateEntry(index, { content })}
              placeholder="Concise career summary..."
            />
          </div>
        );
      }

      case "experience": {
        const e = entry as Extract<
          CvSection,
          { type: "experience" }
        >["entries"][number];
        return (
          <div className="space-y-3">
            <div className="grid gap-2.5 sm:grid-cols-2">
              <div className="space-y-1">
                <Label className="text-xs">Role / Title</Label>
                <Input
                  value={e.role}
                  onChange={(ev) =>
                    updateEntry(index, { role: ev.target.value })
                  }
                  placeholder="Senior Software Engineer"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Company</Label>
                <Input
                  value={e.company}
                  onChange={(ev) =>
                    updateEntry(index, { company: ev.target.value })
                  }
                  placeholder="Acme Corp"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Start date</Label>
                <CvMonthYearInput
                  value={e.startDate}
                  onChange={(val) => updateEntry(index, { startDate: val })}
                  placeholder="2022-03"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">End date</Label>
                <div className="flex items-center gap-2">
                  <CvMonthYearInput
                    disabled={Boolean(e.isCurrent)}
                    value={e.isCurrent ? "Present" : (e.endDate ?? "")}
                    onChange={(val) =>
                      updateEntry(index, {
                        endDate: val || undefined,
                      })
                    }
                    placeholder="2025-01"
                  />
                  <label className="flex shrink-0 cursor-pointer items-center gap-1.5 text-xs text-muted-foreground">
                    <Switch
                      checked={Boolean(e.isCurrent)}
                      onCheckedChange={(checked) =>
                        updateEntry(index, {
                          isCurrent: checked,
                          endDate: checked ? undefined : e.endDate,
                        })
                      }
                    />
                    <span>Current</span>
                  </label>
                </div>
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Location</Label>
                <Input
                  value={e.location ?? ""}
                  onChange={(ev) =>
                    updateEntry(index, {
                      location: ev.target.value || undefined,
                    })
                  }
                  placeholder="Dhaka, Bangladesh (or Remote)"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Company URL (optional)</Label>
                <Input
                  value={e.url ?? ""}
                  onChange={(ev) =>
                    updateEntry(index, {
                      url: ev.target.value.trim() || undefined,
                    })
                  }
                  placeholder="https://company.com"
                />
              </div>
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Role overview (optional)</Label>
              <FormattedTextarea
                rows={2}
                className="min-h-[56px] text-xs"
                value={e.summary ?? ""}
                textAlign={e.textAlign}
                onChangeTextAlign={(textAlign) =>
                  updateEntry(index, { textAlign })
                }
                onChange={(val) =>
                  updateEntry(index, { summary: val || undefined })
                }
                placeholder="Optional 1–2 sentence scope summary above bullets..."
              />
            </div>
            <BulletsField
              bullets={e.bullets}
              textAlign={e.textAlign}
              onChangeTextAlign={(textAlign) =>
                updateEntry(index, { textAlign })
              }
              onChange={(bullets) => updateEntry(index, { bullets })}
            />
          </div>
        );
      }

      case "education": {
        const e = entry as Extract<
          CvSection,
          { type: "education" }
        >["entries"][number];
        return (
          <div className="space-y-3">
            <div className="grid gap-2.5 sm:grid-cols-2">
              <div className="space-y-1">
                <Label className="text-xs">Institution</Label>
                <Input
                  value={e.institution}
                  onChange={(ev) =>
                    updateEntry(index, { institution: ev.target.value })
                  }
                  placeholder="University of Washington"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Degree</Label>
                <Input
                  value={e.degree}
                  onChange={(ev) =>
                    updateEntry(index, { degree: ev.target.value })
                  }
                  placeholder="B.S."
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Field of study</Label>
                <Input
                  value={e.field ?? ""}
                  onChange={(ev) =>
                    updateEntry(index, { field: ev.target.value || undefined })
                  }
                  placeholder="Computer Science"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">GPA / Honors</Label>
                <Input
                  value={e.gpa ?? ""}
                  onChange={(ev) =>
                    updateEntry(index, { gpa: ev.target.value || undefined })
                  }
                  placeholder="3.9 / 4.0"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Start date</Label>
                <CvMonthYearInput
                  value={e.startDate ?? ""}
                  onChange={(val) =>
                    updateEntry(index, { startDate: val || undefined })
                  }
                  placeholder="2016-09"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">End date</Label>
                <CvMonthYearInput
                  value={e.endDate ?? ""}
                  onChange={(val) =>
                    updateEntry(index, { endDate: val || undefined })
                  }
                  placeholder="2020-05"
                />
              </div>
            </div>
            <BulletsField
              bullets={e.bullets}
              textAlign={e.textAlign}
              onChangeTextAlign={(textAlign) =>
                updateEntry(index, { textAlign })
              }
              onChange={(bullets) => updateEntry(index, { bullets })}
            />
          </div>
        );
      }

      case "skills": {
        const e = entry as Extract<
          CvSection,
          { type: "skills" }
        >["entries"][number];
        return (
          <div className="grid gap-2.5 sm:grid-cols-2">
            <div className="space-y-1">
              <Label className="text-xs">Category</Label>
              <Input
                value={e.category}
                onChange={(ev) =>
                  updateEntry(index, { category: ev.target.value })
                }
                placeholder="Languages & Frameworks"
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Level / Proficiency (optional)</Label>
              <Input
                value={e.proficiency ?? ""}
                onChange={(ev) =>
                  updateEntry(index, {
                    proficiency: ev.target.value || undefined,
                  })
                }
                placeholder="Expert, Advanced, Familiar..."
              />
            </div>
            <div className="space-y-1 sm:col-span-2">
              <Label className="text-xs">Skills (comma-separated)</Label>
              <Input
                value={e.skills.join(", ")}
                onChange={(ev) => {
                  const skills = ev.target.value
                    .split(",")
                    .map((s) => s.trim())
                    .filter(Boolean);
                  updateEntry(index, {
                    skills: skills.length > 0 ? skills : ["Skill"],
                  });
                }}
                placeholder="TypeScript, React, PostgreSQL, Docker"
              />
            </div>
          </div>
        );
      }

      case "projects": {
        const e = entry as Extract<
          CvSection,
          { type: "projects" }
        >["entries"][number];
        return (
          <div className="space-y-3">
            <div className="grid gap-2.5 sm:grid-cols-2">
              <div className="space-y-1">
                <Label className="text-xs">Project name</Label>
                <Input
                  value={e.name}
                  onChange={(ev) =>
                    updateEntry(index, { name: ev.target.value })
                  }
                  placeholder="OpenQueue"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Role / Subtitle (optional)</Label>
                <Input
                  value={e.role ?? ""}
                  onChange={(ev) =>
                    updateEntry(index, { role: ev.target.value || undefined })
                  }
                  placeholder="Creator, QzenTech..."
                />
              </div>
              <div className="space-y-1 sm:col-span-2">
                <Label className="text-xs">
                  Tech stack / Technologies (comma-separated)
                </Label>
                <Input
                  value={(e.technologies ?? []).join(", ")}
                  onChange={(ev) => {
                    const technologies = ev.target.value
                      .split(",")
                      .map((t) => t.trim())
                      .filter(Boolean);
                    updateEntry(index, {
                      technologies:
                        technologies.length > 0 ? technologies : undefined,
                    });
                  }}
                  placeholder="Python, LangChain, FAISS, FastAPI"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Start date</Label>
                <CvMonthYearInput
                  value={e.startDate ?? ""}
                  onChange={(val) =>
                    updateEntry(index, { startDate: val || undefined })
                  }
                  placeholder="2025-01"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">End date</Label>
                <CvMonthYearInput
                  value={e.endDate ?? ""}
                  onChange={(val) =>
                    updateEntry(index, { endDate: val || undefined })
                  }
                  placeholder="2025-06"
                />
              </div>
              <div className="space-y-1 sm:col-span-2">
                <Label className="text-xs">Project URL (optional)</Label>
                <Input
                  value={e.url ?? ""}
                  onChange={(ev) =>
                    updateEntry(index, {
                      url: ev.target.value.trim() || undefined,
                    })
                  }
                  placeholder="https://github.com/username/project"
                />
              </div>
              <div className="space-y-1 sm:col-span-2">
                <Label className="text-xs">Summary</Label>
                <FormattedTextarea
                  rows={2}
                  className="min-h-[56px] text-xs"
                  value={e.summary ?? ""}
                  textAlign={e.textAlign}
                  onChangeTextAlign={(textAlign) =>
                    updateEntry(index, { textAlign })
                  }
                  onChange={(val) =>
                    updateEntry(index, { summary: val || undefined })
                  }
                  placeholder="Short description of the project..."
                />
              </div>
            </div>
            <BulletsField
              bullets={e.bullets}
              textAlign={e.textAlign}
              onChangeTextAlign={(textAlign) =>
                updateEntry(index, { textAlign })
              }
              onChange={(bullets) => updateEntry(index, { bullets })}
            />
          </div>
        );
      }

      case "certifications": {
        const e = entry as Extract<
          CvSection,
          { type: "certifications" }
        >["entries"][number];
        return (
          <div className="grid gap-2.5 sm:grid-cols-2">
            <div className="space-y-1">
              <Label className="text-xs">Certification name</Label>
              <Input
                value={e.name}
                onChange={(ev) => updateEntry(index, { name: ev.target.value })}
                placeholder="AWS Solutions Architect"
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Issuer</Label>
              <Input
                value={e.issuer}
                onChange={(ev) =>
                  updateEntry(index, { issuer: ev.target.value })
                }
                placeholder="Amazon Web Services"
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Issue date</Label>
              <CvMonthYearInput
                value={e.issueDate ?? ""}
                onChange={(val) =>
                  updateEntry(index, { issueDate: val || undefined })
                }
                placeholder="2024-06"
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Credential ID</Label>
              <Input
                value={e.credentialId ?? ""}
                onChange={(ev) =>
                  updateEntry(index, {
                    credentialId: ev.target.value || undefined,
                  })
                }
                placeholder="Optional ID"
              />
            </div>
          </div>
        );
      }

      case "publications": {
        const e = entry as Extract<
          CvSection,
          { type: "publications" }
        >["entries"][number];
        return (
          <div className="grid gap-2.5 sm:grid-cols-2">
            <div className="space-y-1 sm:col-span-2">
              <Label className="text-xs">Title</Label>
              <Input
                value={e.title}
                onChange={(ev) =>
                  updateEntry(index, { title: ev.target.value })
                }
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Publisher / Venue</Label>
              <Input
                value={e.publisher}
                onChange={(ev) =>
                  updateEntry(index, { publisher: ev.target.value })
                }
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Date</Label>
              <CvMonthYearInput
                value={e.date ?? ""}
                onChange={(val) =>
                  updateEntry(index, { date: val || undefined })
                }
                placeholder="2024-02"
              />
            </div>
            <div className="space-y-1 sm:col-span-2">
              <Label className="text-xs">Summary / Abstract (optional)</Label>
              <FormattedTextarea
                rows={2}
                className="min-h-[56px] text-xs"
                value={e.summary ?? ""}
                textAlign={e.textAlign}
                onChangeTextAlign={(textAlign) =>
                  updateEntry(index, { textAlign })
                }
                onChange={(val) =>
                  updateEntry(index, { summary: val || undefined })
                }
                placeholder="Key findings, impact, or venue note..."
              />
            </div>
          </div>
        );
      }

      case "languages": {
        const e = entry as Extract<
          CvSection,
          { type: "languages" }
        >["entries"][number];
        return (
          <div className="grid gap-2.5 sm:grid-cols-2">
            <div className="space-y-1">
              <Label className="text-xs">Language</Label>
              <Input
                value={e.language}
                onChange={(ev) =>
                  updateEntry(index, { language: ev.target.value })
                }
                placeholder="English"
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Proficiency</Label>
              <Select
                value={e.proficiency}
                onValueChange={(value) =>
                  updateEntry(index, {
                    proficiency: value as LanguageProficiency,
                  })
                }
              >
                <SelectTrigger
                  aria-label="Language proficiency"
                  className="h-9 w-full rounded-xl bg-white text-xs"
                >
                  <SelectValue placeholder="Select proficiency" />
                </SelectTrigger>
                <SelectContent>
                  {LANGUAGE_PROFICIENCY_LEVELS.map((level) => (
                    <SelectItem key={level} value={level} className="text-xs">
                      {level}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1 sm:col-span-2">
              <Label className="text-xs">Certification / Note (optional)</Label>
              <Input
                value={e.certification ?? ""}
                onChange={(ev) =>
                  updateEntry(index, {
                    certification: ev.target.value || undefined,
                  })
                }
                placeholder="e.g., IELTS 8.0, TOEFL 112, CEFR C2"
              />
            </div>
          </div>
        );
      }

      case "awards": {
        const e = entry as Extract<
          CvSection,
          { type: "awards" }
        >["entries"][number];
        return (
          <div className="grid gap-2.5 sm:grid-cols-2">
            <div className="space-y-1">
              <Label className="text-xs">Award title</Label>
              <Input
                value={e.title}
                onChange={(ev) =>
                  updateEntry(index, { title: ev.target.value })
                }
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Issuer</Label>
              <Input
                value={e.issuer}
                onChange={(ev) =>
                  updateEntry(index, { issuer: ev.target.value })
                }
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Date</Label>
              <CvMonthYearInput
                value={e.date ?? ""}
                onChange={(val) =>
                  updateEntry(index, { date: val || undefined })
                }
                placeholder="2024-05"
              />
            </div>
            <div className="space-y-1 sm:col-span-2">
              <Label className="text-xs">Summary (optional)</Label>
              <FormattedTextarea
                rows={2}
                className="min-h-[56px] text-xs"
                value={e.summary ?? ""}
                textAlign={e.textAlign}
                onChangeTextAlign={(textAlign) =>
                  updateEntry(index, { textAlign })
                }
                onChange={(val) =>
                  updateEntry(index, { summary: val || undefined })
                }
                placeholder="Context or selection note..."
              />
            </div>
          </div>
        );
      }

      case "volunteering": {
        const e = entry as Extract<
          CvSection,
          { type: "volunteering" }
        >["entries"][number];
        return (
          <div className="space-y-3">
            <div className="grid gap-2.5 sm:grid-cols-2">
              <div className="space-y-1">
                <Label className="text-xs">Role</Label>
                <Input
                  value={e.role}
                  onChange={(ev) =>
                    updateEntry(index, { role: ev.target.value })
                  }
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Organization</Label>
                <Input
                  value={e.organization}
                  onChange={(ev) =>
                    updateEntry(index, { organization: ev.target.value })
                  }
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Start date</Label>
                <CvMonthYearInput
                  value={e.startDate ?? ""}
                  onChange={(val) =>
                    updateEntry(index, { startDate: val || undefined })
                  }
                  placeholder="2023-01"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">End date</Label>
                <div className="flex items-center gap-2">
                  <CvMonthYearInput
                    disabled={Boolean(e.isCurrent)}
                    value={e.isCurrent ? "Present" : (e.endDate ?? "")}
                    onChange={(val) =>
                      updateEntry(index, { endDate: val || undefined })
                    }
                    placeholder="2024-06"
                  />
                  <label className="flex shrink-0 cursor-pointer items-center gap-1.5 text-xs text-muted-foreground">
                    <Switch
                      checked={Boolean(e.isCurrent)}
                      onCheckedChange={(checked) =>
                        updateEntry(index, {
                          isCurrent: checked,
                          endDate: checked ? undefined : e.endDate,
                        })
                      }
                    />
                    <span>Current</span>
                  </label>
                </div>
              </div>
              <div className="space-y-1 sm:col-span-2">
                <Label className="text-xs">Location (optional)</Label>
                <Input
                  value={e.location ?? ""}
                  onChange={(ev) =>
                    updateEntry(index, {
                      location: ev.target.value || undefined,
                    })
                  }
                  placeholder="City, Country (or Remote)"
                />
              </div>
            </div>
            <BulletsField
              bullets={e.bullets}
              textAlign={e.textAlign}
              onChangeTextAlign={(textAlign) =>
                updateEntry(index, { textAlign })
              }
              onChange={(bullets) => updateEntry(index, { bullets })}
            />
          </div>
        );
      }

      case "custom": {
        const e = entry as Extract<
          CvSection,
          { type: "custom" }
        >["entries"][number];
        return (
          <div className="space-y-3">
            <div className="grid gap-2.5 sm:grid-cols-2">
              <div className="space-y-1">
                <Label className="text-xs">Title</Label>
                <Input
                  value={e.title}
                  onChange={(ev) =>
                    updateEntry(index, { title: ev.target.value })
                  }
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Subtitle</Label>
                <Input
                  value={e.subtitle ?? ""}
                  onChange={(ev) =>
                    updateEntry(index, {
                      subtitle: ev.target.value || undefined,
                    })
                  }
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Date</Label>
                <CvMonthYearInput
                  value={e.date ?? ""}
                  onChange={(val) =>
                    updateEntry(index, { date: val || undefined })
                  }
                  placeholder="2025-04"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Location</Label>
                <Input
                  value={e.location ?? ""}
                  onChange={(ev) =>
                    updateEntry(index, {
                      location: ev.target.value || undefined,
                    })
                  }
                />
              </div>
              <div className="space-y-1 sm:col-span-2">
                <Label className="text-xs">Link URL (optional)</Label>
                <Input
                  value={e.url ?? ""}
                  onChange={(ev) =>
                    updateEntry(index, {
                      url: ev.target.value.trim() || undefined,
                    })
                  }
                  placeholder="https://example.com"
                />
              </div>
            </div>
            <BulletsField
              bullets={e.bullets}
              textAlign={e.textAlign}
              onChangeTextAlign={(textAlign) =>
                updateEntry(index, { textAlign })
              }
              onChange={(bullets) => updateEntry(index, { bullets })}
            />
          </div>
        );
      }
    }
}

export function SectionEntriesForm({
  section,
  onChangeSection,
}: {
  section: CvSection;
  onChangeSection: (next: CvSection) => void;
}) {
  const [dragIndex, setDragIndex] = useState<number | null>(null);

  function replaceEntries(nextEntries: CvEntry[]) {
    onChangeSection({
      ...section,
      entries: nextEntries,
    } as CvSection);
  }

  function updateEntry(index: number, patch: Record<string, unknown>) {
    const nextEntries = section.entries.map((entry, idx) =>
      idx === index ? ({ ...entry, ...patch } as CvEntry) : entry,
    );
    replaceEntries(nextEntries);
  }

  function addEntry() {
    const fresh = createDefaultEntry(section.type);
    replaceEntries([...section.entries, fresh]);
  }

  function removeEntry(index: number) {
    replaceEntries(section.entries.filter((_, idx) => idx !== index));
  }

  function moveEntry(from: number, to: number) {
    replaceEntries(reorderItems<CvEntry>(section.entries, from, to));
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3 border-b pb-3">
        <div className="flex-1 space-y-1">
          <Label htmlFor="section-title-input" className="text-xs">
            Section heading
          </Label>
          <Input
            id="section-title-input"
            value={section.title}
            onChange={(e) =>
              onChangeSection({
                ...section,
                title: e.target.value || section.title,
              })
            }
          />
        </div>
        <Button type="button" size="sm" onClick={addEntry}>
          <Plus className="mr-1 h-3.5 w-3.5" />
          Add entry
        </Button>
      </div>

      {section.entries.length === 0 ? (
        <p className="rounded-md border border-dashed p-6 text-center text-xs text-muted-foreground">
          No entries in this section yet. Click &quot;Add entry&quot; to create
          one.
        </p>
      ) : (
        <div className="space-y-3">
          {section.entries.map((entry, idx) => (
            <div
              key={entry.id}
              data-editor-entry-id={entry.id}
              draggable
              onDragStart={() => setDragIndex(idx)}
              onDragOver={(ev) => ev.preventDefault()}
              onDrop={() => {
                if (dragIndex !== null && dragIndex !== idx) {
                  moveEntry(dragIndex, idx);
                }
                setDragIndex(null);
              }}
              onDragEnd={() => setDragIndex(null)}
              className={`rounded-lg border bg-card p-3.5 shadow-2xs transition-opacity ${
                entry.hidden ? "opacity-60" : ""
              }`}
            >
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b pb-2">
                <div className="flex items-center gap-2 text-xs text-muted-foreground">
                  <GripVertical
                    className="h-4 w-4 cursor-grab text-slate-400"
                    aria-hidden="true"
                  />
                  <span className="font-medium text-foreground">
                    Entry {idx + 1}
                  </span>
                  {entry.sourceEntryId ? (
                    <span
                      title={`Linked to Master CV entry ${entry.sourceEntryId}`}
                      className="inline-flex items-center gap-1 rounded bg-indigo-50 px-1.5 py-0.5 font-mono text-[10px] text-indigo-700"
                    >
                      <Link2 className="h-2.5 w-2.5" />
                      {entry.sourceEntryId}
                    </span>
                  ) : null}
                </div>

                <div className="flex items-center gap-1">
                  <Button
                    type="button"
                    size="icon"
                    variant="ghost"
                    className="h-7 w-7"
                    disabled={idx === 0}
                    aria-label="Move entry up"
                    onClick={() => moveEntry(idx, idx - 1)}
                  >
                    <ArrowUp className="h-3.5 w-3.5" />
                  </Button>
                  <Button
                    type="button"
                    size="icon"
                    variant="ghost"
                    className="h-7 w-7"
                    disabled={idx === section.entries.length - 1}
                    aria-label="Move entry down"
                    onClick={() => moveEntry(idx, idx + 1)}
                  >
                    <ArrowDown className="h-3.5 w-3.5" />
                  </Button>
                  <Button
                    type="button"
                    size="icon"
                    variant="ghost"
                    className="h-7 w-7"
                    aria-label={entry.hidden ? "Show entry" : "Hide entry"}
                    onClick={() =>
                      updateEntry(indexOr(idx), { hidden: !entry.hidden })
                    }
                  >
                    {entry.hidden ? (
                      <EyeOff className="h-3.5 w-3.5" />
                    ) : (
                      <Eye className="h-3.5 w-3.5" />
                    )}
                  </Button>
                  <Button
                    type="button"
                    size="icon"
                    variant="ghost"
                    className="h-7 w-7"
                    aria-label="Delete entry"
                    onClick={() => removeEntry(idx)}
                  >
                    <Trash2 className="h-3.5 w-3.5 text-muted-foreground" />
                  </Button>
                </div>
              </div>

              <SingleEntryFields
                sectionType={section.type}
                entry={entry}
                onPatch={(patch) => updateEntry(idx, patch)}
              />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function indexOr(i: number): number {
  return i;
}
