"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  Check,
  FileDown,
  Palette,
  PenLine,
  Redo2,
  RefreshCw,
  Save,
  Undo2,
  UserCheck,
} from "lucide-react";
import { CoverLetterRenderer } from "@/components/cv/cover-letter-renderer";
import { DesignPanel } from "@/components/editor/design-panel";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { CoverLetterContent } from "@/lib/cv/cover-letter";
import {
  createHistoryState,
  pushHistory,
  redoHistory,
  undoHistory,
} from "@/lib/cv/editor-helpers";
import type { CvBasics, CvStyleOverrides } from "@/lib/cv/schema";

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
  cvVersions: ReadonlyArray<{ id: string; title: string; templateId: string }>;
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
  const [history, setHistory] = useState(() =>
    createHistoryState<LetterSnapshot>({
      title: initialTitle,
      content: initialContent,
      templateId: initialTemplateId,
      styleOverrides: initialStyleOverrides,
      cvVersionId: initialCvVersionId,
    }),
  );

  const [activeTab, setActiveTab] = useState<"content" | "design">("content");
  const [previewScale, setPreviewScale] = useState<number>(0.68);
  const [revision, setRevision] = useState<number>(initialRevision);
  const [saveStatus, setSaveStatus] = useState<SaveStatus>("idle");
  const [saveError, setSaveError] = useState<string | null>(null);
  const [conflictRevision, setConflictRevision] = useState<number | null>(null);

  const dirtyRef = useRef(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const current = history.present;
  const canUndo = history.past.length > 0;
  const canRedo = history.future.length > 0;

  const wordCount = current.content.body
    .trim()
    .split(/\s+/)
    .filter(Boolean).length;

  const commitChange = useCallback(
    (updater: (prev: LetterSnapshot) => LetterSnapshot) => {
      setHistory((prev) => pushHistory(prev, updater(prev.present), 50));
      dirtyRef.current = true;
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
    async (snapshot: LetterSnapshot, forceOverwrite = false) => {
      setSaveStatus("saving");
      setSaveError(null);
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
              ...(forceOverwrite ? {} : { expectedRevision: revision }),
            }),
          },
        );

        if (response.status === 409) {
          const data = (await response.json()) as { currentRevision: number };
          setConflictRevision(data.currentRevision);
          setSaveStatus("conflict");
          return;
        }

        if (!response.ok) {
          const data = (await response.json().catch(() => ({}))) as {
            error?: string;
          };
          setSaveError(data.error ?? "Failed to save cover letter.");
          setSaveStatus("error");
          return;
        }

        const data = (await response.json()) as { revision: number };
        setRevision(data.revision);
        setConflictRevision(null);
        dirtyRef.current = false;
        setSaveStatus("saved");
      } catch {
        setSaveError("Network error while saving.");
        setSaveStatus("error");
      }
    },
    [coverLetterId, revision],
  );

  useEffect(() => {
    if (!dirtyRef.current || saveStatus === "conflict") return;
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => {
      void persistNow(current, false);
    }, 750);
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [current, persistNow, saveStatus]);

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
  }

  const pdfInlineHref = `/api/v1/cover-letters/${encodeURIComponent(coverLetterId)}/pdf`;
  const pdfDownloadHref = `${pdfInlineHref}?download=1`;

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border bg-card px-4 py-3 shadow-2xs">
        <div className="flex flex-wrap items-center gap-3">
          <Input
            aria-label="Cover letter title"
            value={current.title}
            onChange={(e) =>
              commitChange((prev) => ({ ...prev, title: e.target.value }))
            }
            className="h-8 w-64 font-semibold"
          />
          {origin === "ai" ? (
            <span className="rounded-full bg-indigo-100 px-2 py-0.5 text-xs font-medium text-indigo-800">
              Drafted via MCP
            </span>
          ) : null}
        </div>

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
          </div>

          <div className="flex items-center gap-1 border-l pl-2">
            <Button
              type="button"
              size="icon"
              variant="outline"
              className="h-8 w-8"
              disabled={!canUndo}
              aria-label="Undo"
              onClick={() => {
                setHistory((prev) => undoHistory(prev));
                dirtyRef.current = true;
                setSaveStatus("dirty");
              }}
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
              onClick={() => {
                setHistory((prev) => redoHistory(prev));
                dirtyRef.current = true;
                setSaveStatus("dirty");
              }}
            >
              <Redo2 className="h-3.5 w-3.5" />
            </Button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span
            data-testid="cover-letter-save-status"
            className="text-xs text-muted-foreground"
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
            ) : (
              `Rev ${revision}`
            )}
          </span>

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
          <Button size="sm" variant="outline" asChild>
            <a href={pdfInlineHref} target="_blank" rel="noopener noreferrer">
              View final PDF
            </a>
          </Button>
          <Button size="sm" asChild>
            <a href={pdfDownloadHref}>
              <FileDown className="mr-1.5 h-3.5 w-3.5" />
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
                setRevision(conflictRevision);
                setConflictRevision(null);
                void persistNow(current, true);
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
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(420px,1.1fr)]">
        {/* Left: Content or Design Panel */}
        <section className="max-h-[calc(100vh-14rem)] overflow-y-auto rounded-lg border bg-card p-5">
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
          ) : (
            <div className="space-y-5">
              {/* Linked CV version */}
              <div className="space-y-1.5">
                <Label htmlFor="cl-linked-cv" className="text-xs">
                  Linked CV version (optional)
                </Label>
                <select
                  id="cl-linked-cv"
                  className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-xs"
                  value={current.cvVersionId ?? ""}
                  onChange={(e) => {
                    const nextId = e.target.value || null;
                    const linked = cvVersions.find((v) => v.id === nextId);
                    commitChange((prev) => ({
                      ...prev,
                      cvVersionId: nextId,
                      ...(linked ? { templateId: linked.templateId } : {}),
                    }));
                  }}
                >
                  <option value="">Not linked to a specific CV version</option>
                  {cvVersions.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.title} ({v.templateId})
                    </option>
                  ))}
                </select>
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

                <div className="space-y-1">
                  <div className="flex items-center justify-between">
                    <Label htmlFor="cl-body" className="text-xs">
                      Body paragraphs (separate paragraphs with a blank line;
                      supports **bold** and *italic*)
                    </Label>
                    <span className="text-xs text-muted-foreground">
                      {wordCount} words
                    </span>
                  </div>
                  <textarea
                    id="cl-body"
                    rows={12}
                    value={current.content.body}
                    onChange={(e) => updateContent("body", e.target.value)}
                    placeholder="Write 3–4 focused paragraphs connecting your Master CV achievements to this role..."
                    className="flex w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-xs placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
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
            </div>
          )}
        </section>

        {/* Right: Live Sheet Preview */}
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
            <div
              className="flex justify-center"
              style={
                previewScale !== 1
                  ? {
                      transform: `scale(${previewScale})`,
                      transformOrigin: "top center",
                    }
                  : undefined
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
        </section>
      </div>
    </div>
  );
}
