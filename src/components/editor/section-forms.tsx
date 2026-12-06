"use client";

import { useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  Eye,
  EyeOff,
  GripVertical,
  Link2,
  Plus,
  Trash2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  LANGUAGE_PROFICIENCY_LEVELS,
  type CvBasics,
  type CvEntry,
  type CvSection,
  type LanguageProficiency,
} from "@/lib/cv/schema";
import { createDefaultEntry, reorderItems } from "@/lib/cv/editor-helpers";

const TEXTAREA_CLASS =
  "flex min-h-[72px] w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-xs placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring";

export function BasicsForm({
  basics,
  onChange,
}: {
  basics: CvBasics;
  onChange: (next: CvBasics) => void;
}) {
  function updateField<K extends keyof CvBasics>(key: K, value: CvBasics[K]) {
    onChange({ ...basics, [key]: value });
  }

  function updateLink(index: number, field: "label" | "url", value: string) {
    const nextLinks = basics.links.map((item, idx) =>
      idx === index ? { ...item, [field]: value } : item,
    );
    updateField("links", nextLinks);
  }

  function addLink() {
    updateField("links", [
      ...basics.links,
      { label: "Portfolio", url: "https://example.com" },
    ]);
  }

  function removeLink(index: number) {
    updateField(
      "links",
      basics.links.filter((_, idx) => idx !== index),
    );
  }

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-base font-semibold">Contact &amp; Basics</h2>
        <p className="text-xs text-muted-foreground">
          Header identity and contact links rendered at the top of your CV.
        </p>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1">
          <Label htmlFor="cv-full-name">Full name</Label>
          <Input
            id="cv-full-name"
            value={basics.fullName}
            onChange={(e) => updateField("fullName", e.target.value)}
            placeholder="Alex Rivera"
          />
        </div>
        <div className="space-y-1">
          <Label htmlFor="cv-headline">Headline / Title</Label>
          <Input
            id="cv-headline"
            value={basics.headline ?? ""}
            onChange={(e) =>
              updateField("headline", e.target.value || undefined)
            }
            placeholder="Senior Software Engineer"
          />
        </div>
        <div className="space-y-1">
          <Label htmlFor="cv-email">Email</Label>
          <Input
            id="cv-email"
            type="email"
            value={basics.email}
            onChange={(e) => updateField("email", e.target.value)}
            placeholder="alex@example.com"
          />
        </div>
        <div className="space-y-1">
          <Label htmlFor="cv-phone">Phone</Label>
          <Input
            id="cv-phone"
            value={basics.phone ?? ""}
            onChange={(e) => updateField("phone", e.target.value || undefined)}
            placeholder="+1 415 555 0100"
          />
        </div>
        <div className="space-y-1 sm:col-span-2">
          <Label htmlFor="cv-location">Location</Label>
          <Input
            id="cv-location"
            value={basics.location ?? ""}
            onChange={(e) =>
              updateField("location", e.target.value || undefined)
            }
            placeholder="San Francisco, CA"
          />
        </div>
      </div>

      <div className="space-y-2 pt-2">
        <div className="flex items-center justify-between">
          <Label>Links</Label>
          <Button type="button" size="sm" variant="outline" onClick={addLink}>
            <Plus className="mr-1 h-3.5 w-3.5" />
            Add link
          </Button>
        </div>
        {basics.links.length === 0 ? (
          <p className="text-xs text-muted-foreground">No links added yet.</p>
        ) : (
          <div className="space-y-2">
            {basics.links.map((link, idx) => (
              <div
                key={`link-${idx}`}
                className="grid grid-cols-[1fr_1.6fr_auto] items-center gap-2"
              >
                <Input
                  aria-label={`Link label ${idx + 1}`}
                  value={link.label}
                  onChange={(e) => updateLink(idx, "label", e.target.value)}
                  placeholder="GitHub"
                />
                <Input
                  aria-label={`Link URL ${idx + 1}`}
                  value={link.url}
                  onChange={(e) => updateLink(idx, "url", e.target.value)}
                  placeholder="https://github.com/username"
                />
                <Button
                  type="button"
                  size="icon"
                  variant="ghost"
                  aria-label="Remove link"
                  onClick={() => removeLink(idx)}
                >
                  <Trash2 className="h-4 w-4 text-muted-foreground" />
                </Button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function BulletsField({
  bullets,
  onChange,
}: {
  bullets: readonly string[];
  onChange: (next: string[]) => void;
}) {
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between">
        <Label className="text-xs">
          Bullets (supports **bold**, *italic*, [label](https://...))
        </Label>
        <Button
          type="button"
          size="sm"
          variant="ghost"
          className="h-6 px-2 text-xs"
          onClick={() => onChange([...bullets, ""])}
        >
          <Plus className="mr-1 h-3 w-3" />
          Add bullet
        </Button>
      </div>
      <div className="space-y-1.5">
        {bullets.map((bullet, idx) => (
          <div key={idx} className="flex items-start gap-1.5">
            <textarea
              rows={2}
              className={`${TEXTAREA_CLASS} min-h-[52px] text-xs`}
              value={bullet}
              placeholder="Quantified achievement or responsibility..."
              onChange={(e) =>
                onChange(
                  bullets.map((item, bIdx) =>
                    bIdx === idx ? e.target.value : item,
                  ),
                )
              }
            />
            <Button
              type="button"
              size="icon"
              variant="ghost"
              className="mt-1 h-7 w-7 shrink-0"
              aria-label="Remove bullet"
              onClick={() =>
                onChange(bullets.filter((_, bIdx) => bIdx !== idx))
              }
            >
              <Trash2 className="h-3.5 w-3.5 text-muted-foreground" />
            </Button>
          </div>
        ))}
      </div>
    </div>
  );
}

export function SectionEntriesForm({
  section,
  onChangeSection,
}: {
  section: CvSection;
  onChangeSection: (next: CvSection) => void;
}) {
  const [dragIndex, setDragIndex] = useState<number | null>(null);

  function replaceEntries(nextEntries: CvEntry[]) {
    onChangeSection({
      ...section,
      entries: nextEntries,
    } as CvSection);
  }

  function updateEntry(index: number, patch: Record<string, unknown>) {
    const nextEntries = section.entries.map((entry, idx) =>
      idx === index ? ({ ...entry, ...patch } as CvEntry) : entry,
    );
    replaceEntries(nextEntries);
  }

  function addEntry() {
    const fresh = createDefaultEntry(section.type);
    replaceEntries([...section.entries, fresh]);
  }

  function removeEntry(index: number) {
    replaceEntries(section.entries.filter((_, idx) => idx !== index));
  }

  function moveEntry(from: number, to: number) {
    replaceEntries(reorderItems<CvEntry>(section.entries, from, to));
  }

  function renderEntryFields(entry: CvEntry, index: number) {
    switch (section.type) {
      case "summary": {
        const e = entry as Extract<
          CvSection,
          { type: "summary" }
        >["entries"][number];
        return (
          <div className="space-y-1">
            <Label className="text-xs">Summary text</Label>
            <textarea
              className={TEXTAREA_CLASS}
              rows={4}
              value={e.content}
              onChange={(ev) =>
                updateEntry(index, { content: ev.target.value })
              }
              placeholder="Concise career summary..."
            />
          </div>
        );
      }

      case "experience": {
        const e = entry as Extract<
          CvSection,
          { type: "experience" }
        >["entries"][number];
        return (
          <div className="space-y-3">
            <div className="grid gap-2.5 sm:grid-cols-2">
              <div className="space-y-1">
                <Label className="text-xs">Role / Title</Label>
                <Input
                  value={e.role}
                  onChange={(ev) =>
                    updateEntry(index, { role: ev.target.value })
                  }
                  placeholder="Senior Software Engineer"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Company</Label>
                <Input
                  value={e.company}
                  onChange={(ev) =>
                    updateEntry(index, { company: ev.target.value })
                  }
                  placeholder="Acme Corp"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Start date</Label>
                <Input
                  value={e.startDate}
                  onChange={(ev) =>
                    updateEntry(index, { startDate: ev.target.value })
                  }
                  placeholder="2022-03"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">End date</Label>
                <div className="flex items-center gap-2">
                  <Input
                    disabled={Boolean(e.isCurrent)}
                    value={e.isCurrent ? "Present" : (e.endDate ?? "")}
                    onChange={(ev) =>
                      updateEntry(index, {
                        endDate: ev.target.value || undefined,
                      })
                    }
                    placeholder="2025-01"
                  />
                  <label className="flex shrink-0 items-center gap-1 text-xs">
                    <input
                      type="checkbox"
                      checked={Boolean(e.isCurrent)}
                      onChange={(ev) =>
                        updateEntry(index, {
                          isCurrent: ev.target.checked,
                          endDate: ev.target.checked ? undefined : e.endDate,
                        })
                      }
                    />
                    Current
                  </label>
                </div>
              </div>
              <div className="space-y-1 sm:col-span-2">
                <Label className="text-xs">Location</Label>
                <Input
                  value={e.location ?? ""}
                  onChange={(ev) =>
                    updateEntry(index, {
                      location: ev.target.value || undefined,
                    })
                  }
                  placeholder="San Francisco, CA (or Remote)"
                />
              </div>
            </div>
            <BulletsField
              bullets={e.bullets}
              onChange={(bullets) => updateEntry(index, { bullets })}
            />
          </div>
        );
      }

      case "education": {
        const e = entry as Extract<
          CvSection,
          { type: "education" }
        >["entries"][number];
        return (
          <div className="space-y-3">
            <div className="grid gap-2.5 sm:grid-cols-2">
              <div className="space-y-1">
                <Label className="text-xs">Institution</Label>
                <Input
                  value={e.institution}
                  onChange={(ev) =>
                    updateEntry(index, { institution: ev.target.value })
                  }
                  placeholder="University of Washington"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Degree</Label>
                <Input
                  value={e.degree}
                  onChange={(ev) =>
                    updateEntry(index, { degree: ev.target.value })
                  }
                  placeholder="B.S."
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Field of study</Label>
                <Input
                  value={e.field ?? ""}
                  onChange={(ev) =>
                    updateEntry(index, { field: ev.target.value || undefined })
                  }
                  placeholder="Computer Science"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">GPA / Honors</Label>
                <Input
                  value={e.gpa ?? ""}
                  onChange={(ev) =>
                    updateEntry(index, { gpa: ev.target.value || undefined })
                  }
                  placeholder="3.9 / 4.0"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Start date</Label>
                <Input
                  value={e.startDate ?? ""}
                  onChange={(ev) =>
                    updateEntry(index, {
                      startDate: ev.target.value || undefined,
                    })
                  }
                  placeholder="2016-09"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">End date</Label>
                <Input
                  value={e.endDate ?? ""}
                  onChange={(ev) =>
                    updateEntry(index, {
                      endDate: ev.target.value || undefined,
                    })
                  }
                  placeholder="2020-05"
                />
              </div>
            </div>
            <BulletsField
              bullets={e.bullets}
              onChange={(bullets) => updateEntry(index, { bullets })}
            />
          </div>
        );
      }

      case "skills": {
        const e = entry as Extract<
          CvSection,
          { type: "skills" }
        >["entries"][number];
        return (
          <div className="space-y-2.5">
            <div className="space-y-1">
              <Label className="text-xs">Category</Label>
              <Input
                value={e.category}
                onChange={(ev) =>
                  updateEntry(index, { category: ev.target.value })
                }
                placeholder="Languages & Frameworks"
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Skills (comma-separated)</Label>
              <Input
                value={e.skills.join(", ")}
                onChange={(ev) => {
                  const skills = ev.target.value
                    .split(",")
                    .map((s) => s.trim())
                    .filter(Boolean);
                  updateEntry(index, {
                    skills: skills.length > 0 ? skills : ["Skill"],
                  });
                }}
                placeholder="TypeScript, React, PostgreSQL, Docker"
              />
            </div>
          </div>
        );
      }

      case "projects": {
        const e = entry as Extract<
          CvSection,
          { type: "projects" }
        >["entries"][number];
        return (
          <div className="space-y-3">
            <div className="grid gap-2.5 sm:grid-cols-2">
              <div className="space-y-1">
                <Label className="text-xs">Project name</Label>
                <Input
                  value={e.name}
                  onChange={(ev) =>
                    updateEntry(index, { name: ev.target.value })
                  }
                  placeholder="OpenQueue"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Role</Label>
                <Input
                  value={e.role ?? ""}
                  onChange={(ev) =>
                    updateEntry(index, { role: ev.target.value || undefined })
                  }
                  placeholder="Creator"
                />
              </div>
              <div className="space-y-1 sm:col-span-2">
                <Label className="text-xs">Summary</Label>
                <Input
                  value={e.summary ?? ""}
                  onChange={(ev) =>
                    updateEntry(index, {
                      summary: ev.target.value || undefined,
                    })
                  }
                  placeholder="Short description of the project..."
                />
              </div>
            </div>
            <BulletsField
              bullets={e.bullets}
              onChange={(bullets) => updateEntry(index, { bullets })}
            />
          </div>
        );
      }

      case "certifications": {
        const e = entry as Extract<
          CvSection,
          { type: "certifications" }
        >["entries"][number];
        return (
          <div className="grid gap-2.5 sm:grid-cols-2">
            <div className="space-y-1">
              <Label className="text-xs">Certification name</Label>
              <Input
                value={e.name}
                onChange={(ev) => updateEntry(index, { name: ev.target.value })}
                placeholder="AWS Solutions Architect"
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Issuer</Label>
              <Input
                value={e.issuer}
                onChange={(ev) =>
                  updateEntry(index, { issuer: ev.target.value })
                }
                placeholder="Amazon Web Services"
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Issue date</Label>
              <Input
                value={e.issueDate ?? ""}
                onChange={(ev) =>
                  updateEntry(index, {
                    issueDate: ev.target.value || undefined,
                  })
                }
                placeholder="2024-06"
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Credential ID</Label>
              <Input
                value={e.credentialId ?? ""}
                onChange={(ev) =>
                  updateEntry(index, {
                    credentialId: ev.target.value || undefined,
                  })
                }
                placeholder="Optional ID"
              />
            </div>
          </div>
        );
      }

      case "publications": {
        const e = entry as Extract<
          CvSection,
          { type: "publications" }
        >["entries"][number];
        return (
          <div className="grid gap-2.5 sm:grid-cols-2">
            <div className="space-y-1 sm:col-span-2">
              <Label className="text-xs">Title</Label>
              <Input
                value={e.title}
                onChange={(ev) =>
                  updateEntry(index, { title: ev.target.value })
                }
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Publisher / Venue</Label>
              <Input
                value={e.publisher}
                onChange={(ev) =>
                  updateEntry(index, { publisher: ev.target.value })
                }
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Date</Label>
              <Input
                value={e.date ?? ""}
                onChange={(ev) =>
                  updateEntry(index, { date: ev.target.value || undefined })
                }
                placeholder="2024-02"
              />
            </div>
          </div>
        );
      }

      case "languages": {
        const e = entry as Extract<
          CvSection,
          { type: "languages" }
        >["entries"][number];
        return (
          <div className="grid gap-2.5 sm:grid-cols-2">
            <div className="space-y-1">
              <Label className="text-xs">Language</Label>
              <Input
                value={e.language}
                onChange={(ev) =>
                  updateEntry(index, { language: ev.target.value })
                }
                placeholder="English"
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Proficiency</Label>
              <select
                className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-xs"
                value={e.proficiency}
                onChange={(ev) =>
                  updateEntry(index, {
                    proficiency: ev.target.value as LanguageProficiency,
                  })
                }
              >
                {LANGUAGE_PROFICIENCY_LEVELS.map((level) => (
                  <option key={level} value={level}>
                    {level}
                  </option>
                ))}
              </select>
            </div>
          </div>
        );
      }

      case "awards": {
        const e = entry as Extract<
          CvSection,
          { type: "awards" }
        >["entries"][number];
        return (
          <div className="grid gap-2.5 sm:grid-cols-2">
            <div className="space-y-1">
              <Label className="text-xs">Award title</Label>
              <Input
                value={e.title}
                onChange={(ev) =>
                  updateEntry(index, { title: ev.target.value })
                }
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Issuer</Label>
              <Input
                value={e.issuer}
                onChange={(ev) =>
                  updateEntry(index, { issuer: ev.target.value })
                }
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Date</Label>
              <Input
                value={e.date ?? ""}
                onChange={(ev) =>
                  updateEntry(index, { date: ev.target.value || undefined })
                }
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Summary</Label>
              <Input
                value={e.summary ?? ""}
                onChange={(ev) =>
                  updateEntry(index, { summary: ev.target.value || undefined })
                }
              />
            </div>
          </div>
        );
      }

      case "volunteering": {
        const e = entry as Extract<
          CvSection,
          { type: "volunteering" }
        >["entries"][number];
        return (
          <div className="space-y-3">
            <div className="grid gap-2.5 sm:grid-cols-2">
              <div className="space-y-1">
                <Label className="text-xs">Role</Label>
                <Input
                  value={e.role}
                  onChange={(ev) =>
                    updateEntry(index, { role: ev.target.value })
                  }
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Organization</Label>
                <Input
                  value={e.organization}
                  onChange={(ev) =>
                    updateEntry(index, { organization: ev.target.value })
                  }
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Start date</Label>
                <Input
                  value={e.startDate ?? ""}
                  onChange={(ev) =>
                    updateEntry(index, {
                      startDate: ev.target.value || undefined,
                    })
                  }
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">End date</Label>
                <Input
                  value={e.endDate ?? ""}
                  onChange={(ev) =>
                    updateEntry(index, {
                      endDate: ev.target.value || undefined,
                    })
                  }
                />
              </div>
            </div>
            <BulletsField
              bullets={e.bullets}
              onChange={(bullets) => updateEntry(index, { bullets })}
            />
          </div>
        );
      }

      case "custom": {
        const e = entry as Extract<
          CvSection,
          { type: "custom" }
        >["entries"][number];
        return (
          <div className="space-y-3">
            <div className="grid gap-2.5 sm:grid-cols-2">
              <div className="space-y-1">
                <Label className="text-xs">Title</Label>
                <Input
                  value={e.title}
                  onChange={(ev) =>
                    updateEntry(index, { title: ev.target.value })
                  }
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Subtitle</Label>
                <Input
                  value={e.subtitle ?? ""}
                  onChange={(ev) =>
                    updateEntry(index, {
                      subtitle: ev.target.value || undefined,
                    })
                  }
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Date</Label>
                <Input
                  value={e.date ?? ""}
                  onChange={(ev) =>
                    updateEntry(index, { date: ev.target.value || undefined })
                  }
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Location</Label>
                <Input
                  value={e.location ?? ""}
                  onChange={(ev) =>
                    updateEntry(index, {
                      location: ev.target.value || undefined,
                    })
                  }
                />
              </div>
            </div>
            <BulletsField
              bullets={e.bullets}
              onChange={(bullets) => updateEntry(index, { bullets })}
            />
          </div>
        );
      }
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3 border-b pb-3">
        <div className="flex-1 space-y-1">
          <Label htmlFor="section-title-input" className="text-xs">
            Section heading
          </Label>
          <Input
            id="section-title-input"
            value={section.title}
            onChange={(e) =>
              onChangeSection({
                ...section,
                title: e.target.value || section.title,
              })
            }
          />
        </div>
        <Button type="button" size="sm" onClick={addEntry}>
          <Plus className="mr-1 h-3.5 w-3.5" />
          Add entry
        </Button>
      </div>

      {section.entries.length === 0 ? (
        <p className="rounded-md border border-dashed p-6 text-center text-xs text-muted-foreground">
          No entries in this section yet. Click &quot;Add entry&quot; to create
          one.
        </p>
      ) : (
        <div className="space-y-3">
          {section.entries.map((entry, idx) => (
            <div
              key={entry.id}
              data-editor-entry-id={entry.id}
              draggable
              onDragStart={() => setDragIndex(idx)}
              onDragOver={(ev) => ev.preventDefault()}
              onDrop={() => {
                if (dragIndex !== null && dragIndex !== idx) {
                  moveEntry(dragIndex, idx);
                }
                setDragIndex(null);
              }}
              onDragEnd={() => setDragIndex(null)}
              className={`rounded-lg border bg-card p-3.5 shadow-2xs transition-opacity ${
                entry.hidden ? "opacity-60" : ""
              }`}
            >
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b pb-2">
                <div className="flex items-center gap-2 text-xs text-muted-foreground">
                  <GripVertical
                    className="h-4 w-4 cursor-grab text-slate-400"
                    aria-hidden="true"
                  />
                  <span className="font-medium text-foreground">
                    Entry {idx + 1}
                  </span>
                  {entry.sourceEntryId ? (
                    <span
                      title={`Linked to Master CV entry ${entry.sourceEntryId}`}
                      className="inline-flex items-center gap-1 rounded bg-indigo-50 px-1.5 py-0.5 font-mono text-[10px] text-indigo-700"
                    >
                      <Link2 className="h-2.5 w-2.5" />
                      {entry.sourceEntryId}
                    </span>
                  ) : null}
                </div>

                <div className="flex items-center gap-1">
                  <Button
                    type="button"
                    size="icon"
                    variant="ghost"
                    className="h-7 w-7"
                    disabled={idx === 0}
                    aria-label="Move entry up"
                    onClick={() => moveEntry(idx, idx - 1)}
                  >
                    <ArrowUp className="h-3.5 w-3.5" />
                  </Button>
                  <Button
                    type="button"
                    size="icon"
                    variant="ghost"
                    className="h-7 w-7"
                    disabled={idx === section.entries.length - 1}
                    aria-label="Move entry down"
                    onClick={() => moveEntry(idx, idx + 1)}
                  >
                    <ArrowDown className="h-3.5 w-3.5" />
                  </Button>
                  <Button
                    type="button"
                    size="icon"
                    variant="ghost"
                    className="h-7 w-7"
                    aria-label={entry.hidden ? "Show entry" : "Hide entry"}
                    onClick={() =>
                      updateEntry(indexOr(idx), { hidden: !entry.hidden })
                    }
                  >
                    {entry.hidden ? (
                      <EyeOff className="h-3.5 w-3.5" />
                    ) : (
                      <Eye className="h-3.5 w-3.5" />
                    )}
                  </Button>
                  <Button
                    type="button"
                    size="icon"
                    variant="ghost"
                    className="h-7 w-7"
                    aria-label="Delete entry"
                    onClick={() => removeEntry(idx)}
                  >
                    <Trash2 className="h-3.5 w-3.5 text-muted-foreground" />
                  </Button>
                </div>
              </div>

              {renderEntryFields(entry, idx)}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function indexOr(i: number): number {
  return i;
}
