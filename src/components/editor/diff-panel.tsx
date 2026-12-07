"use client";

import { useMemo } from "react";
import { RotateCcw } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { diffCvAgainstMaster, type CvOmittedMasterEntry } from "@/lib/cv/diff";
import type { CvDocument } from "@/lib/cv/schema";

export interface DiffPanelProps {
  masterDocument: CvDocument;
  versionDocument: CvDocument;
  onRestoreEntry?: (omitted: CvOmittedMasterEntry) => void;
}

export function DiffPanel({
  masterDocument,
  versionDocument,
  onRestoreEntry,
}: DiffPanelProps) {
  const diff = useMemo(
    () => diffCvAgainstMaster(masterDocument, versionDocument),
    [masterDocument, versionDocument],
  );

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-base font-semibold">Diff Against Master CV</h2>
        <p className="text-xs text-muted-foreground">
          Entries are compared against their linked Master CV{" "}
          <code className="rounded bg-muted px-1 py-0.5">sourceEntryId</code>.
        </p>
      </div>

      {/* Summary Badges */}
      <div className="flex flex-wrap gap-2 text-xs">
        <Badge className="bg-amber-100 text-amber-900 hover:bg-amber-100">
          {diff.counts.modified} modified
        </Badge>
        <Badge className="bg-emerald-100 text-emerald-900 hover:bg-emerald-100">
          {diff.counts.unchanged} unchanged
        </Badge>
        <Badge className="bg-indigo-100 text-indigo-900 hover:bg-indigo-100">
          {diff.counts.unsourced} unsourced
        </Badge>
        <Badge variant="secondary">
          {diff.counts.omitted} omitted from Master CV
        </Badge>
      </div>

      {/* Basics changes */}
      {diff.basicsChanges.length > 0 ? (
        <div className="space-y-2 rounded-2xl border border-border/80 bg-white p-4 shadow-2xs">
          <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Basics changes
          </h3>
          <div className="space-y-2 text-xs">
            {diff.basicsChanges.map((change) => (
              <div key={change.field} className="space-y-1">
                <div className="font-mono font-medium">{change.field}</div>
                <div className="rounded-lg bg-red-50 px-2.5 py-1.5 text-red-900 line-through">
                  {change.before || "(empty)"}
                </div>
                <div className="rounded-lg bg-emerald-50 px-2.5 py-1.5 text-emerald-900">
                  {change.after || "(empty)"}
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : null}

      {/* Entry diffs */}
      <div className="space-y-2.5">
        <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          Entries in this version ({diff.entries.length})
        </h3>
        {diff.entries.length === 0 ? (
          <p className="text-xs text-muted-foreground">
            No entries in this CV version yet.
          </p>
        ) : (
          diff.entries.map((item) => (
            <div
              key={`${item.sectionType}-${item.entryId}`}
              className="space-y-2 rounded-2xl border border-border/80 bg-white p-3.5 text-xs shadow-2xs"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="font-semibold text-foreground">
                    {item.label}
                  </span>
                  <span className="ml-2 text-muted-foreground">
                    ({item.sectionTitle})
                  </span>
                </div>
                <Badge
                  className={
                    item.status === "modified"
                      ? "bg-amber-100 text-amber-900 hover:bg-amber-100"
                      : item.status === "unsourced"
                        ? "bg-indigo-100 text-indigo-900 hover:bg-indigo-100"
                        : "bg-emerald-100 text-emerald-900 hover:bg-emerald-100"
                  }
                >
                  {item.status}
                </Badge>
              </div>

              {item.changes.length > 0 ? (
                <div className="space-y-2 pt-1">
                  {item.changes.map((change) => (
                    <div key={change.field} className="space-y-1">
                      <div className="font-mono text-[11px] text-muted-foreground">
                        {change.field}
                      </div>
                      <div className="rounded-lg bg-red-50 px-2.5 py-1.5 text-red-900">
                        <span className="mr-1 font-semibold">Master:</span>
                        {change.before || "(empty)"}
                      </div>
                      <div className="rounded-lg bg-emerald-50 px-2.5 py-1.5 text-emerald-900">
                        <span className="mr-1 font-semibold">Version:</span>
                        {change.after || "(empty)"}
                      </div>
                    </div>
                  ))}
                </div>
              ) : null}
            </div>
          ))
        )}
      </div>

      {/* Omitted Master CV entries */}
      {diff.omittedFromVersion.length > 0 ? (
        <div className="space-y-2">
          <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Omitted from Master CV ({diff.omittedFromVersion.length})
          </h3>
          {diff.omittedFromVersion.map((omitted) => (
            <div
              key={omitted.entryId}
              className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-dashed border-border/90 bg-white/80 p-3.5 text-xs"
            >
              <div>
                <div className="font-medium text-foreground">
                  {omitted.label}
                </div>
                <div className="text-muted-foreground">
                  {omitted.sectionTitle} · id={omitted.entryId}
                </div>
              </div>
              {onRestoreEntry ? (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="rounded-xl"
                  onClick={() => onRestoreEntry(omitted)}
                >
                  <RotateCcw className="mr-1.5 h-3.5 w-3.5" />
                  Restore
                </Button>
              ) : null}
            </div>
          ))}
        </div>
      ) : null}
    </div>
  );
}
