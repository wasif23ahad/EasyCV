"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  Check,
  Eye,
  EyeOff,
  FileDown,
  GitCompare,
  GripVertical,
  Palette,
  PenLine,
  Plus,
  Redo2,
  RefreshCw,
  Save,
  Trash2,
  Undo2,
  UserPlus,
} from "lucide-react";
import { CvPaginatedPreview } from "@/components/cv/cv-paginated-preview";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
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
  initialWarnings?: StoredValidationWarning[];
}

type SaveStatus =
  | "idle"
  | "dirty"
  | "saving"
  | "saved"
  | "conflict"
  | "error";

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
  const [selectedNavId, setSelectedNavId] = useState<string>("basics");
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
    setSelectedNavId(newSection.id);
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
    if (selectedNavId === sectionId) {
      setSelectedNavId("basics");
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

  const activeSection = current.document.sections.find(
    (s) => s.id === selectedNavId,
  );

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

  return (
    <div className="space-y-4">
      {/* Top Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border bg-card px-4 py-3 shadow-2xs">
        <div className="flex flex-wrap items-center gap-3">
          {mode === "version" ? (
            <Input
              aria-label="CV version title"
              value={current.title}
              onChange={(e) =>
                commitChange((prev) => ({ ...prev, title: e.target.value }))
              }
              className="h-8 w-64 font-semibold"
            />
          ) : (
            <div>
              <h1 className="text-base font-semibold">
                {mode === "master" ? "Master CV" : "EasyCV Guest Editor"}
              </h1>
              <p className="text-xs text-muted-foreground">
                {mode === "master"
                  ? "Single source of truth for all tailored versions and MCP."
                  : "Edits save locally in your browser. Create an account to sync & export PDF."}
              </p>
            </div>
          )}

          {origin === "ai" ? (
            <span
              data-testid="version-origin-ai-badge"
              className="rounded-full bg-indigo-100 px-2 py-0.5 text-xs font-medium text-indigo-800"
            >
              Tailored via MCP
              {policyVersion ? ` · Policy v${policyVersion}` : ""}
            </span>
          ) : null}
        </div>

        {/* Center Mode Tabs & Undo/Redo */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-md border bg-muted/40 p-0.5">
            <Button
              type="button"
              size="sm"
              variant={activeTab === "content" ? "default" : "ghost"}
              className="h-7 px-2.5 text-xs"
              onClick={() => setActiveTab("content")}
            >
              <PenLine className="mr-1.5 h-3.5 w-3.5" />
              Content
            </Button>
            <Button
              type="button"
              size="sm"
              variant={activeTab === "design" ? "default" : "ghost"}
              className="h-7 px-2.5 text-xs"
              onClick={() => setActiveTab("design")}
            >
              <Palette className="mr-1.5 h-3.5 w-3.5" />
              Design
            </Button>
            {mode === "version" && masterDocument ? (
              <Button
                type="button"
                size="sm"
                variant={activeTab === "diff" ? "default" : "ghost"}
                className="h-7 px-2.5 text-xs"
                onClick={() => setActiveTab("diff")}
              >
                <GitCompare className="mr-1.5 h-3.5 w-3.5" />
                Diff vs Master
              </Button>
            ) : null}
          </div>

          <div className="flex items-center gap-1 border-l pl-2">
            <Button
              type="button"
              size="icon"
              variant="outline"
              className="h-8 w-8"
              disabled={!canUndo}
              aria-label="Undo"
              title="Undo (Ctrl+Z)"
              onClick={handleUndo}
            >
              <Undo2 className="h-3.5 w-3.5" />
            </Button>
            <Button
              type="button"
              size="icon"
              variant="outline"
              className="h-8 w-8"
              disabled={!canRedo}
              aria-label="Redo"
              title="Redo (Ctrl+Shift+Z)"
              onClick={handleRedo}
            >
              <Redo2 className="h-3.5 w-3.5" />
            </Button>
          </div>
        </div>

        {/* Save Status & PDF Action */}
        <div className="flex flex-wrap items-center gap-2">
          <span
            data-testid="editor-save-status"
            className="text-xs text-muted-foreground"
          >
            {saveStatus === "saving" ? (
              "Saving..."
            ) : saveStatus === "saved" ? (
              <span className="inline-flex items-center gap-1 text-emerald-700">
                <Check className="h-3.5 w-3.5" />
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
                disabled={saveStatus === "saving"}
                onClick={() => void persistNow(current, false)}
              >
                <Save className="mr-1.5 h-3.5 w-3.5" />
                Save
              </Button>
              {pdfDownloadHref ? (
                <Button size="sm" asChild>
                  <a href={pdfDownloadHref}>
                    <FileDown className="mr-1.5 h-3.5 w-3.5" />
                    Download PDF
                  </a>
                </Button>
              ) : null}
            </>
          ) : (
            <Button
              type="button"
              size="sm"
              onClick={() => {
                saveGuestDraft({
                  document: current.document,
                  templateId: current.templateId,
                  styleOverrides: current.styleOverrides,
                });
                setGuestPromptOpen(true);
              }}
            >
              <UserPlus className="mr-1.5 h-3.5 w-3.5" />
              Save &amp; Export PDF
            </Button>
          )}
        </div>
      </div>

      {/* Guest Sign-up Prompt Banner */}
      {guestPromptOpen && mode === "guest" ? (
        <div
          data-testid="guest-signup-prompt"
          className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-primary/40 bg-primary/5 px-4 py-3 text-sm"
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
            <Button size="sm" asChild>
              <Link href="/sign-up?from=guest">
                Create account &amp; keep draft
              </Link>
            </Button>
            <Button size="sm" variant="outline" asChild>
              <Link href="/sign-in?from=guest">Sign in</Link>
            </Button>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={() => setGuestPromptOpen(false)}
            >
              Dismiss
            </Button>
          </div>
        </div>
      ) : null}

      {/* Optimistic Concurrency Conflict Banner */}
      {conflictState ? (
        <div
          role="alert"
          data-testid="revision-conflict-banner"
          className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-amber-400 bg-amber-50 px-4 py-3 text-sm text-amber-950"
        >
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 shrink-0 text-amber-700" />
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
                <RefreshCw className="mr-1.5 h-3.5 w-3.5" />
                Reload latest
              </Button>
            ) : null}
            <Button
              type="button"
              size="sm"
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
          className="rounded-md border border-destructive/40 bg-destructive/10 px-4 py-2 text-xs text-destructive"
        >
          {saveError}
        </div>
      ) : null}

      {/* Persisted Policy Warnings Banner (versions) */}
      {warnings.length > 0 ? (
        <div className="rounded-lg border border-amber-300 bg-amber-50/70 px-4 py-3 text-xs text-amber-950">
          <div className="flex items-center gap-2 font-semibold">
            <AlertTriangle className="h-3.5 w-3.5 text-amber-700" />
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

      {/* Three-Pane Desktop Workspace */}
      <div className="grid gap-4 lg:grid-cols-[240px_minmax(0,1fr)_minmax(380px,1.15fr)]">
        {/* Pane 1: Section Navigator */}
        <aside className="flex flex-col gap-3 rounded-lg border bg-card p-3">
          <div className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Sections
          </div>

          <button
            type="button"
            onClick={() => {
              setSelectedNavId("basics");
              setActiveTab("content");
            }}
            className={`flex items-center justify-between rounded-md px-2.5 py-2 text-left text-sm transition-colors ${
              selectedNavId === "basics" && activeTab === "content"
                ? "bg-primary text-primary-foreground font-medium"
                : "hover:bg-muted"
            }`}
          >
            <span>Contact &amp; Basics</span>
          </button>

          <div className="space-y-1.5" data-testid="section-nav-list">
            {current.document.sections.map((section, idx) => {
              const isSelected =
                selectedNavId === section.id && activeTab === "content";
              return (
                <div
                  key={section.id}
                  data-nav-section-id={section.id}
                  draggable
                  onDragStart={() => setSectionDragIndex(idx)}
                  onDragOver={(ev) => ev.preventDefault()}
                  onDrop={() => {
                    if (sectionDragIndex !== null && sectionDragIndex !== idx) {
                      handleMoveSection(sectionDragIndex, idx);
                    }
                    setSectionDragIndex(null);
                  }}
                  onDragEnd={() => setSectionDragIndex(null)}
                  className={`flex items-center gap-1 rounded-md border px-1.5 py-1.5 text-xs transition-colors ${
                    isSelected
                      ? "border-primary bg-primary/10 font-medium"
                      : "border-transparent hover:bg-muted/60"
                  } ${section.visible === false ? "opacity-55" : ""}`}
                >
                  <GripVertical
                    className="h-3.5 w-3.5 shrink-0 cursor-grab text-slate-400"
                    aria-hidden="true"
                  />
                  <button
                    type="button"
                    className="min-w-0 flex-1 truncate text-left"
                    onClick={() => {
                      setSelectedNavId(section.id);
                      setActiveTab("content");
                    }}
                  >
                    {section.title}
                    <span className="ml-1 text-[10px] text-muted-foreground">
                      ({section.entries.length})
                    </span>
                  </button>
                  <button
                    type="button"
                    aria-label={`Move ${section.title} up`}
                    disabled={idx === 0}
                    onClick={() => handleMoveSection(idx, idx - 1)}
                    className="rounded p-0.5 hover:bg-muted disabled:opacity-30"
                  >
                    <ArrowUp className="h-3 w-3" />
                  </button>
                  <button
                    type="button"
                    aria-label={`Move ${section.title} down`}
                    disabled={idx === current.document.sections.length - 1}
                    onClick={() => handleMoveSection(idx, idx + 1)}
                    className="rounded p-0.5 hover:bg-muted disabled:opacity-30"
                  >
                    <ArrowDown className="h-3 w-3" />
                  </button>
                  <button
                    type="button"
                    aria-label={
                      section.visible === false
                        ? `Show ${section.title}`
                        : `Hide ${section.title}`
                    }
                    onClick={() => handleToggleSectionVisible(section.id)}
                    className="rounded p-0.5 hover:bg-muted"
                  >
                    {section.visible === false ? (
                      <EyeOff className="h-3 w-3" />
                    ) : (
                      <Eye className="h-3 w-3" />
                    )}
                  </button>
                  <button
                    type="button"
                    aria-label={`Delete ${section.title}`}
                    onClick={() => handleDeleteSection(section.id)}
                    className="rounded p-0.5 text-muted-foreground hover:bg-muted hover:text-destructive"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </div>
              );
            })}
          </div>

          <div className="mt-auto space-y-2 border-t pt-3">
            <select
              aria-label="Section type to add"
              className="flex h-8 w-full rounded-md border border-input bg-transparent px-2 text-xs"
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
            </select>
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="w-full"
              onClick={handleAddSection}
            >
              <Plus className="mr-1.5 h-3.5 w-3.5" />
              Add section
            </Button>
          </div>
        </aside>

        {/* Pane 2: Active Editor / Design / Diff */}
        <section className="max-h-[calc(100vh-14rem)] overflow-y-auto rounded-lg border bg-card p-4">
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
            />
          ) : activeTab === "diff" && masterDocument ? (
            <DiffPanel
              masterDocument={masterDocument}
              versionDocument={current.document}
              onRestoreEntry={handleRestoreOmittedEntry}
            />
          ) : selectedNavId === "basics" || !activeSection ? (
            <BasicsForm
              basics={current.document.basics}
              onChange={(basics) =>
                commitChange((prev) => ({
                  ...prev,
                  document: { ...prev.document, basics },
                }))
              }
            />
          ) : (
            <SectionEntriesForm
              section={activeSection}
              onChangeSection={handleUpdateSection}
            />
          )}
        </section>

        {/* Pane 3: Live Paginated Preview */}
        <section className="flex max-h-[calc(100vh-14rem)] flex-col overflow-hidden rounded-lg border bg-slate-100/90">
          <div className="flex items-center justify-between border-b bg-white px-3 py-2 text-xs">
            <span className="font-medium text-slate-700">Live Preview</span>
            <div className="flex items-center gap-1">
              {[0.55, 0.68, 0.82, 1].map((z) => (
                <button
                  key={z}
                  type="button"
                  onClick={() => setPreviewScale(z)}
                  className={`rounded px-1.5 py-0.5 text-[11px] ${
                    previewScale === z
                      ? "bg-slate-900 text-white"
                      : "text-slate-600 hover:bg-slate-100"
                  }`}
                >
                  {Math.round(z * 100)}%
                </button>
              ))}
            </div>
          </div>

          <div className="flex-1 overflow-auto p-4">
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
  );
}
