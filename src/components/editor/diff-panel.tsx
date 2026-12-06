"use client";

import { useMemo } from "react";
import { RotateCcw } from "lucide-react";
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
        <span className="rounded-full bg-amber-100 px-2.5 py-1 font-medium text-amber-900">
          {diff.counts.modified} modified
        </span>
        <span className="rounded-full bg-emerald-100 px-2.5 py-1 font-medium text-emerald-900">
          {diff.counts.unchanged} unchanged
        </span>
        <span className="rounded-full bg-indigo-100 px-2.5 py-1 font-medium text-indigo-900">
          {diff.counts.unsourced} unsourced
        </span>
        <span className="rounded-full bg-slate-100 px-2.5 py-1 font-medium text-slate-700">
          {diff.counts.omitted} omitted from Master CV
        </span>
      </div>

      {/* Basics changes */}
      {diff.basicsChanges.length > 0 ? (
        <div className="space-y-2 rounded-lg border p-3.5">
          <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Basics changes
          </h3>
          <div className="space-y-2 text-xs">
            {diff.basicsChanges.map((change) => (
              <div key={change.field} className="space-y-1">
                <div className="font-mono font-medium">{change.field}</div>
                <div className="rounded bg-red-50 px-2 py-1 text-red-900 line-through">
                  {change.before || "(empty)"}
                </div>
                <div className="rounded bg-emerald-50 px-2 py-1 text-emerald-900">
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
              className="space-y-2 rounded-lg border p-3 text-xs"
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
                <span
                  className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${
                    item.status === "modified"
                      ? "bg-amber-100 text-amber-900"
                      : item.status === "unsourced"
                        ? "bg-indigo-100 text-indigo-900"
                        : "bg-emerald-100 text-emerald-900"
                  }`}
                >
                  {item.status}
                </span>
              </div>

              {item.changes.length > 0 ? (
                <div className="space-y-2 pt-1">
                  {item.changes.map((change) => (
                    <div key={change.field} className="space-y-1">
                      <div className="font-mono text-[11px] text-muted-foreground">
                        {change.field}
                      </div>
                      <div className="rounded bg-red-50 px-2 py-1 text-red-900">
                        <span className="mr-1 font-semibold">Master:</span>
                        {change.before || "(empty)"}
                      </div>
                      <div className="rounded bg-emerald-50 px-2 py-1 text-emerald-900">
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
              className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-dashed p-3 text-xs"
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
