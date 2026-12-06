"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  Award,
  BadgeCheck,
  BookOpen,
  Briefcase,
  Check,
  ChevronDown,
  Eye,
  EyeOff,
  FileDown,
  FileText,
  FolderKanban,
  GitCompare,
  Globe,
  GraduationCap,
  GripVertical,
  HeartHandshake,
  Layers,
  LayoutGrid,
  Mail,
  MapPin,
  Palette,
  PenLine,
  Phone,
  Plus,
  Redo2,
  RefreshCw,
  Save,
  Trash2,
  Undo2,
  UserPlus,
  UserRound,
  Wrench,
} from "lucide-react";
import { CvPaginatedPreview } from "@/components/cv/cv-paginated-preview";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { Input } from "@/components/ui/input";
import { StudioNavTrigger } from "@/components/shell/app-shell";
import { NativeSelect } from "@/components/ui/native-select";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  SECTION_TYPES,
  type CvDocument,
  type CvSection,
  type CvSectionType,
  type CvStyleOverrides,
} from "@/lib/cv/schema";
import {
  SECTION_LABELS,
  createDefaultSection,
  createHistoryState,
  createStarterCvDocument,
  pushHistory,
  redoHistory,
  reorderItems,
  undoHistory,
} from "@/lib/cv/editor-helpers";
import type { CvOmittedMasterEntry } from "@/lib/cv/diff";
import { DEFAULT_TEMPLATE_ID } from "@/lib/cv/templates";
import { loadGuestDraft, saveGuestDraft } from "@/lib/editor/guest-draft";
import { cn } from "@/lib/utils";
import { DesignPanel } from "./design-panel";
import { DiffPanel } from "./diff-panel";
import { BasicsForm, SectionEntriesForm } from "./section-forms";

interface EditorSnapshot {
  title: string;
  document: CvDocument;
  templateId: string;
  styleOverrides?: CvStyleOverrides;
}

export interface StoredValidationWarning {
  code?: string;
  path?: string;
  message?: string;
  suggestion?: string;
}

export interface CvThreePaneEditorProps {
  mode: "guest" | "master" | "version";
  versionId?: string;
  initialTitle?: string;
  initialDocument?: CvDocument;
  initialTemplateId?: string;
  initialStyleOverrides?: CvStyleOverrides;
  initialRevision?: number;
  masterDocument?: CvDocument;
  origin?: string;
  policyVersion?: string | null;
  targetJobTitle?: string | null;
  targetCompany?: string | null;
  initialWarnings?: StoredValidationWarning[];
}

type SaveStatus =
  | "idle"
  | "dirty"
  | "saving"
  | "saved"
  | "conflict"
  | "error";

function getSectionIcon(type: CvSectionType) {
  switch (type) {
    case "summary":
      return UserRound;
    case "experience":
      return Briefcase;
    case "education":
      return GraduationCap;
    case "skills":
      return Wrench;
    case "projects":
      return FolderKanban;
    case "certifications":
      return BadgeCheck;
    case "publications":
      return BookOpen;
    case "languages":
      return Globe;
    case "awards":
      return Award;
    case "volunteering":
      return HeartHandshake;
    case "custom":
      return Layers;
  }
}

export function CvThreePaneEditor({
  mode,
  versionId,
  initialTitle = "Master CV",
  initialDocument,
  initialTemplateId = DEFAULT_TEMPLATE_ID,
  initialStyleOverrides,
  initialRevision = 0,
  masterDocument,
  origin,
  policyVersion,
  targetJobTitle,
  targetCompany,
  initialWarnings = [],
}: CvThreePaneEditorProps) {
  const [history, setHistory] = useState(() =>
    createHistoryState<EditorSnapshot>({
      title: initialTitle,
      document: initialDocument ?? createStarterCvDocument(),
      templateId: initialTemplateId,
      styleOverrides: initialStyleOverrides,
    }),
  );

  const [activeTab, setActiveTab] = useState<"content" | "design" | "diff">(
    "content",
  );
  const [basicsExpanded, setBasicsExpanded] = useState<boolean>(true);
  const [expandedSectionId, setExpandedSectionId] = useState<string | null>(
    null,
  );
  const [previewScale, setPreviewScale] = useState<number>(0.68);
  const [sectionDragIndex, setSectionDragIndex] = useState<number | null>(null);
  const [addSectionType, setAddSectionType] =
    useState<CvSectionType>("projects");

  const [revision, setRevision] = useState<number>(initialRevision);
  const [saveStatus, setSaveStatus] = useState<SaveStatus>(
    mode === "guest" ? "saved" : "idle",
  );
  const [saveError, setSaveError] = useState<string | null>(null);
  const [conflictState, setConflictState] = useState<{
    currentRevision: number;
    serverDocument: CvDocument | null;
  } | null>(null);
  const [warnings, setWarnings] =
    useState<StoredValidationWarning[]>(initialWarnings);
  const [guestPromptOpen, setGuestPromptOpen] = useState(false);

  const hydratedGuestRef = useRef(false);
  const dirtyRef = useRef(false);
  const autosaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const current = history.present;
  const canUndo = history.past.length > 0;
  const canRedo = history.future.length > 0;

  // Hydrate guest draft from localStorage once on mount
  useEffect(() => {
    if (mode !== "guest" || hydratedGuestRef.current) return;
    hydratedGuestRef.current = true;
    const stored = loadGuestDraft();
    if (stored) {
      setHistory(
        createHistoryState({
          title: "Guest Draft",
          document: stored.document,
          templateId: stored.templateId,
          styleOverrides: stored.styleOverrides,
        }),
      );
      setSaveStatus("saved");
    } else {
      saveGuestDraft({
        document: history.present.document,
        templateId: history.present.templateId,
        styleOverrides: history.present.styleOverrides,
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode]);

  const commitChange = useCallback(
    (updater: (prev: EditorSnapshot) => EditorSnapshot) => {
      setHistory((prev) => pushHistory(prev, updater(prev.present), 60));
      dirtyRef.current = true;
      setSaveStatus("dirty");
      setSaveError(null);
    },
    [],
  );

  const handleUndo = useCallback(() => {
    setHistory((prev) => {
      if (prev.past.length === 0) return prev;
      dirtyRef.current = true;
      setSaveStatus("dirty");
      return undoHistory(prev);
    });
  }, []);

  const handleRedo = useCallback(() => {
    setHistory((prev) => {
      if (prev.future.length === 0) return prev;
      dirtyRef.current = true;
      setSaveStatus("dirty");
      return redoHistory(prev);
    });
  }, []);

  // Keyboard shortcuts for Undo / Redo
  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      const mod = event.metaKey || event.ctrlKey;
      if (!mod) return;
      const key = event.key.toLowerCase();
      if (key === "z" && !event.shiftKey) {
        if (
          document.activeElement?.tagName === "INPUT" ||
          document.activeElement?.tagName === "TEXTAREA"
        ) {
          return;
        }
        event.preventDefault();
        handleUndo();
      } else if ((key === "z" && event.shiftKey) || key === "y") {
        if (
          document.activeElement?.tagName === "INPUT" ||
          document.activeElement?.tagName === "TEXTAREA"
        ) {
          return;
        }
        event.preventDefault();
        handleRedo();
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [handleUndo, handleRedo]);

  const persistNow = useCallback(
    async (snapshot: EditorSnapshot, forceOverwrite = false) => {
      if (mode === "guest") {
        saveGuestDraft({
          document: snapshot.document,
          templateId: snapshot.templateId,
          styleOverrides: snapshot.styleOverrides,
        });
        dirtyRef.current = false;
        setSaveStatus("saved");
        return;
      }

      setSaveStatus("saving");
      setSaveError(null);

      try {
        if (mode === "master") {
          const response = await fetch("/api/v1/master-cv", {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              document: snapshot.document,
              mode: "replace",
              ...(forceOverwrite ? {} : { expectedRevision: revision }),
            }),
          });

          if (response.status === 409) {
            const data = (await response.json()) as {
              currentRevision: number;
              document?: CvDocument;
            };
            setConflictState({
              currentRevision: data.currentRevision,
              serverDocument: data.document ?? null,
            });
            setSaveStatus("conflict");
            return;
          }

          if (!response.ok) {
            const data = (await response.json().catch(() => ({}))) as {
              error?: string;
            };
            setSaveError(data.error ?? "Failed to save Master CV.");
            setSaveStatus("error");
            return;
          }

          const data = (await response.json()) as { revision: number };
          setRevision(data.revision);
          setConflictState(null);
          dirtyRef.current = false;
          setSaveStatus("saved");
          return;
        }

        if (mode === "version" && versionId) {
          const response = await fetch(
            `/api/v1/versions/${encodeURIComponent(versionId)}`,
            {
              method: "PUT",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                title: snapshot.title.trim() || "Untitled CV",
                document: snapshot.document,
                templateId: snapshot.templateId,
                styleOverrides: snapshot.styleOverrides ?? null,
                ...(forceOverwrite ? {} : { expectedRevision: revision }),
              }),
            },
          );

          if (response.status === 409) {
            const data = (await response.json()) as {
              currentRevision: number;
              document?: CvDocument | null;
            };
            setConflictState({
              currentRevision: data.currentRevision,
              serverDocument: data.document ?? null,
            });
            setSaveStatus("conflict");
            return;
          }

          if (!response.ok) {
            const data = (await response.json().catch(() => ({}))) as {
              error?: string;
            };
            setSaveError(data.error ?? "Failed to save CV version.");
            setSaveStatus("error");
            return;
          }

          const data = (await response.json()) as {
            revision: number;
            validationWarnings?: StoredValidationWarning[];
          };
          setRevision(data.revision);
          if (Array.isArray(data.validationWarnings)) {
            setWarnings(data.validationWarnings);
          }
          setConflictState(null);
          dirtyRef.current = false;
          setSaveStatus("saved");
        }
      } catch {
        setSaveError("Network error while saving.");
        setSaveStatus("error");
      }
    },
    [mode, revision, versionId],
  );

  // Debounced autosave effect
  useEffect(() => {
    if (!dirtyRef.current) return;
    if (saveStatus === "conflict") return;

    if (autosaveTimerRef.current) {
      clearTimeout(autosaveTimerRef.current);
    }

    const delayMs = mode === "guest" ? 250 : 800;
    autosaveTimerRef.current = setTimeout(() => {
      void persistNow(current, false);
    }, delayMs);

    return () => {
      if (autosaveTimerRef.current) {
        clearTimeout(autosaveTimerRef.current);
      }
    };
  }, [current, mode, persistNow, saveStatus]);

  function handleAddSection() {
    const newSection = createDefaultSection(addSectionType);
    commitChange((prev) => ({
      ...prev,
      document: {
        ...prev.document,
        sections: [...prev.document.sections, newSection],
      },
    }));
    setExpandedSectionId(newSection.id);
    setActiveTab("content");
  }

  function handleMoveSection(fromIndex: number, toIndex: number) {
    commitChange((prev) => ({
      ...prev,
      document: {
        ...prev.document,
        sections: reorderItems(prev.document.sections, fromIndex, toIndex),
      },
    }));
  }

  function handleToggleSectionVisible(sectionId: string) {
    commitChange((prev) => ({
      ...prev,
      document: {
        ...prev.document,
        sections: prev.document.sections.map((s) =>
          s.id === sectionId ? { ...s, visible: s.visible === false } : s,
        ),
      },
    }));
  }

  function handleDeleteSection(sectionId: string) {
    commitChange((prev) => ({
      ...prev,
      document: {
        ...prev.document,
        sections: prev.document.sections.filter((s) => s.id !== sectionId),
      },
    }));
    if (expandedSectionId === sectionId) {
      setExpandedSectionId(null);
    }
  }

  function handleUpdateSection(updatedSection: CvSection) {
    commitChange((prev) => ({
      ...prev,
      document: {
        ...prev.document,
        sections: prev.document.sections.map((s) =>
          s.id === updatedSection.id ? updatedSection : s,
        ),
      },
    }));
  }

  function handleRestoreOmittedEntry(omitted: CvOmittedMasterEntry) {
    const restoredEntry = {
      ...omitted.entry,
      sourceEntryId: omitted.entry.id,
    };

    commitChange((prev) => {
      const existingIndex = prev.document.sections.findIndex(
        (s) => s.type === omitted.sectionType,
      );
      if (existingIndex === -1) {
        const created = createDefaultSection(omitted.sectionType);
        const withEntry = {
          ...created,
          title: omitted.sectionTitle,
          entries: [restoredEntry],
        } as CvSection;
        return {
          ...prev,
          document: {
            ...prev.document,
            sections: [...prev.document.sections, withEntry],
          },
        };
      }

      return {
        ...prev,
        document: {
          ...prev.document,
          sections: prev.document.sections.map((sec, idx) =>
            idx === existingIndex
              ? ({
                  ...sec,
                  entries: [...sec.entries, restoredEntry],
                } as CvSection)
              : sec,
          ),
        },
      };
    });
  }

  const pdfViewHref =
    mode === "version" && versionId
      ? `/api/versions/${encodeURIComponent(versionId)}/pdf`
      : mode === "master"
        ? `/api/v1/master-cv/pdf?templateId=${encodeURIComponent(current.templateId)}`
        : undefined;

  const pdfDownloadHref =
    mode === "version" && versionId
      ? `/api/versions/${encodeURIComponent(versionId)}/pdf?download=1`
      : mode === "master"
        ? `/api/v1/master-cv/pdf?templateId=${encodeURIComponent(current.templateId)}&download=1`
        : undefined;

  const targetSummary =
    targetJobTitle && targetCompany
      ? `${targetJobTitle} @ ${targetCompany}`
      : targetCompany || targetJobTitle || null;

  return (
    <TooltipProvider delayDuration={150}>
      <div className="space-y-4">
        {/* Floating Rounded Studio Top Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border/80 bg-white px-3 py-2.5 shadow-xs">
          {/* Left Navigation & Mode Switcher */}
          <div className="flex flex-wrap items-center gap-2">
            {mode !== "guest" ? <StudioNavTrigger /> : null}

            <Button
              variant="outline"
              size="sm"
              className="h-9 rounded-xl border-border/80 bg-white px-3 text-xs font-medium hover:bg-muted/60"
              asChild
            >
              <Link href={mode === "guest" ? "/" : "/dashboard"}>
                <LayoutGrid className="size-3.5 text-muted-foreground" />
                <span>{mode === "guest" ? "Home" : "Dashboard"}</span>
              </Link>
            </Button>

            <div className="ml-1 flex flex-wrap items-center gap-1">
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

              {mode === "version" && masterDocument ? (
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  className={cn(
                    "h-9 rounded-xl px-3.5 text-xs font-medium transition-all",
                    activeTab === "diff"
                      ? "bg-[var(--studio-accent-soft)] font-semibold text-[var(--studio-accent)] ring-1 ring-[var(--studio-accent)]/25 hover:bg-[var(--studio-accent-soft)] hover:text-[var(--studio-accent)]"
                      : "text-foreground/80 hover:bg-muted/70",
                  )}
                  onClick={() => setActiveTab("diff")}
                >
                  <GitCompare className="size-3.5" />
                  Diff vs Master
                </Button>
              ) : null}
            </div>
          </div>

          {/* Right Document Title, Status & Primary CTA */}
          <div className="flex flex-wrap items-center gap-2">
            {mode === "version" ? (
              <Input
                aria-label="CV version title"
                value={current.title}
                onChange={(e) =>
                  commitChange((prev) => ({ ...prev, title: e.target.value }))
                }
                className="h-9 w-52 rounded-xl border-border/80 bg-muted/40 text-xs font-semibold sm:w-60"
              />
            ) : (
              <Badge
                variant="secondary"
                className="h-8 rounded-xl bg-muted/70 px-3 text-xs font-semibold text-foreground"
              >
                {mode === "master" ? "Master CV" : "Guest Draft"}
              </Badge>
            )}

            {targetSummary ? (
              <Badge
                variant="outline"
                className="hidden h-8 rounded-xl px-2.5 text-[11px] text-muted-foreground xl:inline-flex"
              >
                {targetSummary}
              </Badge>
            ) : null}

            {origin === "ai" ? (
              <Badge
                data-testid="version-origin-ai-badge"
                className="h-7 rounded-full bg-indigo-100 px-2.5 text-[11px] font-medium text-indigo-800 hover:bg-indigo-100"
              >
                Tailored via MCP
                {policyVersion ? ` · Policy v${policyVersion}` : ""}
              </Badge>
            ) : null}

            <span
              data-testid="editor-save-status"
              className="px-1 text-xs text-muted-foreground"
            >
              {saveStatus === "saving" ? (
                "Saving..."
              ) : saveStatus === "saved" ? (
                <span className="inline-flex items-center gap-1 text-emerald-700">
                  <Check className="size-3.5" />
                  {mode === "guest" ? "Saved locally" : `Saved · rev ${revision}`}
                </span>
              ) : saveStatus === "dirty" ? (
                "Unsaved changes..."
              ) : saveStatus === "conflict" ? (
                <span className="font-medium text-amber-800">
                  Revision conflict
                </span>
              ) : saveStatus === "error" ? (
                <span className="text-destructive">Save error</span>
              ) : mode === "guest" ? (
                "Local draft"
              ) : (
                `Rev ${revision}`
              )}
            </span>

            {mode !== "guest" ? (
              <>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="h-9 rounded-xl"
                  disabled={saveStatus === "saving"}
                  onClick={() => void persistNow(current, false)}
                >
                  <Save className="size-3.5" />
                  Save
                </Button>
                {pdfDownloadHref ? (
                  <Button
                    size="sm"
                    className="h-9 rounded-xl px-4 font-semibold shadow-xs"
                    asChild
                  >
                    <a href={pdfDownloadHref}>
                      <FileDown className="size-3.5" />
                      Download PDF
                    </a>
                  </Button>
                ) : null}
              </>
            ) : (
              <Button
                type="button"
                size="sm"
                className="h-9 rounded-xl px-4 font-semibold shadow-xs"
                onClick={() => {
                  saveGuestDraft({
                    document: current.document,
                    templateId: current.templateId,
                    styleOverrides: current.styleOverrides,
                  });
                  setGuestPromptOpen(true);
                }}
              >
                <UserPlus className="size-3.5" />
                Save &amp; Export PDF
              </Button>
            )}
          </div>
        </div>

        {/* Guest Sign-up Prompt Banner */}
        {guestPromptOpen && mode === "guest" ? (
          <Card
            data-testid="guest-signup-prompt"
            className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border-primary/30 bg-white px-5 py-3.5 text-sm shadow-xs"
          >
            <div>
              <p className="font-semibold text-foreground">
                Your draft is saved in this browser
              </p>
              <p className="text-xs text-muted-foreground">
                Create a free EasyCV account to migrate this draft into your
                Master CV, export Chromium PDFs, and connect your AI via MCP.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <Button size="sm" className="rounded-xl" asChild>
                <Link href="/sign-up?from=guest">
                  Create account &amp; keep draft
                </Link>
              </Button>
              <Button size="sm" variant="outline" className="rounded-xl" asChild>
                <Link href="/sign-in?from=guest">Sign in</Link>
              </Button>
              <Button
                type="button"
                size="sm"
                variant="ghost"
                className="rounded-xl"
                onClick={() => setGuestPromptOpen(false)}
              >
                Dismiss
              </Button>
            </div>
          </Card>
        ) : null}

        {/* Optimistic Concurrency Conflict Banner */}
        {conflictState ? (
          <div
            role="alert"
            data-testid="revision-conflict-banner"
            className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-400 bg-amber-50 px-4 py-3 text-sm text-amber-950"
          >
            <div className="flex items-center gap-2">
              <AlertTriangle className="size-4 shrink-0 text-amber-700" />
              <span>
                Another tab or MCP tool updated this document to revision{" "}
                <strong>{conflictState.currentRevision}</strong> while you were
                editing.
              </span>
            </div>
            <div className="flex items-center gap-2">
              {conflictState.serverDocument ? (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="rounded-xl bg-white"
                  onClick={() => {
                    setHistory(
                      createHistoryState({
                        ...current,
                        document: conflictState.serverDocument!,
                      }),
                    );
                    setRevision(conflictState.currentRevision);
                    setConflictState(null);
                    dirtyRef.current = false;
                    setSaveStatus("saved");
                  }}
                >
                  <RefreshCw className="size-3.5" />
                  Reload latest
                </Button>
              ) : null}
              <Button
                type="button"
                size="sm"
                className="rounded-xl"
                onClick={() => {
                  setRevision(conflictState.currentRevision);
                  setConflictState(null);
                  void persistNow(current, true);
                }}
              >
                Overwrite with my edits
              </Button>
            </div>
          </div>
        ) : null}

        {saveError ? (
          <div
            role="alert"
            className="rounded-2xl border border-destructive/40 bg-destructive/10 px-4 py-2.5 text-xs text-destructive"
          >
            {saveError}
          </div>
        ) : null}

        {/* Persisted Policy Warnings Banner (versions) */}
        {warnings.length > 0 ? (
          <div className="rounded-2xl border border-amber-300 bg-amber-50/90 px-4 py-3 text-xs text-amber-950">
            <div className="flex items-center gap-2 font-semibold">
              <AlertTriangle className="size-3.5 text-amber-700" />
              Policy Warnings ({warnings.length})
            </div>
            <ul className="mt-1.5 list-disc space-y-1 pl-5">
              {warnings.slice(0, 6).map((w, idx) => (
                <li key={`${w.code ?? "warn"}-${idx}`}>
                  <span className="font-mono font-medium">{w.code}</span>:{" "}
                  {w.message}
                </li>
              ))}
            </ul>
          </div>
        ) : null}

        {/* 2-Column Studio Workspace */}
        <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,0.95fr)_minmax(420px,1.05fr)]">
          {/* Left Column: Content Cards / Customize Studio / Diff + Floating Undo/Redo */}
          <div className="relative flex min-w-0 flex-col gap-3.5 pb-14">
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
                sections={current.document.sections}
                onMoveSection={handleMoveSection}
                onToggleSectionVisible={handleToggleSectionVisible}
              />
            ) : activeTab === "diff" && masterDocument ? (
              <Card className="rounded-2xl border-border/80 bg-white p-5 shadow-xs">
                <DiffPanel
                  masterDocument={masterDocument}
                  versionDocument={current.document}
                  onRestoreEntry={handleRestoreOmittedEntry}
                />
              </Card>
            ) : (
              <>
                {/* Personal Details Summary + Collapsible Form Card */}
                <Card className="overflow-hidden rounded-2xl border-border/80 bg-white shadow-xs">
                  <Collapsible
                    open={basicsExpanded}
                    onOpenChange={setBasicsExpanded}
                  >
                    <div className="flex items-start justify-between gap-4 p-5">
                      <div className="min-w-0 flex-1 space-y-2">
                        <div>
                          <h2 className="truncate text-lg font-bold tracking-tight text-foreground">
                            {current.document.basics.fullName.trim() ||
                              "Personal Details"}
                          </h2>
                          {current.document.basics.headline ? (
                            <p className="truncate text-xs font-medium uppercase tracking-wide text-muted-foreground">
                              {current.document.basics.headline}
                            </p>
                          ) : null}
                        </div>

                        <div className="flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-muted-foreground">
                          {current.document.basics.email ? (
                            <span className="inline-flex items-center gap-1.5">
                              <Mail className="size-3.5 text-foreground/60" />
                              {current.document.basics.email}
                            </span>
                          ) : null}
                          {current.document.basics.phone ? (
                            <span className="inline-flex items-center gap-1.5">
                              <Phone className="size-3.5 text-foreground/60" />
                              {current.document.basics.phone}
                            </span>
                          ) : null}
                          {current.document.basics.location ? (
                            <span className="inline-flex items-center gap-1.5">
                              <MapPin className="size-3.5 text-foreground/60" />
                              {current.document.basics.location}
                            </span>
                          ) : null}
                        </div>
                      </div>

                      <CollapsibleTrigger asChild>
                        <Button
                          type="button"
                          size="icon"
                          aria-label={
                            basicsExpanded
                              ? "Collapse personal details"
                              : "Edit personal details"
                          }
                          className="size-9 shrink-0 rounded-full bg-[var(--studio-accent)] text-[var(--studio-accent-foreground)] shadow-xs hover:bg-[var(--studio-accent)]/90"
                        >
                          <PenLine className="size-4" />
                        </Button>
                      </CollapsibleTrigger>
                    </div>

                    <CollapsibleContent>
                      <div className="border-t border-border/70 px-5 pt-4 pb-5">
                        <BasicsForm
                          basics={current.document.basics}
                          onChange={(basics) =>
                            commitChange((prev) => ({
                              ...prev,
                              document: { ...prev.document, basics },
                            }))
                          }
                        />
                      </div>
                    </CollapsibleContent>
                  </Collapsible>
                </Card>

                {/* Stacked Accordion Section Cards */}
                <div className="space-y-3" data-testid="section-nav-list">
                  {current.document.sections.map((section, idx) => {
                    const isOpen = expandedSectionId === section.id;
                    const Icon = getSectionIcon(section.type);

                    return (
                      <Card
                        key={section.id}
                        data-nav-section-id={section.id}
                        draggable
                        onDragStart={() => setSectionDragIndex(idx)}
                        onDragOver={(ev) => ev.preventDefault()}
                        onDrop={() => {
                          if (
                            sectionDragIndex !== null &&
                            sectionDragIndex !== idx
                          ) {
                            handleMoveSection(sectionDragIndex, idx);
                          }
                          setSectionDragIndex(null);
                        }}
                        onDragEnd={() => setSectionDragIndex(null)}
                        className={cn(
                          "overflow-hidden rounded-2xl border-border/80 bg-white shadow-xs transition-all",
                          section.visible === false && "opacity-60",
                        )}
                      >
                        <Collapsible
                          open={isOpen}
                          onOpenChange={(nextOpen) =>
                            setExpandedSectionId(nextOpen ? section.id : null)
                          }
                        >
                          <div className="flex items-center gap-2 px-4 py-3.5">
                            <GripVertical
                              className="size-4 shrink-0 cursor-grab text-muted-foreground/50 hover:text-muted-foreground"
                              aria-hidden="true"
                            />

                            <CollapsibleTrigger asChild>
                              <button
                                type="button"
                                className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
                              >
                                <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-muted/70 text-foreground/85">
                                  <Icon className="size-4" aria-hidden="true" />
                                </span>
                                <span className="min-w-0 flex-1 truncate text-[15px] font-semibold text-foreground">
                                  {section.title}
                                </span>
                                <Badge
                                  variant="secondary"
                                  className="rounded-full bg-muted/80 px-2 py-0 text-[11px] font-medium text-muted-foreground"
                                >
                                  {section.entries.length}
                                </Badge>
                              </button>
                            </CollapsibleTrigger>

                            <div className="flex items-center gap-0.5">
                              <Button
                                type="button"
                                size="icon"
                                variant="ghost"
                                className="size-7 rounded-lg text-muted-foreground hover:text-foreground"
                                aria-label={`Move ${section.title} up`}
                                disabled={idx === 0}
                                onClick={() => handleMoveSection(idx, idx - 1)}
                              >
                                <ArrowUp className="size-3.5" />
                              </Button>
                              <Button
                                type="button"
                                size="icon"
                                variant="ghost"
                                className="size-7 rounded-lg text-muted-foreground hover:text-foreground"
                                aria-label={`Move ${section.title} down`}
                                disabled={
                                  idx === current.document.sections.length - 1
                                }
                                onClick={() => handleMoveSection(idx, idx + 1)}
                              >
                                <ArrowDown className="size-3.5" />
                              </Button>
                              <Button
                                type="button"
                                size="icon"
                                variant="ghost"
                                className="size-7 rounded-lg text-muted-foreground hover:text-foreground"
                                aria-label={
                                  section.visible === false
                                    ? `Show ${section.title}`
                                    : `Hide ${section.title}`
                                }
                                onClick={() =>
                                  handleToggleSectionVisible(section.id)
                                }
                              >
                                {section.visible === false ? (
                                  <EyeOff className="size-3.5" />
                                ) : (
                                  <Eye className="size-3.5" />
                                )}
                              </Button>
                              <Button
                                type="button"
                                size="icon"
                                variant="ghost"
                                className="size-7 rounded-lg text-muted-foreground hover:text-destructive"
                                aria-label={`Delete ${section.title}`}
                                onClick={() => handleDeleteSection(section.id)}
                              >
                                <Trash2 className="size-3.5" />
                              </Button>
                              <CollapsibleTrigger asChild>
                                <Button
                                  type="button"
                                  size="icon"
                                  variant="ghost"
                                  className="size-7 rounded-lg text-muted-foreground"
                                  aria-label={
                                    isOpen
                                      ? `Collapse ${section.title}`
                                      : `Expand ${section.title}`
                                  }
                                >
                                  <ChevronDown
                                    className={cn(
                                      "size-4 transition-transform duration-200",
                                      isOpen && "rotate-180",
                                    )}
                                  />
                                </Button>
                              </CollapsibleTrigger>
                            </div>
                          </div>

                          <CollapsibleContent>
                            <div className="border-t border-border/70 px-5 pt-4 pb-5">
                              <SectionEntriesForm
                                section={section}
                                onChangeSection={handleUpdateSection}
                              />
                            </div>
                          </CollapsibleContent>
                        </Collapsible>
                      </Card>
                    );
                  })}
                </div>

                {/* Add Section Control Bar */}
                <Card className="flex flex-wrap items-center gap-2.5 rounded-2xl border-dashed border-foreground/20 bg-white/75 p-3.5 shadow-none">
                  <NativeSelect
                    aria-label="Section type to add"
                    wrapperClassName="min-w-[180px] flex-1"
                    className="h-9 rounded-xl bg-white text-xs font-medium"
                    value={addSectionType}
                    onChange={(e) =>
                      setAddSectionType(e.target.value as CvSectionType)
                    }
                  >
                    {SECTION_TYPES.map((type) => (
                      <option key={type} value={type}>
                        {SECTION_LABELS[type]}
                      </option>
                    ))}
                  </NativeSelect>

                  <Button
                    type="button"
                    size="sm"
                    variant="default"
                    className="h-9 rounded-xl px-4"
                    onClick={handleAddSection}
                  >
                    <Plus className="size-4" />
                    Add section
                  </Button>
                </Card>
              </>
            )}

            {/* Floating Bottom Undo / Redo Pill */}
            <div className="sticky bottom-4 z-20 mx-auto mt-1 flex w-fit items-center gap-1 rounded-full border border-border/80 bg-white/95 p-1 shadow-md backdrop-blur-xs">
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    type="button"
                    size="icon"
                    variant="ghost"
                    className="size-8 rounded-full"
                    disabled={!canUndo}
                    aria-label="Undo"
                    onClick={handleUndo}
                  >
                    <Undo2 className="size-4" />
                  </Button>
                </TooltipTrigger>
                <TooltipContent side="top">Undo (Ctrl+Z)</TooltipContent>
              </Tooltip>

              <div className="h-4 w-px bg-border" aria-hidden="true" />

              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    type="button"
                    size="icon"
                    variant="ghost"
                    className="size-8 rounded-full"
                    disabled={!canRedo}
                    aria-label="Redo"
                    onClick={handleRedo}
                  >
                    <Redo2 className="size-4" />
                  </Button>
                </TooltipTrigger>
                <TooltipContent side="top">Redo (Ctrl+Shift+Z)</TooltipContent>
              </Tooltip>
            </div>
          </div>

          {/* Right Column: Sticky Live Paginated Preview */}
          <section className="flex flex-col overflow-hidden rounded-2xl border border-border/70 bg-muted/45 lg:sticky lg:top-4 lg:max-h-[calc(100vh-5.5rem)]">
            <div className="flex items-center justify-between border-b border-border/70 bg-white/85 px-4 py-2 text-xs backdrop-blur-xs">
              <span className="font-semibold text-foreground/80">
                Live Preview
              </span>
              <div className="flex items-center gap-1">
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
            </div>

            <div className="flex-1 overflow-auto p-4 sm:p-5">
              <CvPaginatedPreview
                document={current.document}
                templateId={current.templateId}
                styleOverrides={current.styleOverrides}
                scale={previewScale}
                finalPdfHref={pdfViewHref}
                onViewFinalPdf={
                  mode === "guest" ? () => setGuestPromptOpen(true) : undefined
                }
              />
            </div>
          </section>
        </div>
      </div>
    </TooltipProvider>
  );
}
