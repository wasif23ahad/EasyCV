"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  AlertTriangle,
  Compass,
  Copy,
  Download,
  FileUp,
  LayoutGrid,
  List,
  PenLine,
  Search,
  Sparkles,
  Trash2,
} from "lucide-react";
import { NewVersionFromMasterButton } from "@/components/dashboard/new-version-button";
import {
  ResumeThumbnailCard,
  type ResumeThumbnailCardProps,
} from "@/components/dashboard/resume-thumbnail-card";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

export interface DashboardVersionListItem extends ResumeThumbnailCardProps {
  id: string;
  templateName: string;
  pageSize: string;
  revision: number;
  updatedLabel: string;
}

export interface DashboardGalleryClientProps {
  masterItem: DashboardVersionListItem | null;
  versions: readonly DashboardVersionListItem[];
}

export function DashboardGalleryClient({
  masterItem,
  versions,
}: DashboardGalleryClientProps) {
  const router = useRouter();
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");
  const [query, setQuery] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [pendingDelete, setPendingDelete] = useState<{
    kind: "master" | "version";
    id: string;
    title: string;
  } | null>(null);

  const normalizedQuery = query.trim().toLowerCase();

  const matchesSearch = (item: DashboardVersionListItem) => {
    if (!normalizedQuery) return true;
    return (
      item.title.toLowerCase().includes(normalizedQuery) ||
      (item.subtitle?.toLowerCase().includes(normalizedQuery) ?? false) ||
      item.templateName.toLowerCase().includes(normalizedQuery) ||
      item.metaLine.toLowerCase().includes(normalizedQuery)
    );
  };

  const filteredVersions = useMemo(
    () => versions.filter(matchesSearch),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [versions, normalizedQuery],
  );
  const showMaster = masterItem ? matchesSearch(masterItem) : !normalizedQuery;

  async function handleDuplicateVersion(id: string, title: string) {
    setBusyId(id);
    try {
      const res = await fetch("/api/v1/versions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ duplicateFromVersionId: id }),
      });
      if (res.ok) {
        toast.success(`Duplicated "${title}"`);
        router.refresh();
      } else {
        toast.error("Could not duplicate resume version.");
      }
    } finally {
      setBusyId(null);
    }
  }

  async function handleConfirmDelete(target: {
    kind: "master" | "version";
    id: string;
    title: string;
  }) {
    setBusyId(target.id);
    try {
      const res =
        target.kind === "master"
          ? await fetch("/api/v1/master-cv", { method: "DELETE" })
          : await fetch(`/api/v1/versions/${encodeURIComponent(target.id)}`, {
              method: "DELETE",
            });
      if (res.ok) {
        setPendingDelete(null);
        toast.success(
          target.kind === "master"
            ? "Master CV deleted"
            : `Deleted "${target.title}"`,
        );
        router.refresh();
      } else {
        toast.error(
          target.kind === "master"
            ? "Could not delete Master CV."
            : "Could not delete resume version.",
        );
      }
    } finally {
      setBusyId(null);
    }
  }

  const allTableRows = [
    ...(masterItem && showMaster ? [masterItem] : []),
    ...filteredVersions,
  ];

  return (
    <div className="space-y-6">
      {/* Search + Grid/List Toggle Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="relative min-w-[220px] flex-1 max-w-sm">
          <Search
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
          />
          <Input
            aria-label="Search resumes"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search resumes, roles, templates..."
            className="h-9 rounded-xl bg-white/90 pl-9 text-sm"
          />
        </div>

        <div className="flex items-center gap-2">
          {viewMode === "list" ? (
            <NewVersionFromMasterButton
              variant="button"
              className="h-9 rounded-xl text-xs"
            />
          ) : null}

          <div
            role="group"
            aria-label="Resume view mode"
            className="inline-flex rounded-xl border border-border/80 bg-white/90 p-0.5 shadow-2xs"
          >
            <Button
              type="button"
              size="sm"
              variant="ghost"
              aria-label="Grid view"
              className={cn(
                "h-8 rounded-lg px-2.5 text-xs",
                viewMode === "grid"
                  ? "bg-primary text-primary-foreground hover:bg-primary hover:text-primary-foreground"
                  : "text-muted-foreground hover:text-foreground",
              )}
              onClick={() => setViewMode("grid")}
            >
              <LayoutGrid className="size-3.5" />
              Grid
            </Button>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              aria-label="List view"
              className={cn(
                "h-8 rounded-lg px-2.5 text-xs",
                viewMode === "list"
                  ? "bg-primary text-primary-foreground hover:bg-primary hover:text-primary-foreground"
                  : "text-muted-foreground hover:text-foreground",
              )}
              onClick={() => setViewMode("list")}
            >
              <List className="size-3.5" />
              List
            </Button>
          </div>
        </div>
      </div>

      {/* Grid View */}
      {viewMode === "grid" ? (
        <div className="grid grid-cols-1 gap-7 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          <NewVersionFromMasterButton variant="tile" />

          {masterItem && showMaster ? (
            <ResumeThumbnailCard {...masterItem} />
          ) : !masterItem && showMaster ? (
            <div
              data-testid="dashboard-master-cv-card"
              className="flex flex-col gap-3"
            >
              <div className="flex aspect-[210/297] w-full flex-col items-center justify-center gap-4 rounded-xl border border-border/90 bg-white/85 p-6 text-center shadow-xs">
                <div className="space-y-1.5">
                  <p className="text-base font-semibold text-foreground">
                    Set up your Master CV
                  </p>
                  <p className="text-xs leading-relaxed text-muted-foreground">
                    Import an existing PDF or DOCX resume, or start building
                    your single source of truth from scratch.
                  </p>
                </div>
                <div className="flex w-full max-w-[190px] flex-col gap-2">
                  <Button size="sm" className="rounded-xl" asChild>
                    <Link href="/onboarding">
                      <Compass className="mr-1.5 size-3.5" />
                      Guided Setup
                    </Link>
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    className="rounded-xl"
                    asChild
                  >
                    <Link href="/import">
                      <FileUp className="mr-1.5 size-3.5" />
                      Import Resume
                    </Link>
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    className="rounded-xl"
                    asChild
                  >
                    <Link href="/master-cv">Start from Scratch</Link>
                  </Button>
                </div>
              </div>
              <div className="px-0.5">
                <p className="text-[15px] font-semibold text-foreground">
                  Master CV
                </p>
                <p className="text-xs text-muted-foreground">Not created yet</p>
              </div>
            </div>
          ) : null}

          {filteredVersions.map((ver) => (
            <ResumeThumbnailCard key={ver.id} {...ver} />
          ))}
        </div>
      ) : (
        /* List Table View */
        <Card
          data-testid="dashboard-list-view"
          className="overflow-hidden rounded-2xl border-border/80 bg-white shadow-xs"
        >
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b bg-muted/35 text-xs uppercase text-muted-foreground">
                <tr>
                  <th className="px-5 py-3 font-semibold">Title</th>
                  <th className="px-4 py-3 font-semibold">Type &amp; Score</th>
                  <th className="px-4 py-3 font-semibold">Template</th>
                  <th className="px-4 py-3 font-semibold">Format</th>
                  <th className="px-4 py-3 font-semibold">Updated</th>
                  <th className="px-5 py-3 text-right font-semibold">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/70">
                {allTableRows.length === 0 ? (
                  <tr>
                    <td
                      colSpan={6}
                      className="px-5 py-10 text-center text-sm text-muted-foreground"
                    >
                      No resumes match &ldquo;{query}&rdquo;.
                    </td>
                  </tr>
                ) : (
                  allTableRows.map((row) => (
                    <tr
                      key={row.id}
                      data-testid={row.testId}
                      className={cn(
                        "transition-colors hover:bg-muted/25",
                        busyId === row.id && "opacity-60",
                      )}
                    >
                      <td className="px-5 py-3.5">
                        <Link
                          href={row.href}
                          className="font-semibold text-foreground hover:underline"
                        >
                          {row.title}
                        </Link>
                        {row.subtitle ? (
                          <p className="text-xs text-muted-foreground">
                            {row.subtitle}
                          </p>
                        ) : null}
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="flex flex-wrap items-center gap-1.5">
                          {row.badgeKind === "master" ? (
                            <Badge className="bg-primary text-primary-foreground text-[11px]">
                              Master CV
                            </Badge>
                          ) : row.badgeKind === "ai" ? (
                            <Badge
                              data-testid="version-origin-ai-badge"
                              className="bg-indigo-600 text-white text-[11px] hover:bg-indigo-600"
                            >
                              <Sparkles className="size-3" />
                              Tailored via MCP
                            </Badge>
                          ) : (
                            <Badge variant="secondary" className="text-[11px]">
                              Manual
                            </Badge>
                          )}
                          {row.overallScore !== null &&
                          row.overallScore !== undefined ? (
                            <Badge
                              variant="secondary"
                              className="bg-emerald-50 text-emerald-900 text-[11px]"
                            >
                              {row.overallScore}/100
                            </Badge>
                          ) : null}
                          {(row.warningCount ?? 0) > 0 ? (
                            <Badge className="bg-amber-100 text-amber-950 text-[11px] hover:bg-amber-100">
                              <AlertTriangle className="size-3" />
                              {row.warningCount}
                            </Badge>
                          ) : null}
                        </div>
                      </td>
                      <td className="px-4 py-3.5 text-xs text-muted-foreground">
                        {row.templateName} · Rev {row.revision}
                      </td>
                      <td className="px-4 py-3.5 text-xs text-muted-foreground">
                        {row.pageSize}
                      </td>
                      <td className="px-4 py-3.5 text-xs text-muted-foreground">
                        {row.updatedLabel}
                      </td>
                      <td className="px-5 py-3.5">
                        <div className="flex items-center justify-end gap-1">
                          <Button
                            size="sm"
                            variant="outline"
                            className="h-8 rounded-lg text-xs"
                            asChild
                          >
                            <Link href={row.href}>
                              <PenLine className="size-3" />
                              Open
                            </Link>
                          </Button>
                          <Button
                            size="icon"
                            variant="ghost"
                            className="size-8 rounded-lg"
                            aria-label={`Download ${row.title} PDF`}
                            asChild
                          >
                            <a href={row.pdfHref}>
                              <Download className="size-3.5" />
                            </a>
                          </Button>
                          {row.versionIdForDelete ? (
                            <Button
                              size="icon"
                              variant="ghost"
                              className="size-8 rounded-lg"
                              aria-label={`Duplicate ${row.title}`}
                              disabled={busyId === row.id}
                              onClick={() =>
                                void handleDuplicateVersion(
                                  row.versionIdForDelete!,
                                  row.title,
                                )
                              }
                            >
                              <Copy className="size-3.5" />
                            </Button>
                          ) : null}
                          {row.badgeKind === "master" ||
                          row.versionIdForDelete ? (
                            <Button
                              size="icon"
                              variant="ghost"
                              className="size-8 rounded-lg text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                              aria-label={
                                row.badgeKind === "master"
                                  ? "Delete Master CV"
                                  : `Delete ${row.title}`
                              }
                              title={
                                row.badgeKind === "master"
                                  ? "Delete Master CV"
                                  : "Delete resume"
                              }
                              disabled={busyId === row.id}
                              onClick={() =>
                                setPendingDelete({
                                  kind:
                                    row.badgeKind === "master"
                                      ? "master"
                                      : "version",
                                  id: row.versionIdForDelete ?? row.id,
                                  title: row.title,
                                })
                              }
                            >
                              <Trash2 className="size-3.5" />
                            </Button>
                          ) : null}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      <AlertDialog
        open={Boolean(pendingDelete)}
        onOpenChange={(open) => {
          if (!open) setPendingDelete(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {pendingDelete?.kind === "master"
                ? "Delete Master CV?"
                : "Delete resume version?"}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {pendingDelete?.kind === "master" ? (
                <>
                  This will permanently delete your Master CV (
                  <strong>{pendingDelete.title}</strong>) so you can start fresh
                  via Guided Setup, Import, or Scratch. Any saved tailored CV
                  versions will remain untouched.
                </>
              ) : (
                <>
                  This will permanently remove{" "}
                  <strong>{pendingDelete?.title}</strong>. Your Master CV and
                  other versions will remain untouched.
                </>
              )}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="rounded-xl">Cancel</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              className="rounded-xl"
              disabled={!pendingDelete || busyId === pendingDelete.id}
              onClick={() => {
                if (pendingDelete) {
                  void handleConfirmDelete(pendingDelete);
                }
              }}
            >
              {pendingDelete?.kind === "master"
                ? "Delete Master CV"
                : "Delete version"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
