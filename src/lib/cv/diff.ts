import type {
  CvBasics,
  CvDocument,
  CvEntry,
  CvSection,
  CvSectionType,
} from "./schema";

export interface CvFieldChange {
  field: string;
  before: string;
  after: string;
}

export interface CvEntryDiff {
  sectionType: CvSectionType;
  sectionTitle: string;
  entryId: string;
  sourceEntryId?: string;
  label: string;
  status: "unchanged" | "modified" | "unsourced";
  changes: CvFieldChange[];
}

export interface CvOmittedMasterEntry {
  sectionType: CvSectionType;
  sectionTitle: string;
  entryId: string;
  label: string;
  entry: CvEntry;
}

export interface CvDiffResult {
  basicsChanges: CvFieldChange[];
  entries: CvEntryDiff[];
  omittedFromVersion: CvOmittedMasterEntry[];
  counts: {
    modified: number;
    unchanged: number;
    unsourced: number;
    omitted: number;
  };
}

function summarizeValue(val: unknown): string {
  if (val === undefined || val === null) return "";
  if (typeof val === "string") return val;
  if (typeof val === "boolean" || typeof val === "number") return String(val);
  if (Array.isArray(val)) {
    return val
      .map((item) =>
        typeof item === "string" ? item : JSON.stringify(item),
      )
      .join(" | ");
  }
  return JSON.stringify(val);
}

function getEntryLabel(sectionType: CvSectionType, entry: CvEntry): string {
  const rec = entry as Record<string, unknown>;
  switch (sectionType) {
    case "summary":
      return "Summary";
    case "experience":
      return [rec.role, rec.company].filter(Boolean).join(" — ") || "Experience entry";
    case "education":
      return [rec.degree, rec.institution].filter(Boolean).join(" — ") || "Education entry";
    case "skills":
      return String(rec.category || "Skill group");
    case "projects":
      return String(rec.name || "Project");
    case "certifications":
      return String(rec.name || "Certification");
    case "publications":
      return String(rec.title || "Publication");
    case "languages":
      return String(rec.language || "Language");
    case "awards":
      return String(rec.title || "Award");
    case "volunteering":
      return [rec.role, rec.organization].filter(Boolean).join(" — ") || "Volunteering";
    case "custom":
      return String(rec.title || "Custom entry");
  }
}

const IGNORED_DIFF_KEYS = new Set(["id", "sourceEntryId", "hidden"]);

function diffEntryFields(
  masterEntry: CvEntry,
  versionEntry: CvEntry,
): CvFieldChange[] {
  const mRec = masterEntry as Record<string, unknown>;
  const vRec = versionEntry as Record<string, unknown>;
  const keys = Array.from(
    new Set([...Object.keys(mRec), ...Object.keys(vRec)]),
  ).filter((k) => !IGNORED_DIFF_KEYS.has(k));

  const changes: CvFieldChange[] = [];
  for (const key of keys) {
    const before = summarizeValue(mRec[key]);
    const after = summarizeValue(vRec[key]);
    if (before !== after) {
      changes.push({ field: key, before, after });
    }
  }
  return changes;
}

function diffBasics(master: CvBasics, version: CvBasics): CvFieldChange[] {
  const fields: Array<keyof CvBasics> = [
    "fullName",
    "headline",
    "email",
    "phone",
    "location",
    "links",
  ];
  const changes: CvFieldChange[] = [];
  for (const field of fields) {
    const before = summarizeValue(master[field]);
    const after = summarizeValue(version[field]);
    if (before !== after) {
      changes.push({ field, before, after });
    }
  }
  return changes;
}

export function diffCvAgainstMaster(
  master: CvDocument,
  version: CvDocument,
): CvDiffResult {
  const masterEntryIndex = new Map<
    string,
    { sectionType: CvSectionType; sectionTitle: string; entry: CvEntry }
  >();

  for (const section of master.sections) {
    for (const entry of section.entries) {
      masterEntryIndex.set(entry.id, {
        sectionType: section.type,
        sectionTitle: section.title,
        entry,
      });
    }
  }

  const referencedMasterIds = new Set<string>();
  const entries: CvEntryDiff[] = [];

  for (const section of version.sections) {
    for (const entry of section.entries) {
      const lookupId = entry.sourceEntryId ?? entry.id;
      const masterMatch = entry.sourceEntryId
        ? masterEntryIndex.get(entry.sourceEntryId)
        : masterEntryIndex.get(lookupId);

      if (!masterMatch) {
        entries.push({
          sectionType: section.type,
          sectionTitle: section.title,
          entryId: entry.id,
          sourceEntryId: entry.sourceEntryId,
          label: getEntryLabel(section.type, entry),
          status: "unsourced",
          changes: [],
        });
        continue;
      }

      referencedMasterIds.add(masterMatch.entry.id);
      const changes = diffEntryFields(masterMatch.entry, entry);
      entries.push({
        sectionType: section.type,
        sectionTitle: section.title,
        entryId: entry.id,
        sourceEntryId: entry.sourceEntryId ?? masterMatch.entry.id,
        label: getEntryLabel(section.type, entry),
        status: changes.length > 0 ? "modified" : "unchanged",
        changes,
      });
    }
  }

  const omittedFromVersion: CvOmittedMasterEntry[] = [];
  for (const section of master.sections) {
    for (const entry of section.entries) {
      if (!referencedMasterIds.has(entry.id)) {
        omittedFromVersion.push({
          sectionType: section.type,
          sectionTitle: section.title,
          entryId: entry.id,
          label: getEntryLabel(section.type, entry),
          entry,
        });
      }
    }
  }

  const basicsChanges = diffBasics(master.basics, version.basics);
  const modified = entries.filter((e) => e.status === "modified").length;
  const unchanged = entries.filter((e) => e.status === "unchanged").length;
  const unsourced = entries.filter((e) => e.status === "unsourced").length;

  return {
    basicsChanges,
    entries,
    omittedFromVersion,
    counts: {
      modified,
      unchanged,
      unsourced,
      omitted: omittedFromVersion.length,
    },
  };
}

function cloneSectionWithProvenance(section: CvSection): CvSection {
  switch (section.type) {
    case "summary":
      return {
        ...section,
        entries: section.entries.map((e) => ({
          ...e,
          sourceEntryId: e.sourceEntryId ?? e.id,
        })),
      };
    case "experience":
      return {
        ...section,
        entries: section.entries.map((e) => ({
          ...e,
          bullets: [...e.bullets],
          sourceEntryId: e.sourceEntryId ?? e.id,
        })),
      };
    case "education":
      return {
        ...section,
        entries: section.entries.map((e) => ({
          ...e,
          bullets: [...e.bullets],
          sourceEntryId: e.sourceEntryId ?? e.id,
        })),
      };
    case "skills":
      return {
        ...section,
        entries: section.entries.map((e) => ({
          ...e,
          skills: [...e.skills],
          sourceEntryId: e.sourceEntryId ?? e.id,
        })),
      };
    case "projects":
      return {
        ...section,
        entries: section.entries.map((e) => ({
          ...e,
          bullets: [...e.bullets],
          technologies: e.technologies ? [...e.technologies] : undefined,
          sourceEntryId: e.sourceEntryId ?? e.id,
        })),
      };
    case "certifications":
      return {
        ...section,
        entries: section.entries.map((e) => ({
          ...e,
          sourceEntryId: e.sourceEntryId ?? e.id,
        })),
      };
    case "publications":
      return {
        ...section,
        entries: section.entries.map((e) => ({
          ...e,
          authors: e.authors ? [...e.authors] : undefined,
          sourceEntryId: e.sourceEntryId ?? e.id,
        })),
      };
    case "languages":
      return {
        ...section,
        entries: section.entries.map((e) => ({
          ...e,
          sourceEntryId: e.sourceEntryId ?? e.id,
        })),
      };
    case "awards":
      return {
        ...section,
        entries: section.entries.map((e) => ({
          ...e,
          sourceEntryId: e.sourceEntryId ?? e.id,
        })),
      };
    case "volunteering":
      return {
        ...section,
        entries: section.entries.map((e) => ({
          ...e,
          bullets: [...e.bullets],
          sourceEntryId: e.sourceEntryId ?? e.id,
        })),
      };
    case "custom":
      return {
        ...section,
        entries: section.entries.map((e) => ({
          ...e,
          bullets: [...e.bullets],
          sourceEntryId: e.sourceEntryId ?? e.id,
        })),
      };
  }
}

/**
 * Create a new tailored CV version document cloned from a Master CV,
 * stamping `sourceEntryId` on every entry so diffs and fabrication checks work.
 */
export function createVersionFromMasterDocument(
  master: CvDocument,
): CvDocument {
  return {
    schemaVersion: master.schemaVersion,
    basics: {
      ...master.basics,
      links: master.basics.links.map((link) => ({ ...link })),
    },
    sections: master.sections.map(cloneSectionWithProvenance),
  };
}
