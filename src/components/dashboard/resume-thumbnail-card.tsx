"use client";

import { useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  Copy,
  Download,
  MoreVertical,
  PenLine,
  Sparkles,
  Trash2,
  Type,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { ScaledCvThumbnail } from "@/components/cv/scaled-cv-thumbnail";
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
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { CvDocument, CvStyleOverrides } from "@/lib/cv/schema";
import { cn } from "@/lib/utils";

export interface ResumeThumbnailCardProps {
  href: string;
  pdfHref: string;
  title: string;
  revision: number;
  subtitle?: string | null;
  metaLine: string;
  document: CvDocument;
  templateId?: string | null;
  styleOverrides?: CvStyleOverrides | null;
  badgeKind: "master" | "ai" | "manual";
  warningCount?: number;
  overallScore?: number | null;
  sectionPills?: ReadonlyArray<{ id: string; title: string; count: number }>;
  versionIdForDelete?: string;
  testId?: string;
}

export function ResumeThumbnailCard({
  href,
  pdfHref,
  title,
  revision,
  subtitle,
  metaLine,
  document,
  templateId,
  styleOverrides,
  badgeKind,
  warningCount = 0,
  overallScore = null,
  sectionPills,
  versionIdForDelete,
  testId,
}: ResumeThumbnailCardProps) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [renameOpen, setRenameOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [renameTitle, setRenameTitle] = useState(title);
  const isMaster = badgeKind === "master";
  const canDelete = isMaster || Boolean(versionIdForDelete);

  async function handleDelete() {
    if (!canDelete) return;
    setBusy(true);
    try {
      const response = isMaster
        ? await fetch("/api/v1/master-cv", { method: "DELETE" })
        : await fetch(
            `/api/v1/versions/${encodeURIComponent(versionIdForDelete!)}`,
            { method: "DELETE" },
          );
      if (response.ok) {
        setDeleteOpen(false);
        toast.success(isMaster ? "Master CV deleted" : `Deleted "${title}"`);
        router.refresh();
      } else {
        toast.error(
          isMaster
            ? "Could not delete Master CV."
            : "Could not delete resume version.",
        );
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleDuplicate() {
    if (!versionIdForDelete) return;
    setBusy(true);
    try {
      const response = await fetch("/api/v1/versions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          duplicateFromVersionId: versionIdForDelete,
        }),
      });
      if (response.ok) {
        toast.success(`Duplicated "${title}"`);
        router.refresh();
      } else {
        toast.error("Could not duplicate resume version.");
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleRenameSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!versionIdForDelete || !renameTitle.trim()) return;
    setBusy(true);
    try {
      const response = await fetch(
        `/api/v1/versions/${encodeURIComponent(versionIdForDelete)}`,
        {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            title: renameTitle.trim(),
            expectedRevision: revision,
          }),
        },
      );
      if (response.ok) {
        setRenameOpen(false);
        toast.success("Resume title updated");
        router.refresh();
      } else {
        toast.error(response.status === 409 ? "This resume changed. Refresh and try renaming again." : "Could not update resume title.");
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <div
      data-testid={testId}
      className={cn(
        "group flex flex-col gap-3 rounded-2xl border border-border bg-white p-3 transition-shadow hover:shadow-lg hover:shadow-slate-900/5",
        busy && "pointer-events-none opacity-60",
      )}
    >
      <div className="relative rounded-xl">
        <ScaledCvThumbnail
          document={document}
          templateId={templateId}
          styleOverrides={styleOverrides}
          className="transition-all duration-200 group-hover:-translate-y-0.5 group-hover:shadow-md"
        />
        <Link
          href={href}
          aria-label={`Open ${title}`}
          className="absolute inset-0 z-10 rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        />
        <div className="pointer-events-none absolute inset-x-3 bottom-3 z-20 flex items-center justify-center gap-1.5 opacity-0 transition-opacity duration-150 group-hover:opacity-100 group-focus-within:opacity-100">
          <Link
            href={href}
            aria-label={`Edit ${title}`}
            className="pointer-events-auto inline-flex items-center gap-1 rounded-full bg-white/95 px-3 py-1 text-[11px] font-semibold text-foreground shadow-md ring-1 ring-black/10 backdrop-blur-xs transition-colors hover:bg-white"
          >
            <PenLine className="size-3" />
            Edit
          </Link>
          <a
            href={pdfHref}
            aria-label={`Download ${title} PDF`}
            className="pointer-events-auto inline-flex items-center gap-1 rounded-full bg-primary/95 px-3 py-1 text-[11px] font-semibold text-primary-foreground shadow-md backdrop-blur-xs transition-colors hover:bg-primary"
          >
            <Download className="size-3" />
            PDF
          </a>
        </div>
      </div>

      <div className="flex items-start justify-between gap-2 px-0.5">
        <div className="min-w-0 flex-1 space-y-1.5">
          <Link
            href={href}
            className="block truncate text-[15px] font-semibold leading-snug text-foreground hover:underline"
          >
            {title}
          </Link>

          <div className="flex flex-wrap items-center gap-1.5">
            {badgeKind === "master" ? (
              <Badge className="bg-primary px-2 py-0 text-[11px] text-primary-foreground">
                Master CV
              </Badge>
            ) : badgeKind === "ai" ? (
              <Badge
                data-testid="version-origin-ai-badge"
                className="bg-indigo-600 px-2 py-0 text-[11px] text-white hover:bg-indigo-600"
              >
                <Sparkles className="size-3" />
                Tailored via MCP
              </Badge>
            ) : (
              <Badge
                variant="secondary"
                className="bg-white px-2 py-0 text-[11px] text-foreground/85 ring-1 ring-black/8"
              >
                Manual
              </Badge>
            )}

            {overallScore !== null ? (
              <Badge
                variant="secondary"
                className="bg-emerald-50 px-2 py-0 text-[11px] tabular-nums text-emerald-900 ring-1 ring-emerald-200/80"
              >
                {overallScore}/100
              </Badge>
            ) : null}

            {warningCount > 0 ? (
              <Badge className="bg-amber-100 px-2 py-0 text-[11px] tabular-nums text-amber-950 ring-1 ring-amber-300/80 hover:bg-amber-100">
                <AlertTriangle className="size-3" />
                {warningCount}
              </Badge>
            ) : null}
          </div>

          {subtitle ? (
            <p className="truncate text-xs text-muted-foreground">{subtitle}</p>
          ) : null}
          <p title={metaLine} className="truncate text-xs tabular-nums text-muted-foreground/90">
            {metaLine}
          </p>

          {sectionPills && sectionPills.length > 0 ? (
            <p className="pt-0.5 text-xs text-muted-foreground" title={sectionPills.map(section => `${section.title} (${section.count})`).join(" · ")}>
              {sectionPills.length} sections · {sectionPills.reduce((total, section) => total + section.count, 0)} entries
            </p>
          ) : null}
        </div>

        <div className="flex shrink-0 items-center gap-0.5">
          {canDelete ? (
            <Button
              type="button"
              variant="ghost"
              size="icon"
              disabled={busy}
              className="size-8 shrink-0 rounded-lg text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
              aria-label={isMaster ? "Delete Master CV" : `Delete ${title}`}
              title={isMaster ? "Delete Master CV" : "Delete resume"}
              onClick={() => setDeleteOpen(true)}
            >
              <Trash2 className="size-4" />
            </Button>
          ) : null}

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="size-8 shrink-0 rounded-lg text-muted-foreground hover:bg-white hover:text-foreground"
                aria-label={`Actions for ${title}`}
              >
                <MoreVertical className="size-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-48 rounded-xl">
              <DropdownMenuItem asChild>
                <Link href={href}>
                  <PenLine className="mr-2 size-4" />
                  Open editor
                </Link>
              </DropdownMenuItem>
              <DropdownMenuItem asChild>
                <a href={pdfHref}>
                  <Download className="mr-2 size-4" />
                  Download PDF
                </a>
              </DropdownMenuItem>
              {versionIdForDelete ? (
                <>
                  <DropdownMenuItem
                    onClick={() => {
                      setRenameTitle(title);
                      setRenameOpen(true);
                    }}
                  >
                    <Type className="mr-2 size-4" />
                    Edit title
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    disabled={busy}
                    onClick={() => void handleDuplicate()}
                  >
                    <Copy className="mr-2 size-4" />
                    Duplicate
                  </DropdownMenuItem>
                </>
              ) : null}
              {canDelete ? (
                <>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    className="text-destructive focus:text-destructive"
                    disabled={busy}
                    onSelect={(e) => {
                      e.preventDefault();
                      setDeleteOpen(true);
                    }}
                  >
                    <Trash2 className="mr-2 size-4" />
                    {isMaster ? "Delete Master CV" : "Delete version"}
                  </DropdownMenuItem>
                </>
              ) : null}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      {versionIdForDelete ? (
        <Dialog open={renameOpen} onOpenChange={setRenameOpen}>
          <DialogContent className="max-w-md rounded-2xl bg-white">
            <DialogHeader>
              <DialogTitle>Edit Resume Title</DialogTitle>
            </DialogHeader>
            <form onSubmit={handleRenameSubmit} className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor={`rename-${versionIdForDelete}`}>Title</Label>
                <Input
                  id={`rename-${versionIdForDelete}`}
                  value={renameTitle}
                  onChange={(e) => setRenameTitle(e.target.value)}
                  autoFocus
                />
              </div>
              <DialogFooter>
                <Button
                  type="button"
                  variant="outline"
                  className="rounded-xl"
                  onClick={() => setRenameOpen(false)}
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  className="rounded-xl"
                  disabled={busy || !renameTitle.trim()}
                >
                  Save title
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      ) : null}

      {canDelete ? (
        <AlertDialog open={deleteOpen} onOpenChange={setDeleteOpen}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>
                {isMaster ? "Delete Master CV?" : "Delete resume version?"}
              </AlertDialogTitle>
              <AlertDialogDescription>
                {isMaster ? (
                  <>
                    This will permanently delete your Master CV (
                    <strong>{title}</strong>) so you can start fresh via Guided
                    Setup, Import, or Scratch. Any saved tailored CV versions
                    will remain untouched.
                  </>
                ) : (
                  <>
                    This will permanently remove <strong>{title}</strong>. Your
                    Master CV and other versions will remain untouched.
                  </>
                )}
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel className="rounded-xl">
                Cancel
              </AlertDialogCancel>
              <AlertDialogAction
                variant="destructive"
                className="rounded-xl"
                disabled={busy}
                onClick={() => void handleDelete()}
              >
                {busy
                  ? "Deleting..."
                  : isMaster
                    ? "Delete Master CV"
                    : "Delete version"}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      ) : null}
    </div>
  );
}
