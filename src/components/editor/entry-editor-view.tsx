"use client";

import {
  ArrowLeft,
  Check,
  Copy,
  Eye,
  EyeOff,
  Trash2,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { getEntryDisplaySummary } from "@/lib/cv/editor-helpers";
import type { CvEntry, CvSection } from "@/lib/cv/schema";
import { SingleEntryFields } from "./section-forms";

export interface EntryEditorViewProps {
  section: CvSection;
  entry: CvEntry;
  onPatchEntry: (patch: Record<string, unknown>) => void;
  onDuplicate: () => void;
  onDelete: () => void;
  onDone: () => void;
}

export function EntryEditorView({
  section,
  entry,
  onPatchEntry,
  onDuplicate,
  onDelete,
  onDone,
}: EntryEditorViewProps) {
  const summary = getEntryDisplaySummary(section.type, entry);
  const isHidden = entry.hidden === true;

  return (
    <Card
      data-testid="focused-entry-editor"
      className="flex flex-col overflow-hidden rounded-2xl border-border/80 bg-white shadow-xs"
    >
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/70 px-5 py-3.5">
        <div className="flex min-w-0 items-center gap-2.5">
          <Button
            type="button"
            size="icon"
            variant="ghost"
            className="size-8 shrink-0 rounded-xl"
            aria-label="Back to sections"
            onClick={onDone}
          >
            <ArrowLeft className="size-4" />
          </Button>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h2 className="truncate text-base font-bold text-foreground">
                Edit {section.title}
              </h2>
              {isHidden ? (
                <Badge
                  variant="secondary"
                  className="rounded-full text-[10px] text-muted-foreground"
                >
                  Hidden from CV
                </Badge>
              ) : null}
            </div>
            <p className="truncate text-xs text-muted-foreground">
              {summary.title}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1">
          <Button
            type="button"
            size="sm"
            variant={isHidden ? "secondary" : "outline"}
            className="h-8 rounded-xl px-2.5 text-xs"
            onClick={() => onPatchEntry({ hidden: !isHidden })}
          >
            {isHidden ? (
              <>
                <EyeOff className="size-3.5" />
                Hidden
              </>
            ) : (
              <>
                <Eye className="size-3.5" />
                Included
              </>
            )}
          </Button>
          <Button
            type="button"
            size="icon"
            variant="ghost"
            className="size-8 rounded-xl text-muted-foreground hover:text-foreground"
            aria-label="Duplicate entry"
            title="Duplicate entry"
            onClick={onDuplicate}
          >
            <Copy className="size-3.5" />
          </Button>
          <Button
            type="button"
            size="icon"
            variant="ghost"
            className="size-8 rounded-xl text-muted-foreground hover:text-destructive"
            aria-label="Delete entry"
            title="Delete entry"
            onClick={onDelete}
          >
            <Trash2 className="size-3.5" />
          </Button>
        </div>
      </div>

      {/* Form Body */}
      <div className="p-5">
        <SingleEntryFields
          sectionType={section.type}
          entry={entry}
          onPatch={onPatchEntry}
        />
      </div>

      {/* Sticky Footer */}
      <div className="flex items-center justify-between gap-2 border-t border-border/70 bg-muted/25 px-5 py-3">
        <span className="text-xs text-muted-foreground">
          Changes update Live Preview immediately.
        </span>
        <Button
          type="button"
          size="sm"
          className="h-9 rounded-xl px-5 font-semibold"
          onClick={onDone}
        >
          <Check className="size-4" />
          Done
        </Button>
      </div>
    </Card>
  );
}
