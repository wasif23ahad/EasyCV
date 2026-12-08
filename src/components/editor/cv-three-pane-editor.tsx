"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Award,
  BadgeCheck,
  BookOpen,
  Briefcase,
  Check,
  CheckCircle2,
  ChevronDown,
  Copy,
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
  Library,
  Mail,
  MapPin,
  Palette,
  PenLine,
  Phone,
  Plus,
  Redo2,
  RefreshCw,
  Save,
  Scissors,
  ShieldCheck,
  Sparkles,
  Trash2,
  Undo2,
  UserPlus,
  UserRound,
  Wrench,
} from "lucide-react";
import { CvPaginatedPreview } from "@/components/cv/cv-paginated-preview";
import { StudioNavTrigger } from "@/components/shell/app-shell";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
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
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  SECTION_TYPES,
  SKILLS_DISPLAY_STYLES,
  type CvDocument,
  type CvEntry,
  type CvSection,
  type CvSectionType,
  type CvStyleOverrides,
  type SkillsDisplayStyle,
} from "@/lib/cv/schema";
import {
  SECTION_LABELS,
  canSortSectionByDate,
  createClientEntityId,
  createCustomTitledSection,
  createDefaultEntry,
  createHistoryState,
  createStarterCvDocument,
  duplicateCvEntry,
  getEntryDisplaySummary,
  pushHistory,
  redoHistory,
  reorderItems,
  sortSectionEntriesByDate,
  undoHistory,
} from "@/lib/cv/editor-helpers";
import type { CvOmittedMasterEntry } from "@/lib/cv/diff";
import { scoreCv } from "@/lib/cv/score";
import { DEFAULT_TEMPLATE_ID } from "@/lib/cv/templates";
import { loadGuestDraft, saveGuestDraft } from "@/lib/editor/guest-draft";
import { useDraftNavigation } from "@/lib/editor/use-draft-navigation";
import { cn } from "@/lib/utils";
import { AddContentDialog } from "./add-content-dialog";
import { DesignPanel } from "./design-panel";
import { DiffPanel } from "./diff-panel";
import { EntryEditorView } from "./entry-editor-view";
import { PickFromMasterDialog } from "./pick-from-master-dialog";
import { BasicsForm } from "./section-forms";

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

export interface SwitcherVersionItem {
  id: string;
  title: string;
  templateId: string;
}

export interface CvThreePaneEditorProps {
  mode: "guest" | "master" | "version";
  versionId?: string;
  initialTitle?: string;
  initialDocument?: CvDocument;
  initialTemplateId?: string;
  /** When explicitly passed via query param (e.g. /try?template=...), overrides stored guest templateId on mount. */
  overrideTemplateId?: string;
  overrideStyleOverrides?: CvStyleOverrides;
  initialStyleOverrides?: CvStyleOverrides;
  initialRevision?: number;
  masterDocument?: CvDocument;
  origin?: string;
  policyVersion?: string | null;
  targetJobTitle?: string | null;
  targetCompany?: string | null;
  initialWarnings?: StoredValidationWarning[];
  allVersions?: readonly SwitcherVersionItem[];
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
  overrideTemplateId,
  overrideStyleOverrides,
  initialStyleOverrides,
  initialRevision = 0,
  masterDocument,
  origin,
  policyVersion,
  targetJobTitle,
  targetCompany,
  initialWarnings = [],
  allVersions = [],
}: CvThreePaneEditorProps) {
  const router = useRouter();
  const [history, setHistory] = useState(() =>
    createHistoryState<EditorSnapshot>({
      title: initialTitle,
      document: initialDocument ?? createStarterCvDocument(),
      templateId: initialTemplateId,
      styleOverrides: initialStyleOverrides,
    }),
  );

  const [activeTab, setActiveTab] = useState<
    "content" | "design" | "diff" | "preview"
  >("content");
  const [basicsExpanded, setBasicsExpanded] = useState<boolean>(true);
  const [expandedSectionId, setExpandedSectionId] = useState<string | null>(
    null,
  );
  const [editingEntry, setEditingEntry] = useState<{
    sectionId: string;
    entryId: string;
  } | null>(null);
  const [addContentOpen, setAddContentOpen] = useState(false);
  const [masterPickerSectionType, setMasterPickerSectionType] = useState<
    CvSectionType | null | undefined
  >(undefined);

  const [previewScale, setPreviewScale] = useState<number>(0.68);

  useEffect(() => {
    if (typeof window !== "undefined" && window.innerWidth < 640) {
      setPreviewScale(0.42);
    }
  }, []);
  const [sectionDragIndex, setSectionDragIndex] = useState<number | null>(null);
  const [entryDrag, setEntryDrag] = useState<{
    sectionId: string;
    index: number;
  } | null>(null);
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
    serverTemplateId?: string;
    serverStyleOverrides?: CvStyleOverrides;
  } | null>(null);
  const [warnings, setWarnings] =
    useState<StoredValidationWarning[]>(initialWarnings);
  const [guestPromptOpen, setGuestPromptOpen] = useState(false);

  const hydratedGuestRef = useRef(false);
  const changeSeqRef = useRef(0);
  const savedSeqRef = useRef(0);
  const inFlightPromiseRef = useRef<Promise<boolean> | null>(null);
  const revisionRef = useRef(initialRevision);
  const latestSnapshotRef = useRef<EditorSnapshot>(history.present);
  const autosaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const current = history.present;
  latestSnapshotRef.current = current;
  const canUndo = history.past.length > 0;
  const canRedo = history.future.length > 0;

  const atsScore = useMemo(
    () => scoreCv(current.document, { templateId: current.templateId }),
    [current.document, current.templateId],
  );

  // Hydrate guest draft from localStorage once on mount
  useEffect(() => {
    if (mode !== "guest" || hydratedGuestRef.current) return;
    hydratedGuestRef.current = true;
    const stored = loadGuestDraft();
    if (stored) {
      const nextTemplateId = overrideTemplateId ?? stored.templateId;
      setHistory(
        createHistoryState({
          title: "Guest Draft",
          document: stored.document,
          templateId: nextTemplateId,
          styleOverrides: { ...stored.styleOverrides, ...overrideStyleOverrides },
        }),
      );
      let storageOk = true;
      if (overrideStyleOverrides || (overrideTemplateId && overrideTemplateId !== stored.templateId)) {
        storageOk = saveGuestDraft({
          document: stored.document,
          templateId: nextTemplateId,
          styleOverrides: { ...stored.styleOverrides, ...overrideStyleOverrides },
        }).success;
      }
      setSaveStatus(storageOk ? "saved" : "error");
      if (!storageOk) {
        changeSeqRef.current += 1;
        setSaveError("Browser storage is unavailable. Keep this page open to preserve your draft.");
      }
    } else {
      const stored = saveGuestDraft({
        document: history.present.document,
        templateId: overrideTemplateId ?? history.present.templateId,
        styleOverrides: history.present.styleOverrides,
      });
      if (!stored.success) {
        changeSeqRef.current += 1;
        setSaveStatus("error");
        setSaveError("Browser storage is unavailable. Keep this page open to preserve your draft.");
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, overrideTemplateId]);

  function clearGuestDesignRequest() {
    if (mode !== "guest") return;
    // A gallery link supplies the starting design. Once the user customizes
    // it, reloading must respect the saved draft instead of that old request.
    const url = new URL(window.location.href);
    if (!url.searchParams.has("template") && !url.searchParams.has("market")) return;
    url.searchParams.delete("template");
    url.searchParams.delete("market");
    window.history.replaceState(window.history.state, "", `${url.pathname}${url.search}${url.hash}`);
  }

  const commitChange = useCallback(
    (updater: (prev: EditorSnapshot) => EditorSnapshot) => {
      setHistory((prev) => {
        const next = updater(prev.present);
        latestSnapshotRef.current = next;
        return pushHistory(prev, next, 60);
      });
      changeSeqRef.current += 1;
      setSaveStatus("dirty");
      setSaveError(null);
    },
    [],
  );

  const handleUndo = useCallback(() => {
    setHistory((prev) => {
      if (prev.past.length === 0) return prev;
      const undone = undoHistory(prev);
      latestSnapshotRef.current = undone.present;
      changeSeqRef.current += 1;
      setSaveStatus("dirty");
      return undone;
    });
  }, []);

  const handleRedo = useCallback(() => {
    setHistory((prev) => {
      if (prev.future.length === 0) return prev;
      const redone = redoHistory(prev);
      latestSnapshotRef.current = redone.present;
      changeSeqRef.current += 1;
      setSaveStatus("dirty");
      return redone;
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
    async (
      snapshotOverride?: EditorSnapshot,
      forceOverwrite = false,
      options?: { notify?: boolean },
    ): Promise<boolean> => {
      if (autosaveTimerRef.current) {
        clearTimeout(autosaveTimerRef.current);
        autosaveTimerRef.current = null;
      }

      const snapshot = snapshotOverride ?? latestSnapshotRef.current;

      if (mode === "guest") {
        const stored = saveGuestDraft({
          document: snapshot.document,
          templateId: snapshot.templateId,
          styleOverrides: snapshot.styleOverrides,
        });
        if (!stored.success) {
          setSaveStatus("error");
          setSaveError("Browser storage is unavailable. Keep this page open to preserve your draft.");
          return false;
        }
        savedSeqRef.current = changeSeqRef.current;
        setSaveStatus("saved");
        return true;
      }

      if (inFlightPromiseRef.current && !forceOverwrite) {
        if (!(await inFlightPromiseRef.current)) return false;
        if (changeSeqRef.current <= savedSeqRef.current) {
          return true;
        }
        return persistNow(latestSnapshotRef.current, false, options);
      }

      const targetSeq = changeSeqRef.current;
      setSaveStatus("saving");
      setSaveError(null);

      const runSave = async (): Promise<boolean> => {
        try {
          if (mode === "master") {
            const response = await fetch("/api/v1/master-cv", {
              method: "PUT",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                document: snapshot.document,
                templateId: snapshot.templateId,
                styleOverrides: snapshot.styleOverrides ?? null,
                mode: "replace",
                expectedRevision: revisionRef.current,
              }),
            });

            if (response.status === 409) {
              const data = (await response.json()) as {
                currentRevision: number;
                document?: CvDocument;
                templateId?: string;
                styleOverrides?: CvStyleOverrides | null;
              };
              setConflictState({
                currentRevision: data.currentRevision,
                serverDocument: data.document ?? null,
                serverTemplateId: data.templateId,
                serverStyleOverrides: data.styleOverrides ?? undefined,
              });
              setSaveStatus("conflict");
              return false;
            }

            if (!response.ok) {
              const data = (await response.json().catch(() => ({}))) as {
                error?: string;
              };
              const msg = data.error ?? "Failed to save Master CV.";
              setSaveError(msg);
              setSaveStatus("error");
              if (options?.notify) toast.error(msg);
              return false;
            }

            const data = (await response.json()) as { revision: number };
            revisionRef.current = data.revision;
            setRevision(data.revision);
            setConflictState(null);
            savedSeqRef.current = Math.max(savedSeqRef.current, targetSeq);
            if (changeSeqRef.current === savedSeqRef.current) {
              setSaveStatus("saved");
              if (options?.notify) toast.success("Master CV saved");
            } else {
              setSaveStatus("dirty");
            }
            return true;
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
                  expectedRevision: revisionRef.current,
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
              return false;
            }

            if (!response.ok) {
              const data = (await response.json().catch(() => ({}))) as {
                error?: string;
              };
              const msg = data.error ?? "Failed to save CV version.";
              setSaveError(msg);
              setSaveStatus("error");
              if (options?.notify) toast.error(msg);
              return false;
            }

            const data = (await response.json()) as {
              revision: number;
              validationWarnings?: StoredValidationWarning[];
            };
            revisionRef.current = data.revision;
            setRevision(data.revision);
            if (Array.isArray(data.validationWarnings)) {
              setWarnings(data.validationWarnings);
            }
            setConflictState(null);
            savedSeqRef.current = Math.max(savedSeqRef.current, targetSeq);
            if (changeSeqRef.current === savedSeqRef.current) {
              setSaveStatus("saved");
              if (options?.notify) toast.success("CV version saved");
            } else {
              setSaveStatus("dirty");
            }
            return true;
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
    [mode, versionId],
  );

  useDraftNavigation(
    () => changeSeqRef.current > savedSeqRef.current || Boolean(inFlightPromiseRef.current),
    () => persistNow(latestSnapshotRef.current, false),
  );

  // Debounced autosave effect
  useEffect(() => {
    if (changeSeqRef.current <= savedSeqRef.current) return;
    if (saveStatus === "conflict" || saveStatus === "saving" || saveStatus === "error") return;
    if (inFlightPromiseRef.current) return;

    if (autosaveTimerRef.current) {
      clearTimeout(autosaveTimerRef.current);
    }

    const delayMs = mode === "guest" ? 250 : 700;
    autosaveTimerRef.current = setTimeout(() => {
      void persistNow(latestSnapshotRef.current, false);
    }, delayMs);

    return () => {
      if (autosaveTimerRef.current) {
        clearTimeout(autosaveTimerRef.current);
        autosaveTimerRef.current = null;
      }
    };
  }, [current, mode, persistNow, saveStatus]);

  // Warn before closing tab if unsaved changes exist on persisted docs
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
  }, [mode]);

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
      if (mode === "guest") return;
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
    [mode, persistNow],
  );

  function handleAddSection(
    type: CvSectionType = addSectionType,
    customTitle?: string,
  ) {
    const newSection = createCustomTitledSection(type, customTitle);
    commitChange((prev) => ({
      ...prev,
      document: {
        ...prev.document,
        sections: [...prev.document.sections, newSection],
      },
    }));
    setEditingEntry(null);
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

  function handleTogglePageBreak(sectionId: string) {
    commitChange((prev) => ({
      ...prev,
      document: {
        ...prev.document,
        sections: prev.document.sections.map((s) =>
          s.id === sectionId
            ? { ...s, pageBreakBefore: !s.pageBreakBefore }
            : s,
        ),
      },
    }));
  }

  function handleDeleteSection(sectionId: string) {
    const target = current.document.sections.find((s) => s.id === sectionId);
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
    if (editingEntry?.sectionId === sectionId) {
      setEditingEntry(null);
    }
    toast(`Removed "${target?.title ?? "section"}"`, {
      action: { label: "Undo", onClick: handleUndo },
    });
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

  function handleAddEntryToSection(section: CvSection) {
    const fresh = createDefaultEntry(section.type);
    const updated = {
      ...section,
      entries: [...section.entries, fresh],
    } as CvSection;
    handleUpdateSection(updated);
    setExpandedSectionId(section.id);
    setEditingEntry({ sectionId: section.id, entryId: fresh.id });
  }

  function handlePatchEntry(
    sectionId: string,
    entryId: string,
    patch: Record<string, unknown>,
  ) {
    commitChange((prev) => ({
      ...prev,
      document: {
        ...prev.document,
        sections: prev.document.sections.map((sec) => {
          if (sec.id !== sectionId) return sec;
          return {
            ...sec,
            entries: sec.entries.map((entry) =>
              entry.id === entryId ? ({ ...entry, ...patch } as CvEntry) : entry,
            ),
          } as CvSection;
        }),
      },
    }));
  }

  function handleDuplicateEntry(section: CvSection, entry: CvEntry) {
    const copy = duplicateCvEntry(section.type, entry);
    const idx = section.entries.findIndex((e) => e.id === entry.id);
    const nextEntries = [...section.entries];
    nextEntries.splice(idx >= 0 ? idx + 1 : nextEntries.length, 0, copy);
    handleUpdateSection({ ...section, entries: nextEntries } as CvSection);
    setEditingEntry({ sectionId: section.id, entryId: copy.id });
  }

  function handleDeleteEntry(section: CvSection, entryId: string) {
    const target = section.entries.find((e) => e.id === entryId);
    const label = target
      ? getEntryDisplaySummary(section.type, target).title
      : "entry";
    handleUpdateSection({
      ...section,
      entries: section.entries.filter((e) => e.id !== entryId),
    } as CvSection);
    if (editingEntry?.entryId === entryId) {
      setEditingEntry(null);
    }
    toast(`Removed "${label}"`, {
      action: { label: "Undo", onClick: handleUndo },
    });
  }

  function handleMoveEntryInSection(
    section: CvSection,
    fromIndex: number,
    toIndex: number,
  ) {
    handleUpdateSection({
      ...section,
      entries: reorderItems<CvEntry>(section.entries, fromIndex, toIndex),
    } as CvSection);
  }

  function handleIncludeEntryFromMaster(payload: {
    sectionType: CvSectionType;
    sectionTitle: string;
    entry: CvEntry;
  }) {
    const cloned = structuredClone(payload.entry);
    cloned.id = createClientEntityId(payload.sectionType.slice(0, 3));
    cloned.sourceEntryId = payload.entry.id;
    cloned.hidden = false;

    commitChange((prev) => {
      const existingIndex = prev.document.sections.findIndex(
        (s) => s.type === payload.sectionType,
      );
      if (existingIndex === -1) {
        const created = createCustomTitledSection(
          payload.sectionType,
          payload.sectionTitle,
        );
        const withEntry = {
          ...created,
          entries: [cloned],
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
                  entries: [...sec.entries, cloned],
                } as CvSection)
              : sec,
          ),
        },
      };
    });
  }

  function handleRestoreOmittedEntry(omitted: CvOmittedMasterEntry) {
    handleIncludeEntryFromMaster({
      sectionType: omitted.sectionType,
      sectionTitle: omitted.sectionTitle,
      entry: omitted.entry,
    });
  }

  const focusedSection = editingEntry
    ? current.document.sections.find((s) => s.id === editingEntry.sectionId)
    : undefined;
  const focusedEntry =
    focusedSection && editingEntry
      ? focusedSection.entries.find((e) => e.id === editingEntry.entryId)
      : undefined;

  const pdfViewHref =
    mode === "version" && versionId
      ? `/api/versions/${encodeURIComponent(versionId)}/pdf`
      : mode === "master"
        ? `/api/v1/master-cv/pdf`
        : undefined;

  const pdfDownloadHref =
    mode === "version" && versionId
      ? `/api/versions/${encodeURIComponent(versionId)}/pdf?download=1`
      : mode === "master"
        ? `/api/v1/master-cv/pdf?download=1`
        : undefined;

  const targetSummary =
    targetJobTitle && targetCompany
      ? `${targetJobTitle} @ ${targetCompany}`
      : targetCompany || targetJobTitle || null;

  return (
    <TooltipProvider delayDuration={150}>
      <div className="space-y-4">
        {/* Floating Rounded Studio Top Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-border/80 bg-white px-2.5 py-2 shadow-xs sm:gap-3 sm:px-3 sm:py-2.5">
          {/* Left Navigation & Mode Switcher */}
          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
            {mode !== "guest" ? <StudioNavTrigger /> : null}

            <Button
              variant="outline"
              size="sm"
              className="h-8 rounded-xl border-border/80 bg-white px-2.5 text-xs font-medium hover:bg-muted/60 sm:h-9 sm:px-3"
              asChild
            >
              <Link
                href={mode === "guest" ? "/" : "/dashboard"}
                onClick={(e) =>
                  void flushBeforeNavigate(
                    e,
                    mode === "guest" ? "/" : "/dashboard",
                  )
                }
              >
                <LayoutGrid className="size-3.5 text-muted-foreground" />
                <span className="hidden sm:inline">
                  {mode === "guest" ? "Home" : "Dashboard"}
                </span>
              </Link>
            </Button>

            <div className="flex flex-wrap items-center gap-0.5 sm:ml-1 sm:gap-1">
              <Button
                type="button"
                size="sm"
                variant="ghost"
                className={cn(
                  "h-8 rounded-xl px-2.5 text-xs font-medium transition-all sm:h-9 sm:px-3.5",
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
                  "h-8 rounded-xl px-2.5 text-xs font-medium transition-all sm:h-9 sm:px-3.5",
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
                  "h-8 rounded-xl px-2.5 text-xs font-medium transition-all lg:hidden",
                  activeTab === "preview"
                    ? "bg-[var(--studio-accent-soft)] font-semibold text-[var(--studio-accent)] ring-1 ring-[var(--studio-accent)]/25 hover:bg-[var(--studio-accent-soft)] hover:text-[var(--studio-accent)]"
                    : "text-foreground/80 hover:bg-muted/70",
                )}
                onClick={() => setActiveTab("preview")}
              >
                <Eye className="size-3.5" />
                Preview
              </Button>

              {mode === "version" && masterDocument ? (
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  className={cn(
                    "h-8 rounded-xl px-2.5 text-xs font-medium transition-all sm:h-9 sm:px-3.5",
                    activeTab === "diff"
                      ? "bg-[var(--studio-accent-soft)] font-semibold text-[var(--studio-accent)] ring-1 ring-[var(--studio-accent)]/25 hover:bg-[var(--studio-accent-soft)] hover:text-[var(--studio-accent)]"
                      : "text-foreground/80 hover:bg-muted/70",
                  )}
                  onClick={() => setActiveTab("diff")}
                >
                  <GitCompare className="size-3.5" />
                  <span className="hidden sm:inline">Diff vs Master</span>
                  <span className="sm:hidden">Diff</span>
                </Button>
              ) : null}
            </div>
          </div>

          {/* Right Document Switcher / Title, Undo/Redo, Status & Primary CTA */}
          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
            {/* Compact Top-Bar Undo / Redo */}
            <div className="inline-flex items-center rounded-xl border border-border/80 bg-white p-0.5 shadow-2xs">
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    type="button"
                    size="icon"
                    variant="ghost"
                    className="size-7 rounded-lg sm:size-8"
                    disabled={!canUndo}
                    aria-label="Undo"
                    onClick={handleUndo}
                  >
                    <Undo2 className="size-3.5" />
                  </Button>
                </TooltipTrigger>
                <TooltipContent side="bottom">Undo (Ctrl+Z)</TooltipContent>
              </Tooltip>

              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    type="button"
                    size="icon"
                    variant="ghost"
                    className="size-7 rounded-lg sm:size-8"
                    disabled={!canRedo}
                    aria-label="Redo"
                    onClick={handleRedo}
                  >
                    <Redo2 className="size-3.5" />
                  </Button>
                </TooltipTrigger>
                <TooltipContent side="bottom">
                  Redo (Ctrl+Shift+Z)
                </TooltipContent>
              </Tooltip>
            </div>
            {mode === "version" ? (
              <div className="flex items-center gap-1">
                <Input
                  aria-label="CV version title"
                  title={current.title}
                  value={current.title}
                  onChange={(e) =>
                    commitChange((prev) => ({ ...prev, title: e.target.value }))
                  }
                  className="h-9 w-52 rounded-xl border-border/80 bg-muted/40 text-xs font-semibold sm:w-64 lg:w-72"
                />
                {allVersions.length > 0 ? (
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button
                        type="button"
                        size="icon"
                        variant="outline"
                        className="size-9 rounded-xl"
                        aria-label="Switch resume"
                        title="Switch resume"
                      >
                        <ChevronDown className="size-3.5" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" className="w-60 rounded-xl">
                      <DropdownMenuLabel className="text-xs text-muted-foreground">
                        Switch Document
                      </DropdownMenuLabel>
                      <DropdownMenuItem asChild>
                        <Link
                          href="/master-cv"
                          onClick={(e) =>
                            void flushBeforeNavigate(e, "/master-cv")
                          }
                        >
                          <FileText className="mr-2 size-3.5" />
                          Master CV
                        </Link>
                      </DropdownMenuItem>
                      <DropdownMenuSeparator />
                      {allVersions.map((ver) => (
                        <DropdownMenuItem key={ver.id} asChild>
                          <Link
                            href={`/versions/${ver.id}`}
                            onClick={(e) =>
                              void flushBeforeNavigate(
                                e,
                                `/versions/${ver.id}`,
                              )
                            }
                            className={cn(
                              ver.id === versionId && "font-semibold",
                            )}
                          >
                            <span className="truncate">{ver.title}</span>
                          </Link>
                        </DropdownMenuItem>
                      ))}
                    </DropdownMenuContent>
                  </DropdownMenu>
                ) : null}
              </div>
            ) : mode === "master" && allVersions.length > 0 ? (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="h-9 rounded-xl bg-muted/50 px-3 text-xs font-semibold"
                  >
                    <span>Master CV</span>
                    <ChevronDown className="size-3.5 text-muted-foreground" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-60 rounded-xl">
                  <DropdownMenuLabel className="text-xs text-muted-foreground">
                    Switch to Tailored Version
                  </DropdownMenuLabel>
                  {allVersions.map((ver) => (
                    <DropdownMenuItem key={ver.id} asChild>
                      <Link
                        href={`/versions/${ver.id}`}
                        onClick={(e) =>
                          void flushBeforeNavigate(e, `/versions/${ver.id}`)
                        }
                      >
                        <span className="truncate">{ver.title}</span>
                      </Link>
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuContent>
              </DropdownMenu>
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
                <Sparkles className="size-3" />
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
                  onClick={() => void persistNow(current, false, { notify: true })}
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
                ) : null}
              </>
            ) : (
              <Button
                type="button"
                size="sm"
                className="h-9 rounded-xl px-4 font-semibold shadow-xs"
                onClick={() => {
                  void persistNow(current).then((saved) => { if (saved) setGuestPromptOpen(true); });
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
                    const reloaded: EditorSnapshot = {
                      ...current,
                      document: conflictState.serverDocument!,
                      ...(conflictState.serverTemplateId
                        ? { templateId: conflictState.serverTemplateId }
                        : {}),
                      ...(conflictState.serverStyleOverrides !== undefined
                        ? { styleOverrides: conflictState.serverStyleOverrides }
                        : {}),
                    };
                    latestSnapshotRef.current = reloaded;
                    setHistory(createHistoryState(reloaded));
                    revisionRef.current = conflictState.currentRevision;
                    setRevision(conflictState.currentRevision);
                    setConflictState(null);
                    savedSeqRef.current = changeSeqRef.current;
                    setSaveStatus("saved");
                    toast.info("Reloaded latest saved copy");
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
                  revisionRef.current = conflictState.currentRevision;
                  setRevision(conflictState.currentRevision);
                  setConflictState(null);
                  void persistNow(current, true, { notify: true });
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
          {/* Left Column: Content Cards / Focused Entry Editor / Customize Studio / Diff */}
          <div
            className={cn(
              "relative flex min-w-0 flex-col gap-3.5 pb-6",
              activeTab === "preview" && "hidden lg:flex",
            )}
          >
            {activeTab === "design" ? (
              <DesignPanel
                templateId={current.templateId}
                styleOverrides={current.styleOverrides}
                onChangeTemplate={(templateId) => {
                  clearGuestDesignRequest();
                  commitChange((prev) => ({ ...prev, templateId }));
                }}
                onChangeStyle={(styleOverrides) => {
                  clearGuestDesignRequest();
                  commitChange((prev) => ({ ...prev, styleOverrides }));
                }}
                sections={current.document.sections}
                onMoveSection={handleMoveSection}
                onToggleSectionVisible={handleToggleSectionVisible}
                onTogglePageBreak={handleTogglePageBreak}
                hasPhoto={Boolean(current.document.basics.photoUrl)}
              />
            ) : activeTab === "diff" && masterDocument ? (
              <Card className="rounded-2xl border-border/80 bg-white p-5 shadow-xs">
                <DiffPanel
                  masterDocument={masterDocument}
                  versionDocument={current.document}
                  onRestoreEntry={handleRestoreOmittedEntry}
                />
              </Card>
            ) : focusedSection && focusedEntry ? (
              <EntryEditorView
                section={focusedSection}
                entry={focusedEntry}
                onPatchEntry={(patch) =>
                  handlePatchEntry(focusedSection.id, focusedEntry.id, patch)
                }
                onDuplicate={() =>
                  handleDuplicateEntry(focusedSection, focusedEntry)
                }
                onDelete={() =>
                  handleDeleteEntry(focusedSection, focusedEntry.id)
                }
                onDone={() => setEditingEntry(null)}
              />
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

                      <div className="flex items-center gap-2.5">
                        {current.document.basics.photoUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={current.document.basics.photoUrl}
                            alt="Profile"
                            className="size-11 rounded-full object-cover ring-1 ring-border"
                          />
                        ) : null}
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
                    </div>

                    <CollapsibleContent>
                      <div className="border-t border-border/70 px-5 pt-4 pb-5">
                        <BasicsForm
                          hideHeader
                          basics={current.document.basics}
                          onChange={(basics) =>
                            commitChange((prev) => ({
                              ...prev,
                              document: { ...prev.document, basics },
                            }))
                          }
                          onEnablePhoto={() =>
                            commitChange((prev) => ({
                              ...prev,
                              styleOverrides: {
                                ...(prev.styleOverrides ?? {}),
                                showPhoto: true,
                              },
                            }))
                          }
                        />
                        <div className="mt-4 flex justify-end border-t border-border/60 pt-3">
                          <Button
                            type="button"
                            size="sm"
                            className="rounded-xl px-4"
                            onClick={() => setBasicsExpanded(false)}
                          >
                            <Check className="size-3.5" />
                            Done
                          </Button>
                        </div>
                      </div>
                    </CollapsibleContent>
                  </Collapsible>
                </Card>

                {/* Stacked Accordion Section Cards with Compact Dynamic Entry Rows */}
                <div className="space-y-3" data-testid="section-nav-list">
                  {current.document.sections.map((section, idx) => {
                    const isOpen = expandedSectionId === section.id;
                    const Icon = getSectionIcon(section.type);
                    const totalCount = section.entries.length;
                    const activeCount = section.entries.filter(
                      (e) => !e.hidden,
                    ).length;
                    const allHidden = totalCount > 0 && activeCount === 0;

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
                          (section.visible === false || allHidden) && "opacity-65",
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
                                {section.pageBreakBefore ? (
                                  <Badge
                                    variant="outline"
                                    className="hidden rounded-full border-indigo-200 bg-indigo-50 px-2 py-0 text-[10px] text-indigo-700 sm:inline-flex"
                                  >
                                    <Scissors className="size-2.5" />
                                    New page
                                  </Badge>
                                ) : null}
                                <Badge
                                  variant="secondary"
                                  className="rounded-full bg-muted/80 px-2 py-0 text-[11px] font-medium text-muted-foreground"
                                >
                                  {activeCount === totalCount
                                    ? totalCount
                                    : `${activeCount}/${totalCount}`}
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
                            <div className="space-y-3 border-t border-border/70 px-4 pt-3.5 pb-4">
                              {/* Inline Section Heading + Quick Tools */}
                              <div className="flex flex-wrap items-end gap-2">
                                <div className="min-w-[160px] flex-1 space-y-1">
                                  <Label
                                    htmlFor={`section-heading-${section.id}`}
                                    className="text-[11px] font-semibold text-muted-foreground"
                                  >
                                    Section heading
                                  </Label>
                                  <Input
                                    id={`section-heading-${section.id}`}
                                    value={section.title}
                                    onChange={(e) =>
                                      handleUpdateSection({
                                        ...section,
                                        title: e.target.value || section.title,
                                      })
                                    }
                                    className="h-8 rounded-lg text-xs font-medium"
                                  />
                                </div>

                                {canSortSectionByDate(section.type) &&
                                section.entries.length > 1 ? (
                                  <Button
                                    type="button"
                                    size="sm"
                                    variant="outline"
                                    className="h-8 rounded-lg text-xs"
                                    onClick={() =>
                                      handleUpdateSection(
                                        sortSectionEntriesByDate(section),
                                      )
                                    }
                                  >
                                    <ArrowUpDown className="size-3" />
                                    Sort by date
                                  </Button>
                                ) : null}

                                <Button
                                  type="button"
                                  size="sm"
                                  variant={
                                    section.pageBreakBefore
                                      ? "secondary"
                                      : "outline"
                                  }
                                  className="h-8 rounded-lg text-xs"
                                  onClick={() =>
                                    handleTogglePageBreak(section.id)
                                  }
                                >
                                  <Scissors className="size-3" />
                                  {section.pageBreakBefore
                                    ? "Page break ON"
                                    : "Page break"}
                                </Button>
                              </div>

                              {/* Inline Skills Section Display Controls */}
                              {section.type === "skills" ? (
                                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-muted/45 px-3 py-2 text-xs">
                                  <span className="font-medium text-muted-foreground">
                                    Skills style
                                  </span>
                                  <div className="flex flex-wrap items-center gap-1.5">
                                    {SKILLS_DISPLAY_STYLES.map((st) => {
                                      const active =
                                        (section.displayStyle ?? "grouped") ===
                                        st;
                                      return (
                                        <button
                                          key={st}
                                          type="button"
                                          onClick={() =>
                                            handleUpdateSection({
                                              ...section,
                                              displayStyle:
                                                st as SkillsDisplayStyle,
                                            })
                                          }
                                          className={cn(
                                            "rounded-lg px-2 py-0.5 text-[11px] font-medium capitalize transition-colors",
                                            active
                                              ? "bg-primary text-primary-foreground"
                                              : "bg-white text-foreground/80 hover:bg-muted",
                                          )}
                                        >
                                          {st}
                                        </button>
                                      );
                                    })}
                                    <span className="mx-1 text-border">|</span>
                                    {([1, 2, 3] as const).map((cols) => {
                                      const active =
                                        (section.columns ?? 1) === cols;
                                      return (
                                        <button
                                          key={cols}
                                          type="button"
                                          onClick={() =>
                                            handleUpdateSection({
                                              ...section,
                                              columns: cols,
                                            })
                                          }
                                          className={cn(
                                            "rounded-lg px-2 py-0.5 text-[11px] font-medium transition-colors",
                                            active
                                              ? "bg-indigo-600 text-white"
                                              : "bg-white text-foreground/80 hover:bg-muted",
                                          )}
                                        >
                                          {cols} col
                                        </button>
                                      );
                                    })}
                                  </div>
                                </div>
                              ) : null}

                              {/* Compact Draggable Dynamic Entry Rows */}
                              {section.entries.length === 0 ? (
                                <p className="rounded-xl border border-dashed py-5 text-center text-xs text-muted-foreground">
                                  No entries yet. Add an entry or pick from your
                                  Master CV below.
                                </p>
                              ) : (
                                <div className="space-y-1.5">
                                  {section.entries.map((entry, entryIdx) => {
                                    const summary = getEntryDisplaySummary(
                                      section.type,
                                      entry,
                                    );
                                    const isHidden = entry.hidden === true;

                                    return (
                                      <div
                                        key={entry.id}
                                        data-editor-entry-id={entry.id}
                                        draggable
                                        onDragStart={() =>
                                          setEntryDrag({
                                            sectionId: section.id,
                                            index: entryIdx,
                                          })
                                        }
                                        onDragOver={(ev) => ev.preventDefault()}
                                        onDrop={() => {
                                          if (
                                            entryDrag &&
                                            entryDrag.sectionId === section.id &&
                                            entryDrag.index !== entryIdx
                                          ) {
                                            handleMoveEntryInSection(
                                              section,
                                              entryDrag.index,
                                              entryIdx,
                                            );
                                          }
                                          setEntryDrag(null);
                                        }}
                                        onDragEnd={() => setEntryDrag(null)}
                                        className={cn(
                                          "group flex items-center gap-2 rounded-xl border px-2.5 py-2 transition-colors",
                                          isHidden
                                            ? "border-dashed border-border/80 bg-muted/35 text-muted-foreground"
                                            : "border-border/80 bg-white hover:border-foreground/25 hover:bg-muted/20",
                                        )}
                                      >
                                        <GripVertical
                                          className="size-3.5 shrink-0 cursor-grab text-muted-foreground/45"
                                          aria-hidden="true"
                                        />

                                        <button
                                          type="button"
                                          onClick={() =>
                                            setEditingEntry({
                                              sectionId: section.id,
                                              entryId: entry.id,
                                            })
                                          }
                                          className="min-w-0 flex-1 text-left"
                                        >
                                          <div className="flex items-center gap-1.5">
                                            <span
                                              className={cn(
                                                "truncate text-xs font-semibold",
                                                isHidden
                                                  ? "line-through text-muted-foreground"
                                                  : "text-foreground",
                                              )}
                                            >
                                              {summary.title}
                                            </span>
                                            {isHidden ? (
                                              <Badge
                                                variant="secondary"
                                                className="shrink-0 rounded-full px-1.5 py-0 text-[10px] font-normal"
                                              >
                                                Hidden
                                              </Badge>
                                            ) : null}
                                          </div>
                                          {summary.subtitle || summary.meta ? (
                                            <p className="truncate text-[11px] text-muted-foreground">
                                              {[summary.subtitle, summary.meta]
                                                .filter(Boolean)
                                                .join(" · ")}
                                            </p>
                                          ) : null}
                                        </button>

                                        <div className="flex shrink-0 items-center gap-0.5">
                                          <Button
                                            type="button"
                                            size="icon"
                                            variant="ghost"
                                            className={cn(
                                              "size-7 rounded-lg",
                                              isHidden
                                                ? "text-muted-foreground hover:text-foreground"
                                                : "text-foreground/75 hover:text-foreground",
                                            )}
                                            aria-label={
                                              isHidden
                                                ? `Include ${summary.title} in CV`
                                                : `Hide ${summary.title} from CV`
                                            }
                                            title={
                                              isHidden
                                                ? "Include in CV"
                                                : "Hide from CV (keeps saved)"
                                            }
                                            onClick={() =>
                                              handlePatchEntry(
                                                section.id,
                                                entry.id,
                                                { hidden: !isHidden },
                                              )
                                            }
                                          >
                                            {isHidden ? (
                                              <EyeOff className="size-3.5" />
                                            ) : (
                                              <Eye className="size-3.5" />
                                            )}
                                          </Button>

                                          <Button
                                            type="button"
                                            size="icon"
                                            variant="ghost"
                                            className="size-7 rounded-lg text-muted-foreground hover:text-foreground"
                                            aria-label={`Duplicate ${summary.title}`}
                                            onClick={() =>
                                              handleDuplicateEntry(
                                                section,
                                                entry,
                                              )
                                            }
                                          >
                                            <Copy className="size-3" />
                                          </Button>

                                          <Button
                                            type="button"
                                            size="icon"
                                            variant="ghost"
                                            className="size-7 rounded-lg text-muted-foreground hover:text-destructive"
                                            aria-label={`Delete ${summary.title}`}
                                            onClick={() =>
                                              handleDeleteEntry(
                                                section,
                                                entry.id,
                                              )
                                            }
                                          >
                                            <Trash2 className="size-3" />
                                          </Button>
                                        </div>
                                      </div>
                                    );
                                  })}
                                </div>
                              )}

                              {/* Card Footer: + Add Entry & + Pick from Master CV */}
                              <div className="flex flex-wrap items-center gap-2 pt-1">
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="outline"
                                  className="h-8 flex-1 rounded-xl border-dashed bg-muted/20 text-xs font-medium hover:bg-muted/50"
                                  onClick={() =>
                                    handleAddEntryToSection(section)
                                  }
                                >
                                  <Plus className="size-3.5" />
                                  Add entry
                                </Button>

                                {mode === "version" && masterDocument ? (
                                  <Button
                                    type="button"
                                    size="sm"
                                    variant="outline"
                                    className="h-8 rounded-xl bg-white text-xs"
                                    onClick={() =>
                                      setMasterPickerSectionType(section.type)
                                    }
                                  >
                                    <Library className="size-3.5 text-indigo-600" />
                                    Pick from Master CV
                                  </Button>
                                ) : null}
                              </div>
                            </div>
                          </CollapsibleContent>
                        </Collapsible>
                      </Card>
                    );
                  })}
                </div>

                {/* Add Content Modal Trigger + Quick Add Section Bar */}
                <Card className="space-y-3 rounded-2xl border-dashed border-foreground/20 bg-white/80 p-3.5 shadow-none">
                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      type="button"
                      size="sm"
                      className="h-9 flex-1 rounded-xl font-semibold shadow-xs"
                      onClick={() => setAddContentOpen(true)}
                    >
                      <Plus className="size-4" />
                      Add Content
                    </Button>
                    {mode === "version" && masterDocument ? (
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        className="h-9 rounded-xl bg-white"
                        onClick={() => setMasterPickerSectionType(null)}
                      >
                        <Library className="size-3.5 text-indigo-600" />
                        Pick from Master CV
                      </Button>
                    ) : null}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 border-t border-border/60 pt-2.5">
                    <div className="min-w-[160px] flex-1">
                      <Select
                        value={addSectionType}
                        onValueChange={(value) =>
                          setAddSectionType(value as CvSectionType)
                        }
                      >
                        <SelectTrigger
                          size="sm"
                          aria-label="Section type to add"
                          className="h-8 w-full rounded-xl bg-white text-xs"
                        >
                          <SelectValue placeholder="Choose section type" />
                        </SelectTrigger>
                        <SelectContent>
                          {SECTION_TYPES.map((type) => {
                            const Icon = getSectionIcon(type);
                            return (
                              <SelectItem key={type} value={type} className="text-xs">
                                <span className="inline-flex items-center gap-2">
                                  <Icon className="size-3.5 text-muted-foreground" />
                                  <span>{SECTION_LABELS[type]}</span>
                                </span>
                              </SelectItem>
                            );
                          })}
                        </SelectContent>
                      </Select>
                    </div>

                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      className="h-8 rounded-xl bg-white px-3 text-xs"
                      onClick={() => handleAddSection(addSectionType)}
                    >
                      <Plus className="size-3.5" />
                      Add section
                    </Button>
                  </div>
                </Card>
              </>
            )}
          </div>

          {/* Right Column: Sticky Live Paginated Preview */}
          <section
            className={cn(
              "flex flex-col overflow-hidden rounded-2xl border border-border/70 bg-muted/45 lg:sticky lg:top-4 lg:max-h-[calc(100vh-5.5rem)]",
              activeTab !== "preview" && "hidden lg:flex",
            )}
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/70 bg-white/85 px-4 py-2 text-xs backdrop-blur-xs">
              <div className="flex items-center gap-2">
                <span className="font-semibold text-foreground/80">
                  Live Preview
                </span>
                <Popover>
                  <PopoverTrigger asChild>
                    <button
                      type="button"
                      data-testid="live-ats-readiness-trigger"
                      className={cn(
                        "inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold tabular-nums transition-colors ring-1",
                        atsScore.overall >= 80
                          ? "bg-emerald-50 text-emerald-800 ring-emerald-200/80 hover:bg-emerald-100/80"
                          : atsScore.overall >= 60
                            ? "bg-amber-50 text-amber-900 ring-amber-200/80 hover:bg-amber-100/80"
                            : "bg-rose-50 text-rose-800 ring-rose-200/80 hover:bg-rose-100/80",
                      )}
                    >
                      <ShieldCheck className="size-3" />
                      <span>ATS · {atsScore.overall}/100</span>
                    </button>
                  </PopoverTrigger>
                  <PopoverContent
                    align="start"
                    data-testid="live-ats-readiness-popover"
                    className="w-80 space-y-3 rounded-2xl border-border/80 bg-white p-4 shadow-lg"
                  >
                    <div className="flex items-center justify-between gap-2 border-b border-border/70 pb-2.5">
                      <div>
                        <p className="text-xs font-bold text-foreground">
                          Live ATS Readiness
                        </p>
                        <p className="text-[11px] text-muted-foreground">
                          {atsScore.breakdown.ats.atsCompatibility === "strict"
                            ? "Strict ATS template structure"
                            : "Modern ATS two-column layout"}
                        </p>
                      </div>
                      <span
                        className={cn(
                          "rounded-xl px-2.5 py-1 text-sm font-bold tabular-nums",
                          atsScore.overall >= 80
                            ? "bg-emerald-50 text-emerald-800"
                            : atsScore.overall >= 60
                              ? "bg-amber-50 text-amber-900"
                              : "bg-rose-50 text-rose-800",
                        )}
                      >
                        {atsScore.overall}/100
                      </span>
                    </div>

                    <div className="grid grid-cols-3 gap-2 text-center">
                      <div className="rounded-xl bg-muted/50 px-2 py-1.5">
                        <p className="text-[10px] text-muted-foreground">
                          ATS Parse
                        </p>
                        <p className="text-xs font-bold tabular-nums text-foreground">
                          {atsScore.breakdown.ats.score}/100
                        </p>
                      </div>
                      <div className="rounded-xl bg-muted/50 px-2 py-1.5">
                        <p className="text-[10px] text-muted-foreground">
                          Sections
                        </p>
                        <p className="text-xs font-bold tabular-nums text-foreground">
                          {atsScore.breakdown.completeness.score}/100
                        </p>
                      </div>
                      <div className="rounded-xl bg-muted/50 px-2 py-1.5">
                        <p className="text-[10px] text-muted-foreground">
                          Words
                        </p>
                        <p className="text-xs font-bold tabular-nums text-foreground">
                          {atsScore.breakdown.length.wordCount}
                        </p>
                      </div>
                    </div>

                    <ul className="max-h-52 space-y-1.5 overflow-y-auto pr-1 text-[11px]">
                      {[
                        ...atsScore.breakdown.ats.checks,
                        ...atsScore.breakdown.completeness.checks,
                      ].map((check) => (
                        <li
                          key={check.id}
                          className="flex items-start gap-2 rounded-lg bg-muted/30 px-2 py-1.5"
                        >
                          {check.passed ? (
                            <CheckCircle2 className="mt-0.5 size-3.5 shrink-0 text-emerald-600" />
                          ) : (
                            <AlertTriangle className="mt-0.5 size-3.5 shrink-0 text-amber-600" />
                          )}
                          <div className="min-w-0">
                            <p className="font-medium text-foreground">
                              {check.label}
                            </p>
                            <p className="text-[10px] leading-snug text-muted-foreground">
                              {check.detail}
                            </p>
                          </div>
                        </li>
                      ))}
                    </ul>

                    <p className="border-t border-border/70 pt-2 text-[10px] text-muted-foreground">
                      Calculated locally as you edit — zero AI rewrites.
                    </p>
                  </PopoverContent>
                </Popover>
              </div>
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
            </div>

            <div className="flex-1 overflow-auto p-4 sm:p-5">
              <CvPaginatedPreview
                document={current.document}
                templateId={current.templateId}
                styleOverrides={current.styleOverrides}
                scale={previewScale}
                finalPdfHref={pdfViewHref}
                onBeforeViewFinalPdf={
                  pdfViewHref
                    ? (e) => void flushBeforePdfAction(e, pdfViewHref, true)
                    : undefined
                }
                onViewFinalPdf={
                  mode === "guest" ? () => setGuestPromptOpen(true) : undefined
                }
              />
            </div>
          </section>
        </div>

        {/* Modals */}
        <AddContentDialog
          open={addContentOpen}
          onOpenChange={setAddContentOpen}
          existingSections={current.document.sections}
          onAddSection={(type, title) => handleAddSection(type, title)}
          showImportLink={mode !== "guest"}
        />

        {mode === "version" && masterDocument ? (
          <PickFromMasterDialog
            open={masterPickerSectionType !== undefined}
            onOpenChange={(open) => {
              if (!open) setMasterPickerSectionType(undefined);
            }}
            masterDocument={masterDocument}
            currentDocument={current.document}
            filterSectionType={masterPickerSectionType ?? null}
            onIncludeEntry={handleIncludeEntryFromMaster}
          />
        ) : null}
      </div>
    </TooltipProvider>
  );
}
