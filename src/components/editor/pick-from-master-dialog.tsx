"use client";

import { useMemo, useState } from "react";
import { Check, Plus, Search } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { getEntryDisplaySummary } from "@/lib/cv/editor-helpers";
import type {
  CvDocument,
  CvEntry,
  CvSectionType,
} from "@/lib/cv/schema";

export interface PickFromMasterDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  masterDocument: CvDocument;
  currentDocument: CvDocument;
  filterSectionType?: CvSectionType | null;
  onIncludeEntry: (payload: {
    sectionType: CvSectionType;
    sectionTitle: string;
    entry: CvEntry;
  }) => void;
}

export function PickFromMasterDialog({
  open,
  onOpenChange,
  masterDocument,
  currentDocument,
  filterSectionType = null,
  onIncludeEntry,
}: PickFromMasterDialogProps) {
  const [search, setSearch] = useState("");

  const existingIds = useMemo(() => {
    const ids = new Set<string>();
    for (const sec of currentDocument.sections) {
      for (const entry of sec.entries) {
        ids.add(entry.id);
        if (entry.sourceEntryId) {
          ids.add(entry.sourceEntryId);
        }
      }
    }
    return ids;
  }, [currentDocument]);

  const sectionsToBrowse = useMemo(() => {
    const q = search.trim().toLowerCase();
    return masterDocument.sections
      .filter((sec) => !filterSectionType || sec.type === filterSectionType)
      .map((sec) => {
        const matchedEntries = sec.entries.filter((entry) => {
          if (!q) return true;
          const summary = getEntryDisplaySummary(sec.type, entry);
          return (
            summary.title.toLowerCase().includes(q) ||
            (summary.subtitle?.toLowerCase().includes(q) ?? false) ||
            (summary.meta?.toLowerCase().includes(q) ?? false)
          );
        });
        return { section: sec, entries: matchedEntries };
      })
      .filter((group) => group.entries.length > 0);
  }, [masterDocument, filterSectionType, search]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[84vh] min-w-0 sm:max-w-2xl overflow-y-auto overflow-x-hidden rounded-2xl bg-white p-6">
        <DialogHeader>
          <DialogTitle className="text-xl font-bold tracking-tight">
            Pick Entries from Master CV
          </DialogTitle>
          <DialogDescription className="text-sm">
            Dynamically include any project, experience, skill group, or profile
            stored in your Master CV into this tailored resume.
          </DialogDescription>
        </DialogHeader>

        <div className="relative">
          <Search
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
          />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search projects, roles, skills..."
            className="h-9 rounded-xl pl-9"
          />
        </div>

        {sectionsToBrowse.length === 0 ? (
          <div className="rounded-xl border border-dashed p-8 text-center text-sm text-muted-foreground">
            No matching entries found in your Master CV.
          </div>
        ) : (
          <div className="min-w-0 space-y-5">
            {sectionsToBrowse.map(({ section, entries }) => (
              <div key={section.id} className="min-w-0 space-y-2">
                <div className="flex min-w-0 items-center justify-between gap-2">
                  <h3 className="truncate text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    {section.title}
                  </h3>
                  <Badge variant="secondary" className="shrink-0 rounded-full text-[11px]">
                    {entries.length}
                  </Badge>
                </div>

                <div className="min-w-0 space-y-2">
                  {entries.map((entry) => {
                    const summary = getEntryDisplaySummary(section.type, entry);
                    const alreadyIncluded = existingIds.has(entry.id);

                    return (
                      <div
                        key={entry.id}
                        className="flex min-w-0 items-center justify-between gap-3 rounded-xl border border-border/80 bg-muted/25 px-3.5 py-2.5"
                      >
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-semibold text-foreground">
                            {summary.title}
                          </p>
                          {summary.subtitle || summary.meta ? (
                            <p className="truncate text-xs text-muted-foreground">
                              {[summary.subtitle, summary.meta]
                                .filter(Boolean)
                                .join(" · ")}
                            </p>
                          ) : null}
                        </div>

                        {alreadyIncluded ? (
                          <Badge
                            variant="secondary"
                            className="shrink-0 rounded-full bg-emerald-50 text-emerald-800"
                          >
                            <Check className="size-3" />
                            In CV
                          </Badge>
                        ) : (
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            className="h-8 shrink-0 rounded-xl bg-white text-xs"
                            onClick={() =>
                              onIncludeEntry({
                                sectionType: section.type,
                                sectionTitle: section.title,
                                entry,
                              })
                            }
                          >
                            <Plus className="size-3.5" />
                            Include
                          </Button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
