import type { CvDocument } from "./schema";

/** Editing a derived entry cannot detach or redirect its Master CV link. */
export function preserveSourceEntryIds(previous: CvDocument, next: CvDocument): CvDocument {
  const sources = new Map<string, string>();
  for (const section of previous.sections) for (const entry of section.entries) {
    if (entry.sourceEntryId) sources.set(entry.id, entry.sourceEntryId);
  }
  const document = structuredClone(next);
  for (const section of document.sections) for (const entry of section.entries) {
    const source = sources.get(entry.id);
    if (source) entry.sourceEntryId = source;
  }
  return document;
}
