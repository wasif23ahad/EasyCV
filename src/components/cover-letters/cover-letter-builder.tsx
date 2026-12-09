"use client";
import { useDraftNavigation } from "@/lib/editor/use-draft-navigation";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  AlertTriangle,
  AlignCenter,
  AlignJustify,
  AlignLeft,
  AlignRight,
  Check,
  Eye,
  FileDown,
  FileText,
  LayoutGrid,
  Palette,
  Redo2,
  RefreshCw,
  Save,
  Undo2,
  UserCheck,
} from "lucide-react";
import { CoverLetterRenderer } from "@/components/cv/cover-letter-renderer";
import { getPageDimensions } from "@/components/cv/cv-theme";
import { DesignPanel } from "@/components/editor/design-panel";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { StudioNavTrigger } from "@/components/shell/app-shell";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import {
  getTemplateOrDefault,
  resolveTemplateStyle,
} from "@/lib/cv/templates";
import { cn } from "@/lib/utils";
import type { CoverLetterContent } from "@/lib/cv/cover-letter";
import {
  createHistoryState,
  pushHistory,
  redoHistory,
  undoHistory,
} from "@/lib/cv/editor-helpers";
import type { CvBasics, CvStyleOverrides, CvTextAlign } from "@/lib/cv/schema";

interface LetterSnapshot {
  title: string;
  content: CoverLetterContent;
  templateId: string;
  styleOverrides?: CvStyleOverrides;
  cvVersionId: string | null;
}

export interface CoverLetterBuilderProps {
  coverLetterId: string;
  initialTitle: string;
  initialContent: CoverLetterContent;
  initialTemplateId: string;
  initialStyleOverrides?: CvStyleOverrides;
  initialCvVersionId: string | null;
  initialRevision: number;
  origin: string;
  masterBasics: CvBasics;
  cvVersions: ReadonlyArray<{
    id: string;
    title: string;
    templateId: string;
    styleOverrides?: CvStyleOverrides;
  }>;
}

type SaveStatus = "idle" | "dirty" | "saving" | "saved" | "conflict" | "error";

export function CoverLetterBuilder({
  coverLetterId,
  initialTitle,
  initialContent,
  initialTemplateId,
  initialStyleOverrides,
  initialCvVersionId,
  initialRevision,
  origin,
  masterBasics,
  cvVersions,
}: CoverLetterBuilderProps) {
  const router = useRouter();
  const [history, setHistory] = useState(() =>
    createHistoryState<LetterSnapshot>({
      title: initialTitle,
      content: initialContent,
      templateId: initialTemplateId,
      styleOverrides: initialStyleOverrides,
      cvVersionId: initialCvVersionId,
    }),
  );

  const [activeTab, setActiveTab] = useState<"content" | "design" | "preview">(
    "content",
  );
  const [previewScale, setPreviewScale] = useState<number>(0.68);

  useEffect(() => {
    if (typeof window !== "undefined" && window.innerWidth < 640) {
      setPreviewScale(0.42);
    }
  }, []);
  const [revision, setRevision] = useState<number>(initialRevision);
  const [saveStatus, setSaveStatus] = useState<SaveStatus>("idle");
  const [saveError, setSaveError] = useState<string | null>(null);
  const [conflictRevision, setConflictRevision] = useState<number | null>(null);

  const changeSeqRef = useRef(0);
  const savedSeqRef = useRef(0);
  const inFlightPromiseRef = useRef<Promise<boolean> | null>(null);
  const revisionRef = useRef(initialRevision);
  const latestSnapshotRef = useRef<LetterSnapshot>(history.present);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const current = history.present;
  latestSnapshotRef.current = current;
  const canUndo = history.past.length > 0;
  const canRedo = history.future.length > 0;

  const wordCount = current.content.body
    .trim()
    .split(/\s+/)
    .filter(Boolean).length;

  const commitChange = useCallback(
    (updater: (prev: LetterSnapshot) => LetterSnapshot) => {
      setHistory((prev) => {
        const next = updater(prev.present);
        latestSnapshotRef.current = next;
        return pushHistory(prev, next, 50);
      });
      changeSeqRef.current += 1;
      setSaveStatus("dirty");
      setSaveError(null);
    },
    [],
  );

  function updateContent<K extends keyof CoverLetterContent>(
    field: K,
    value: CoverLetterContent[K],
  ) {
    commitChange((prev) => ({
      ...prev,
      content: { ...prev.content, [field]: value },
    }));
  }

  const persistNow = useCallback(
    async (
      snapshotOverride?: LetterSnapshot,
      forceOverwrite = false,
      options?: { notify?: boolean },
    ): Promise<boolean> => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
        timerRef.current = null;
      }

      if (inFlightPromiseRef.current && !forceOverwrite) {
        if (!(await inFlightPromiseRef.current)) return false;
        if (changeSeqRef.current <= savedSeqRef.current) {
          return true;
        }
        return persistNow(latestSnapshotRef.current, false, options);
      }

      const snapshot = snapshotOverride ?? latestSnapshotRef.current;
      const targetSeq = changeSeqRef.current;
      setSaveStatus("saving");
      setSaveError(null);

      const runSave = async (): Promise<boolean> => {
        try {
          const response = await fetch(
            `/api/v1/cover-letters/${encodeURIComponent(coverLetterId)}`,
            {
              method: "PUT",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                title: snapshot.title.trim() || "Untitled Cover Letter",
                content: snapshot.content,
                templateId: snapshot.templateId,
                styleOverrides: snapshot.styleOverrides ?? null,
                cvVersionId: snapshot.cvVersionId,
                expectedRevision: revisionRef.current,
              }),
            },
          );

          if (response.status === 409) {
            const data = (await response.json()) as { currentRevision: number };
            setConflictRevision(data.currentRevision);
            setSaveStatus("conflict");
            return false;
          }

          if (!response.ok) {
            const data = (await response.json().catch(() => ({}))) as {
              error?: string;
            };
            const msg = data.error ?? "Failed to save cover letter.";
            setSaveError(msg);
            setSaveStatus("error");
            if (options?.notify) toast.error(msg);
            return false;
          }

          const data = (await response.json()) as { revision: number };
          revisionRef.current = data.revision;
          setRevision(data.revision);
          setConflictRevision(null);
          savedSeqRef.current = Math.max(savedSeqRef.current, targetSeq);
          if (changeSeqRef.current === savedSeqRef.current) {
            setSaveStatus("saved");
            if (options?.notify) toast.success("Cover letter saved");
          } else {
            setSaveStatus("dirty");
          }
          return true;
        } catch {
          setSaveError("Network error while saving.");
          setSaveStatus("error");
          if (options?.notify) toast.error("Network error while saving.");
          return false;
        }
      };

      const promise = runSave().finally(() => {
        if (inFlightPromiseRef.current === promise) {
          inFlightPromiseRef.current = null;
        }
      });
      inFlightPromiseRef.current = promise;

      const ok = await promise;
      if (ok && changeSeqRef.current > savedSeqRef.current) {
        return persistNow(latestSnapshotRef.current, false, { notify: false });
      }
      return ok;
    },
    [coverLetterId],
  );

  useDraftNavigation(
    () => changeSeqRef.current > savedSeqRef.current || Boolean(inFlightPromiseRef.current),
    () => persistNow(latestSnapshotRef.current, false),
  );

  useEffect(() => {
    if (changeSeqRef.current <= savedSeqRef.current) return;
    if (saveStatus === "conflict" || saveStatus === "saving" || saveStatus === "error") return;
    if (inFlightPromiseRef.current) return;
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => {
      void persistNow(latestSnapshotRef.current, false);
    }, 700);
    return () => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
        timerRef.current = null;
      }
    };
  }, [current, persistNow, saveStatus]);

  useEffect(() => {
    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      if (
        changeSeqRef.current > savedSeqRef.current ||
        inFlightPromiseRef.current
      ) {
        event.preventDefault();
        event.returnValue = "";
      }
    };
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, []);

  const flushBeforeNavigate = useCallback(
    async (event: React.MouseEvent, targetHref: string) => {
      if (
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey ||
        event.button !== 0
      ) {
        return;
      }
      event.preventDefault();
      if (
        changeSeqRef.current > savedSeqRef.current ||
        inFlightPromiseRef.current
      ) {
        if (!(await persistNow(latestSnapshotRef.current, false))) return;
      }
      router.push(targetHref);
      router.refresh();
    },
    [persistNow, router],
  );

  const flushBeforePdfAction = useCallback(
    async (
      event: React.MouseEvent,
      href: string,
      openInNewTab: boolean,
    ) => {
      if (
        changeSeqRef.current > savedSeqRef.current ||
        inFlightPromiseRef.current
      ) {
        event.preventDefault();
        const saved = await persistNow(latestSnapshotRef.current, false);
        if (!saved) return;
        if (openInNewTab) {
          window.open(href, "_blank", "noopener,noreferrer");
        } else {
          window.location.assign(href);
        }
      }
    },
    [persistNow],
  );

  function handleSyncSenderFromMaster() {
    commitChange((prev) => ({
      ...prev,
      content: {
        ...prev.content,
        senderName: masterBasics.fullName || prev.content.senderName,
        senderHeadline: masterBasics.headline || undefined,
        senderEmail: masterBasics.email || prev.content.senderEmail,
        senderPhone: masterBasics.phone || undefined,
        senderLocation: masterBasics.location || undefined,
      },
    }));
    toast.success("Synced sender details from Master CV");
  }

  function handleCopyDesignFromResume() {
    const linked =
      cvVersions.find((v) => v.id === current.cvVersionId) ?? cvVersions[0];
    if (!linked) return;
    commitChange((prev) => ({
      ...prev,
      templateId: linked.templateId,
      styleOverrides: linked.styleOverrides,
    }));
    toast.success(`Copied design from "${linked.title}"`);
  }

  const pdfInlineHref = `/api/v1/cover-letters/${encodeURIComponent(coverLetterId)}/pdf`;
  const pdfDownloadHref = `${pdfInlineHref}?download=1`;

  return (
    <div className="space-y-4">
      {/* Floating Studio Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border/80 bg-white px-3 py-2.5 shadow-xs">
        <div className="flex flex-wrap items-center gap-2">
          <StudioNavTrigger />

          <Button
            variant="outline"
            size="sm"
            className="h-9 rounded-xl border-border/80 bg-white px-3 text-xs font-medium hover:bg-muted/60"
            asChild
          >
            <Link
              href="/cover-letters"
              onClick={(e) => void flushBeforeNavigate(e, "/cover-letters")}
            >
              <LayoutGrid className="size-3.5 text-muted-foreground" />
              <span>Cover Letters</span>
            </Link>
          </Button>

          <div className="ml-1 flex items-center gap-1">
            <Button
              type="button"
              size="sm"
              variant="ghost"
              className={cn(
                "h-9 rounded-xl px-3.5 text-xs font-medium transition-all",
                activeTab === "content"
                  ? "bg-[var(--studio-accent-soft)] font-semibold text-[var(--studio-accent)] ring-1 ring-[var(--studio-accent)]/25 hover:bg-[var(--studio-accent-soft)] hover:text-[var(--studio-accent)]"
                  : "text-foreground/80 hover:bg-muted/70",
              )}
              onClick={() => setActiveTab("content")}
            >
              <FileText className="size-3.5" />
              Content
            </Button>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              className={cn(
                "h-9 rounded-xl px-3.5 text-xs font-medium transition-all",
                activeTab === "design"
                  ? "bg-[var(--studio-accent-soft)] font-semibold text-[var(--studio-accent)] ring-1 ring-[var(--studio-accent)]/25 hover:bg-[var(--studio-accent-soft)] hover:text-[var(--studio-accent)]"
                  : "text-foreground/80 hover:bg-muted/70",
              )}
              onClick={() => setActiveTab("design")}
            >
              <Palette className="size-3.5" />
              Design
            </Button>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              className={cn(
                "h-9 rounded-xl px-3.5 text-xs font-medium transition-all lg:hidden",
                activeTab === "preview"
                  ? "bg-[var(--studio-accent-soft)] font-semibold text-[var(--studio-accent)] ring-1 ring-[var(--studio-accent)]/25 hover:bg-[var(--studio-accent-soft)] hover:text-[var(--studio-accent)]"
                  : "text-foreground/80 hover:bg-muted/70",
              )}
              onClick={() => setActiveTab("preview")}
            >
              <Eye className="size-3.5" />
              Preview
            </Button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center rounded-xl border border-border/80 bg-white p-0.5 shadow-2xs">
            <Button
              type="button"
              size="icon"
              variant="ghost"
              className="size-8 rounded-lg"
              disabled={!canUndo}
              aria-label="Undo"
              title="Undo (Ctrl+Z)"
              onClick={() => {
                setHistory((prev) => {
                  if (prev.past.length === 0) return prev;
                  const undone = undoHistory(prev);
                  latestSnapshotRef.current = undone.present;
                  changeSeqRef.current += 1;
                  setSaveStatus("dirty");
                  return undone;
                });
              }}
            >
              <Undo2 className="size-3.5" />
            </Button>
            <Button
              type="button"
              size="icon"
              variant="ghost"
              className="size-8 rounded-lg"
              disabled={!canRedo}
              aria-label="Redo"
              title="Redo (Ctrl+Shift+Z)"
              onClick={() => {
                setHistory((prev) => {
                  if (prev.future.length === 0) return prev;
                  const redone = redoHistory(prev);
                  latestSnapshotRef.current = redone.present;
                  changeSeqRef.current += 1;
                  setSaveStatus("dirty");
                  return redone;
                });
              }}
            >
              <Redo2 className="size-3.5" />
            </Button>
          </div>

          <Input
            aria-label="Cover letter title"
            value={current.title}
            onChange={(e) =>
              commitChange((prev) => ({ ...prev, title: e.target.value }))
            }
            className="h-9 w-44 rounded-xl border-border/80 bg-white text-xs font-semibold sm:w-56"
          />
          {origin === "ai" ? (
            <Badge className="rounded-full bg-indigo-100 text-indigo-800 hover:bg-indigo-100">
              Drafted via MCP
            </Badge>
          ) : null}

          <span
            data-testid="cover-letter-save-status"
            className="px-1 text-xs text-muted-foreground"
          >
            {saveStatus === "saving" ? (
              "Saving..."
            ) : saveStatus === "saved" ? (
              <span className="inline-flex items-center gap-1 text-emerald-700">
                <Check className="h-3.5 w-3.5" />
                Saved · rev {revision}
              </span>
            ) : saveStatus === "dirty" ? (
              "Unsaved..."
            ) : saveStatus === "conflict" ? (
              <span className="font-medium text-amber-800">
                Revision conflict
              </span>
            ) : saveStatus === "error" ? (
              <span className="text-destructive">Save error</span>
            ) : (
              `Rev ${revision}`
            )}
          </span>

          <Button
            type="button"
            size="sm"
            variant="outline"
            className="h-9 rounded-xl"
            disabled={saveStatus === "saving"}
            onClick={() => void persistNow(current, false, { notify: true })}
          >
            <Save className="size-3.5" />
            Save
          </Button>
          <Button size="sm" className="h-9 rounded-xl px-4 font-semibold" asChild>
            <a
              href={pdfDownloadHref}
              onClick={(e) =>
                void flushBeforePdfAction(e, pdfDownloadHref, false)
              }
            >
              <FileDown className="size-3.5" />
              Download PDF
            </a>
          </Button>
        </div>
      </div>

      {conflictRevision !== null ? (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-amber-400 bg-amber-50 px-4 py-3 text-xs text-amber-950"
        >
          <span className="inline-flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 text-amber-700" />
            Updated elsewhere to revision {conflictRevision}.
          </span>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => window.location.reload()}
            >
              <RefreshCw className="mr-1.5 h-3.5 w-3.5" />
              Reload
            </Button>
            <Button
              type="button"
              size="sm"
              onClick={() => {
                revisionRef.current = conflictRevision;
                setRevision(conflictRevision);
                setConflictRevision(null);
                void persistNow(current, true, { notify: true });
              }}
            >
              Overwrite
            </Button>
          </div>
        </div>
      ) : null}

      {saveError ? (
        <div
          role="alert"
          className="rounded-md border border-destructive/40 bg-destructive/10 px-4 py-2 text-xs text-destructive"
        >
          {saveError}
        </div>
      ) : null}

      {/* Two-Pane Builder + Live Preview */}
      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,0.95fr)_minmax(420px,1.05fr)]">
        {/* Left: Content or Design Panel */}
        <div
          className={cn(
            "relative flex min-w-0 flex-col gap-4 pb-6",
            activeTab === "preview" && "hidden lg:flex",
          )}
        >
          {activeTab === "design" ? (
            <DesignPanel
              templateId={current.templateId}
              styleOverrides={current.styleOverrides}
              onChangeTemplate={(templateId) =>
                commitChange((prev) => ({ ...prev, templateId }))
              }
              onChangeStyle={(styleOverrides) =>
                commitChange((prev) => ({ ...prev, styleOverrides }))
              }
              extraTemplateAction={
                cvVersions.length > 0 ? (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="h-8 rounded-xl bg-white text-xs"
                    onClick={handleCopyDesignFromResume}
                  >
                    Copy resume design
                  </Button>
                ) : null
              }
            />
          ) : (
            <Card className="space-y-5 rounded-2xl border-border/80 bg-white p-5 shadow-xs">
              {/* Linked CV version */}
              <div className="space-y-1.5">
                <Label htmlFor="cl-linked-cv" className="text-xs">
                  Linked CV version (optional)
                </Label>
                <Select
                  value={current.cvVersionId ?? "__none__"}
                  onValueChange={(value) => {
                    const nextId = value === "__none__" ? null : value;
                    const linked = cvVersions.find((v) => v.id === nextId);
                    commitChange((prev) => ({
                      ...prev,
                      cvVersionId: nextId,
                      ...(linked ? { templateId: linked.templateId } : {}),
                    }));
                  }}
                >
                  <SelectTrigger
                    id="cl-linked-cv"
                    aria-label="Linked CV version (optional)"
                    className="h-9 w-full rounded-xl bg-white text-xs font-medium"
                  >
                    <SelectValue placeholder="Not linked to a specific CV version" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__none__" className="text-xs">
                      Not linked to a specific CV version
                    </SelectItem>
                    {cvVersions.map((v) => (
                      <SelectItem key={v.id} value={v.id} className="text-xs">
                        {v.title} · {getTemplateOrDefault(v.templateId).name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {/* Sender details */}
              <div className="space-y-3 border-t pt-4">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Sender Details
                  </h2>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="h-7 text-xs"
                    onClick={handleSyncSenderFromMaster}
                  >
                    <UserCheck className="mr-1.5 h-3.5 w-3.5" />
                    Sync from Master CV
                  </Button>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1">
                    <Label htmlFor="cl-sender-name" className="text-xs">
                      Your name
                    </Label>
                    <Input
                      id="cl-sender-name"
                      value={current.content.senderName}
                      onChange={(e) =>
                        updateContent("senderName", e.target.value)
                      }
                    />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="cl-sender-headline" className="text-xs">
                      Headline
                    </Label>
                    <Input
                      id="cl-sender-headline"
                      value={current.content.senderHeadline ?? ""}
                      onChange={(e) =>
                        updateContent(
                          "senderHeadline",
                          e.target.value || undefined,
                        )
                      }
                    />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="cl-sender-email" className="text-xs">
                      Email
                    </Label>
                    <Input
                      id="cl-sender-email"
                      value={current.content.senderEmail}
                      onChange={(e) =>
                        updateContent("senderEmail", e.target.value)
                      }
                    />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="cl-sender-phone" className="text-xs">
                      Phone
                    </Label>
                    <Input
                      id="cl-sender-phone"
                      value={current.content.senderPhone ?? ""}
                      onChange={(e) =>
                        updateContent("senderPhone", e.target.value || undefined)
                      }
                    />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="cl-sender-location" className="text-xs">
                      Location
                    </Label>
                    <Input
                      id="cl-sender-location"
                      value={current.content.senderLocation ?? ""}
                      onChange={(e) =>
                        updateContent(
                          "senderLocation",
                          e.target.value || undefined,
                        )
                      }
                    />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="cl-date" className="text-xs">
                      Date
                    </Label>
                    <Input
                      id="cl-date"
                      value={current.content.date}
                      onChange={(e) => updateContent("date", e.target.value)}
                      placeholder="2026-12-06"
                    />
                  </div>
                </div>
              </div>

              {/* Recipient & Role */}
              <div className="space-y-3 border-t pt-4">
                <h2 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Recipient &amp; Target Role
                </h2>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1">
                    <Label htmlFor="cl-company" className="text-xs">
                      Company
                    </Label>
                    <Input
                      id="cl-company"
                      value={current.content.company ?? ""}
                      onChange={(e) =>
                        updateContent("company", e.target.value || undefined)
                      }
                      placeholder="Acme Corp"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="cl-role" className="text-xs">
                      Role
                    </Label>
                    <Input
                      id="cl-role"
                      value={current.content.role ?? ""}
                      onChange={(e) =>
                        updateContent("role", e.target.value || undefined)
                      }
                      placeholder="Senior Backend Engineer"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="cl-recipient-name" className="text-xs">
                      Recipient name
                    </Label>
                    <Input
                      id="cl-recipient-name"
                      value={current.content.recipientName ?? ""}
                      onChange={(e) =>
                        updateContent(
                          "recipientName",
                          e.target.value || undefined,
                        )
                      }
                      placeholder="Hiring Manager"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="cl-recipient-title" className="text-xs">
                      Recipient title
                    </Label>
                    <Input
                      id="cl-recipient-title"
                      value={current.content.recipientTitle ?? ""}
                      onChange={(e) =>
                        updateContent(
                          "recipientTitle",
                          e.target.value || undefined,
                        )
                      }
                      placeholder="Engineering Manager"
                    />
                  </div>
                  <div className="space-y-1 sm:col-span-2">
                    <Label htmlFor="cl-subject" className="text-xs">
                      Subject line (optional — defaults to Re: Application for Role)
                    </Label>
                    <Input
                      id="cl-subject"
                      value={current.content.subject ?? ""}
                      onChange={(e) =>
                        updateContent("subject", e.target.value || undefined)
                      }
                    />
                  </div>
                </div>
              </div>

              {/* Letter Body */}
              <div className="space-y-3 border-t pt-4">
                <div className="space-y-1">
                  <Label htmlFor="cl-salutation" className="text-xs">
                    Salutation
                  </Label>
                  <Input
                    id="cl-salutation"
                    value={current.content.salutation}
                    onChange={(e) =>
                      updateContent("salutation", e.target.value)
                    }
                  />
                </div>

                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <Label htmlFor="cl-body" className="text-xs">
                      Body paragraphs (separate paragraphs with a blank line;
                      supports **bold** and *italic*)
                    </Label>
                    <div className="flex items-center gap-2">
                      <div
                        role="group"
                        aria-label="Cover letter text alignment"
                        className="inline-flex items-center gap-0.5 rounded-md border border-border/70 bg-muted/40 p-0.5"
                      >
                        {(
                          [
                            { value: "left", label: "Align left", Icon: AlignLeft },
                            {
                              value: "center",
                              label: "Align center",
                              Icon: AlignCenter,
                            },
                            {
                              value: "right",
                              label: "Align right",
                              Icon: AlignRight,
                            },
                            {
                              value: "justify",
                              label: "Justify text",
                              Icon: AlignJustify,
                            },
                          ] as ReadonlyArray<{
                            value: CvTextAlign;
                            label: string;
                            Icon: typeof AlignLeft;
                          }>
                        ).map(({ value: opt, label, Icon }) => {
                          const isActive =
                            (current.content.bodyAlign ?? "left") === opt;
                          return (
                            <button
                              key={opt}
                              type="button"
                              title={label}
                              aria-label={label}
                              aria-pressed={isActive}
                              onClick={() => updateContent("bodyAlign", opt)}
                              className={cn(
                                "flex size-6 items-center justify-center rounded-sm transition-colors",
                                isActive
                                  ? "bg-white text-foreground shadow-2xs ring-1 ring-border/70"
                                  : "text-muted-foreground hover:bg-white/70 hover:text-foreground",
                              )}
                            >
                              <Icon className="size-3.5" />
                            </button>
                          );
                        })}
                      </div>
                      <span className="text-xs tabular-nums text-muted-foreground">
                        {wordCount} words
                      </span>
                    </div>
                  </div>
                  <Textarea
                    id="cl-body"
                    rows={12}
                    className={cn(
                      current.content.bodyAlign === "center"
                        ? "text-center"
                        : current.content.bodyAlign === "right"
                          ? "text-right"
                          : current.content.bodyAlign === "justify"
                            ? "text-justify"
                            : "text-left",
                    )}
                    value={current.content.body}
                    onChange={(e) => updateContent("body", e.target.value)}
                    placeholder="Write 3–4 focused paragraphs connecting your Master CV achievements to this role..."
                  />
                </div>

                <div className="space-y-1">
                  <Label htmlFor="cl-closing" className="text-xs">
                    Closing
                  </Label>
                  <Input
                    id="cl-closing"
                    value={current.content.closing}
                    onChange={(e) => updateContent("closing", e.target.value)}
                  />
                </div>
              </div>
            </Card>
          )}
        </div>

        {/* Right: Live Sheet Preview */}
        <section
          className={cn(
            "flex flex-col overflow-hidden rounded-2xl border border-border/70 bg-muted/45 lg:sticky lg:top-4 lg:max-h-[calc(100vh-5.5rem)]",
            activeTab !== "preview" && "hidden lg:flex",
          )}
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/70 bg-white/85 px-4 py-2 text-xs backdrop-blur-xs">
            <span className="font-semibold text-foreground/80">
              Live Preview
            </span>
            <div className="flex items-center gap-2">
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setPreviewScale(0.42)}
                  className={cn(
                    "rounded-lg px-2 py-1 text-[11px] font-medium transition-colors sm:hidden",
                    previewScale === 0.42
                      ? "bg-primary text-primary-foreground"
                      : "text-muted-foreground hover:bg-muted hover:text-foreground",
                  )}
                >
                  Fit
                </button>
                {[0.55, 0.68, 0.82, 1].map((z) => (
                  <button
                    key={z}
                    type="button"
                    onClick={() => setPreviewScale(z)}
                    className={cn(
                      "rounded-lg px-2 py-1 text-[11px] font-medium transition-colors",
                      previewScale === z
                        ? "bg-primary text-primary-foreground"
                        : "text-muted-foreground hover:bg-muted hover:text-foreground",
                    )}
                  >
                    {Math.round(z * 100)}%
                  </button>
                ))}
              </div>
              <a
                href={pdfInlineHref}
                target="_blank"
                rel="noopener noreferrer"
                onClick={(e) => void flushBeforePdfAction(e, pdfInlineHref, true)}
                className="rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-800 shadow-2xs hover:bg-slate-50"
              >
                View final PDF
              </a>
            </div>
          </div>

          <div className="flex-1 overflow-auto p-4">
            {(() => {
              const resolvedStyle = resolveTemplateStyle(
                current.templateId,
                current.styleOverrides,
              );
              const dims = getPageDimensions(resolvedStyle.pageSize);
              return (
                <div
                  className="relative mx-auto shrink-0"
                  style={{
                    width: `${Math.round(dims.widthPx * previewScale)}px`,
                    minHeight: `${Math.round(dims.heightPx * previewScale)}px`,
                  }}
                >
                  <div
                    style={
                      previewScale !== 1
                        ? {
                            width: `${dims.widthPx}px`,
                            transform: `scale(${previewScale})`,
                            transformOrigin: "top left",
                          }
                        : { width: `${dims.widthPx}px` }
                    }
                  >
                    <CoverLetterRenderer
                      content={current.content}
                      templateId={current.templateId}
                      styleOverrides={current.styleOverrides}
                      mode="sheet"
                    />
                  </div>
                </div>
              );
            })()}
          </div>
        </section>
      </div>
    </div>
  );
}
