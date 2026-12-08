"use client";

import { useState, type DragEvent } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  FileText,
  FileUp,
  Plus,
  Trash2,
} from "lucide-react";
import { CvPaginatedPreview } from "@/components/cv/cv-paginated-preview";
import {
  BasicsForm,
  SectionEntriesForm,
} from "@/components/editor/section-forms";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { formatDisplayDateTime } from "@/lib/format-date";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import {
  SECTION_LABELS,
  createDefaultSection,
} from "@/lib/cv/editor-helpers";
import {
  SECTION_TYPES,
  type CvDocument,
  type CvSection,
  type CvSectionType,
} from "@/lib/cv/schema";
import { TEMPLATE_PRESETS } from "@/lib/cv/templates";
import type { ImportWarning } from "@/lib/import/heuristics";

export interface RecentImportItem {
  id: string;
  sourceType: string;
  fileName: string | null;
  status: string;
  warningCount: number;
  createdAt: string;
}

interface ParsedSession {
  importJobId: string;
  sourceType: string;
  fileName: string | null;
  status: string;
  document: CvDocument;
  warnings: ImportWarning[];
  stats: {
    lineCount: number;
    sectionsFound: number;
    entriesFound: number;
  };
}

export interface ImportReviewClientProps {
  hasExistingMasterCv: boolean;
  initialMasterRevision: number;
  initialRecentImports: RecentImportItem[];
}

export function ImportReviewClient({
  hasExistingMasterCv,
  initialMasterRevision,
  initialRecentImports,
}: ImportReviewClientProps) {
  const router = useRouter();
  const [inputTab, setInputTab] = useState<"upload" | "paste">("upload");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [pastedText, setPastedText] = useState("");
  const [isDragging, setIsDragging] = useState(false);

  const [parsing, setParsing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [review, setReview] = useState<ParsedSession | null>(null);
  const [selectedNavId, setSelectedNavId] = useState<string>("basics");
  const [addSectionType, setAddSectionType] =
    useState<CvSectionType>("experience");
  const [saveMode, setSaveMode] = useState<"merge" | "replace">(
    hasExistingMasterCv ? "merge" : "replace",
  );
  const [previewTemplateId, setPreviewTemplateId] =
    useState<string>("classic-academic");

  function handleDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setIsDragging(false);
    const file = event.dataTransfer.files?.[0];
    if (file) {
      setSelectedFile(file);
      setInputTab("upload");
      setErrorMessage(null);
    }
  }

  async function handleParse() {
    setErrorMessage(null);
    setParsing(true);

    try {
      let response: Response;
      if (inputTab === "upload") {
        if (!selectedFile) {
          setErrorMessage("Choose a .pdf, .docx, or .txt file first.");
          return;
        }
        const formData = new FormData();
        formData.append("file", selectedFile);
        response = await fetch("/api/v1/import", {
          method: "POST",
          body: formData,
        });
      } else {
        if (!pastedText.trim()) {
          setErrorMessage("Paste your resume text first.");
          return;
        }
        response = await fetch("/api/v1/import", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ text: pastedText }),
        });
      }

      const data = (await response.json()) as Partial<ParsedSession> & {
        error?: string;
        message?: string;
      };

      if (!response.ok || !data.importJobId || !data.document) {
        setErrorMessage(
          data.message ?? data.error ?? "Failed to parse resume.",
        );
        return;
      }

      setReview({
        importJobId: data.importJobId,
        sourceType: data.sourceType ?? inputTab,
        fileName: data.fileName ?? null,
        status: data.status ?? "ready",
        document: data.document,
        warnings: data.warnings ?? [],
        stats: data.stats ?? {
          lineCount: 0,
          sectionsFound: data.document.sections.length,
          entriesFound: 0,
        },
      });
      setSelectedNavId("basics");
    } catch {
      setErrorMessage("Network error while parsing resume.");
    } finally {
      setParsing(false);
    }
  }

  function updateDocument(updater: (doc: CvDocument) => CvDocument) {
    setReview((prev) =>
      prev ? { ...prev, document: updater(prev.document) } : prev,
    );
  }

  function handleUpdateSection(updated: CvSection) {
    updateDocument((doc) => ({
      ...doc,
      sections: doc.sections.map((s) => (s.id === updated.id ? updated : s)),
    }));
  }

  function handleAddSection() {
    const created = createDefaultSection(addSectionType);
    updateDocument((doc) => ({
      ...doc,
      sections: [...doc.sections, created],
    }));
    setSelectedNavId(created.id);
  }

  function handleDeleteSection(sectionId: string) {
    updateDocument((doc) => ({
      ...doc,
      sections: doc.sections.filter((s) => s.id !== sectionId),
    }));
    if (selectedNavId === sectionId) {
      setSelectedNavId("basics");
    }
  }

  async function handleConfirmImport() {
    if (!review) return;
    setErrorMessage(null);
    setSaving(true);
    try {
      const response = await fetch(
        `/api/v1/import/${encodeURIComponent(review.importJobId)}/confirm`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            document: review.document,
            mode: saveMode,
            templateId: previewTemplateId,
            expectedRevision: initialMasterRevision,
          }),
        },
      );
      const data = (await response.json()) as {
        applied?: boolean;
        error?: string;
        message?: string;
      };
      if (!response.ok || !data.applied) {
        setErrorMessage(
          data.message ?? data.error ?? "Could not save imported Master CV.",
        );
        return;
      }

      toast.success("Imported resume saved to your Master CV");
      router.push("/master-cv");
      router.refresh();
    } catch {
      setErrorMessage("Network error while saving imported Master CV.");
    } finally {
      setSaving(false);
    }
  }

  // -------------------------------------------------------------------------
  // Step 2: Review & Edit Screen
  // -------------------------------------------------------------------------
  if (review) {
    const activeSection = review.document.sections.find(
      (s) => s.id === selectedNavId,
    );
    const isEmptyDocument =
      !review.document.basics.fullName.trim() &&
      review.document.sections.length === 0;
    const isFailedExtraction =
      review.status === "failed" && review.stats.lineCount === 0;

    return (
      <div className="space-y-5" data-testid="import-review-screen">
        {/* Top Review Bar */}
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-border/80 bg-white px-5 py-3.5 shadow-xs">
          <div className="space-y-0.5">
            <button
              type="button"
              onClick={() => setReview(null)}
              className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Start over with another file or text
            </button>
            <h2 className="text-base font-semibold">
              Review Parsed Resume
              {review.fileName ? ` — ${review.fileName}` : ""}
            </h2>
            <p className="text-xs text-muted-foreground">
              {review.stats.lineCount} lines · {review.document.sections.length}{" "}
              sections · {review.stats.entriesFound} entries extracted cleanly.
              Review or edit any field before saving to your Master CV.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="inline-flex rounded-md border bg-muted/40 p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setSaveMode("merge")}
                className={`rounded px-2.5 py-1 font-medium transition-colors ${
                  saveMode === "merge"
                    ? "bg-background text-foreground shadow-2xs"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                Merge into Master CV
              </button>
              <button
                type="button"
                onClick={() => setSaveMode("replace")}
                className={`rounded px-2.5 py-1 font-medium transition-colors ${
                  saveMode === "replace"
                    ? "bg-background text-foreground shadow-2xs"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                Replace Master CV
              </button>
            </div>

            <Button
              type="button"
              disabled={saving || isEmptyDocument}
              title={
                isEmptyDocument
                  ? "Add your name or at least one section before saving."
                  : undefined
              }
              onClick={handleConfirmImport}
            >
              <Check className="mr-1.5 h-4 w-4" />
              {saving ? "Saving..." : "Save to Master CV"}
            </Button>
          </div>
        </div>

        {isFailedExtraction ? (
          <Card
            role="alert"
            data-testid="import-failed-banner"
            className="border-destructive/40 bg-destructive/5"
          >
            <CardHeader className="pb-2">
              <CardTitle className="flex items-center gap-2 text-sm text-destructive">
                <AlertTriangle className="h-4 w-4" />
                Could not extract readable text from this file
              </CardTitle>
              <CardDescription className="text-xs text-foreground/80">
                No resume text could be read from{" "}
                <strong>{review.fileName ?? "your upload"}</strong>. You can
                upload another PDF/DOCX file or paste your resume text directly.
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => {
                  setReview(null);
                  setInputTab("upload");
                }}
              >
                Upload a different file
              </Button>
              <Button
                type="button"
                size="sm"
                onClick={() => {
                  setReview(null);
                  setInputTab("paste");
                }}
              >
                Paste resume text instead
              </Button>
            </CardContent>
          </Card>
        ) : null}

        {errorMessage ? (
          <div
            role="alert"
            className="rounded-md border border-destructive/40 bg-destructive/10 px-4 py-2 text-xs text-destructive"
          >
            {errorMessage}
          </div>
        ) : null}

        {/* Warnings Panel */}
        {review.warnings.length > 0 ? (
          <Card
            data-testid="import-warnings-panel"
            className="border-amber-300 bg-amber-50/70"
          >
            <CardHeader className="pb-2">
              <CardTitle className="flex items-center gap-2 text-sm text-amber-950">
                <AlertTriangle className="h-4 w-4 text-amber-700" />
                Parser Notes &amp; Warnings ({review.warnings.length})
              </CardTitle>
              <CardDescription className="text-xs text-amber-900">
                Review these items below — uncertain dates, headings, or missing
                contact fields can be corrected right here before saving.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <ul className="space-y-1.5 text-xs text-amber-950">
                {review.warnings.map((warning, idx) => (
                  <li
                    key={`${warning.code}-${idx}`}
                    className="rounded border border-amber-200 bg-white/80 px-2.5 py-1.5"
                  >
                    <span className="font-mono font-semibold">
                      {warning.code}
                    </span>
                    : {warning.message}
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>
        ) : null}

        {/* Editable Three-Pane Review Layout */}
        <div className="grid gap-4 lg:grid-cols-[230px_minmax(0,1fr)_minmax(360px,1.05fr)]">
          {/* Left: Sections */}
          <aside className="flex flex-col gap-2 rounded-2xl border border-border/80 bg-white p-3.5 shadow-xs">
            <div className="px-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Parsed Sections
            </div>

            <button
              type="button"
              onClick={() => setSelectedNavId("basics")}
              className={`rounded-xl px-3 py-2 text-left text-sm transition-colors ${
                selectedNavId === "basics"
                  ? "bg-primary font-medium text-primary-foreground"
                  : "hover:bg-muted"
              }`}
            >
              Contact &amp; Basics
            </button>

            <div className="space-y-1">
              {review.document.sections.map((section) => (
                <div
                  key={section.id}
                  className={`flex items-center justify-between gap-1 rounded-xl px-2.5 py-1.5 text-xs transition-colors ${
                    selectedNavId === section.id
                      ? "bg-primary/10 font-medium text-foreground"
                      : "hover:bg-muted/60"
                  }`}
                >
                  <button
                    type="button"
                    className="min-w-0 flex-1 truncate text-left"
                    onClick={() => setSelectedNavId(section.id)}
                  >
                    {section.title} ({section.entries.length})
                  </button>
                  <button
                    type="button"
                    aria-label={`Remove ${section.title}`}
                    onClick={() => handleDeleteSection(section.id)}
                    className="rounded p-0.5 text-muted-foreground hover:text-destructive"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </div>
              ))}
            </div>

            <div className="mt-auto space-y-2 border-t border-border/60 pt-3">
              <Select
                value={addSectionType}
                onValueChange={(value) =>
                  setAddSectionType(value as CvSectionType)
                }
              >
                <SelectTrigger
                  size="sm"
                  aria-label="Add parsed section type"
                  className="h-8 w-full rounded-xl bg-white text-xs"
                >
                  <SelectValue placeholder="Section type" />
                </SelectTrigger>
                <SelectContent>
                  {SECTION_TYPES.map((type) => (
                    <SelectItem key={type} value={type} className="text-xs">
                      {SECTION_LABELS[type]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="w-full rounded-xl"
                onClick={handleAddSection}
              >
                <Plus className="mr-1.5 h-3.5 w-3.5" />
                Add section
              </Button>
            </div>
          </aside>

          {/* Center: Edit Fields */}
          <section className="max-h-[calc(100vh-16rem)] overflow-y-auto rounded-2xl border border-border/80 bg-white p-5 shadow-xs">
            {selectedNavId === "basics" || !activeSection ? (
              <BasicsForm
                basics={review.document.basics}
                onChange={(basics) =>
                  updateDocument((doc) => ({ ...doc, basics }))
                }
              />
            ) : (
              <SectionEntriesForm
                section={activeSection}
                onChangeSection={handleUpdateSection}
              />
            )}
          </section>

          {/* Right: Live Preview */}
          <section className="max-h-[calc(100vh-16rem)] overflow-auto rounded-2xl border border-border/70 bg-muted/45 p-4">
            <div className="mb-3 flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-muted-foreground">
                Preview template
              </span>
              <div className="w-52">
                <Select
                  value={previewTemplateId}
                  onValueChange={setPreviewTemplateId}
                >
                  <SelectTrigger
                    size="sm"
                    aria-label="Preview template"
                    className="h-8 w-full rounded-xl bg-white text-xs font-medium"
                  >
                    <SelectValue placeholder="Choose template" />
                  </SelectTrigger>
                  <SelectContent>
                    {TEMPLATE_PRESETS.map((preset) => (
                      <SelectItem
                        key={preset.id}
                        value={preset.id}
                        className="text-xs"
                      >
                        {preset.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <CvPaginatedPreview
              document={review.document}
              templateId={previewTemplateId}
              scale={0.54}
            />
          </section>
        </div>
      </div>
    );
  }

  // -------------------------------------------------------------------------
  // Step 1: Upload / Paste Screen
  // -------------------------------------------------------------------------
  return (
    <div className="space-y-6">
      <Card className="rounded-2xl border-border/80 bg-white shadow-xs">
        <CardHeader>
          <CardTitle className="text-lg">Import Existing Resume</CardTitle>
          <CardDescription>
            Upload a PDF or DOCX resume (up to 5 MB), or paste plain text.
            EasyCV extracts your sections cleanly — with no AI rewriting — so
            you can review every field before saving to your Master CV.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          {errorMessage ? (
            <div
              role="alert"
              className="rounded-xl border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive"
            >
              {errorMessage}
            </div>
          ) : null}

          <div className="inline-flex rounded-xl border border-border/80 bg-muted/40 p-0.5">
            <Button
              type="button"
              size="sm"
              className="rounded-lg"
              variant={inputTab === "upload" ? "default" : "ghost"}
              onClick={() => setInputTab("upload")}
            >
              <FileUp className="mr-1.5 h-3.5 w-3.5" />
              Upload PDF / DOCX
            </Button>
            <Button
              type="button"
              size="sm"
              className="rounded-lg"
              variant={inputTab === "paste" ? "default" : "ghost"}
              onClick={() => setInputTab("paste")}
            >
              <FileText className="mr-1.5 h-3.5 w-3.5" />
              Paste Resume Text
            </Button>
          </div>

          {inputTab === "upload" ? (
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={handleDrop}
              className={`flex flex-col items-center justify-center gap-3 rounded-2xl border-2 border-dashed p-10 text-center transition-colors ${
                isDragging
                  ? "border-primary bg-primary/5"
                  : "border-border bg-muted/25"
              }`}
            >
              <FileUp className="h-8 w-8 text-muted-foreground" />
              <div className="space-y-1">
                <p className="text-sm font-medium">
                  {selectedFile
                    ? `Selected: ${selectedFile.name} (${Math.max(1, Math.round(selectedFile.size / 1024))} KB)`
                    : "Drag & drop your .pdf, .docx, or .txt resume here"}
                </p>
                <p className="text-xs text-muted-foreground">
                  Maximum file size 5 MB. Text-based PDFs and Word documents
                  work best.
                </p>
              </div>
              <Label
                htmlFor="resume-file-upload"
                className="cursor-pointer rounded-xl border bg-white px-3.5 py-2 text-xs font-medium shadow-2xs transition-colors hover:bg-muted"
              >
                Choose file
              </Label>
              <input
                id="resume-file-upload"
                type="file"
                accept=".pdf,.docx,.txt,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain"
                className="sr-only"
                onChange={(e) => {
                  const file = e.target.files?.[0] ?? null;
                  setSelectedFile(file);
                  setErrorMessage(null);
                }}
              />
            </div>
          ) : (
            <div className="space-y-2">
              <Label htmlFor="resume-paste-textarea">Resume text</Label>
              <Textarea
                id="resume-paste-textarea"
                rows={12}
                value={pastedText}
                onChange={(e) => setPastedText(e.target.value)}
                placeholder={
                  "Alex Rivera\nalex@example.com | +1 415 555 0100 | San Francisco, CA\n\nExperience\nSenior Software Engineer — Northwind Systems | 2022-03 - Present\n- Reduced checkout API latency by 38%..."
                }
                className="rounded-xl bg-white font-mono text-xs"
              />
            </div>
          )}

          <div className="flex justify-end">
            <Button
              type="button"
              className="rounded-xl"
              disabled={parsing}
              onClick={handleParse}
            >
              {parsing ? "Parsing resume..." : "Parse & Review"}
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Recent Import History */}
      {initialRecentImports.length > 0 ? (
        <Card className="rounded-2xl border-border/80 bg-white shadow-xs">
          <CardHeader>
            <CardTitle className="text-base">Recent Imports</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="divide-y text-xs">
              {initialRecentImports.map((item) => (
                <div
                  key={item.id}
                  className="flex flex-wrap items-center justify-between gap-2 py-2.5 first:pt-0 last:pb-0"
                >
                  <div>
                    <span className="font-medium text-foreground">
                      {item.fileName ?? `${item.sourceType.toUpperCase()} import`}
                    </span>
                    <span className="ml-2 text-muted-foreground">
                      ({item.sourceType}) ·{" "}
                      {formatDisplayDateTime(item.createdAt)}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge variant="secondary" className="text-[11px]">
                      {item.status}
                    </Badge>
                    {item.warningCount > 0 ? (
                      <Badge className="bg-amber-100 text-amber-900 text-[11px] hover:bg-amber-100">
                        {item.warningCount} warning(s)
                      </Badge>
                    ) : null}
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}
